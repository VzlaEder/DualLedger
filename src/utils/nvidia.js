import { getApiKey } from './apiKey'
import { createEmptyRecord, sanitizeControlNumber, parseAmount, normalizeTipoDocumento, applyNotaAdjustments } from './parse'
import { PRINT_EXTRACTION_PROMPT, INVOICE_EXTRACTION_PROMPT } from './prompts'

const NVIDIA_API_URL = 'https://integrate.api.nvidia.com/v1/chat/completions'
const NVIDIA_MODEL = 'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning'
const MAX_RETRIES = 3
const RETRY_DELAY_MS = 3000

function getCredential(key) {
  const credential = (key || getApiKey()).trim()
  if (!credential) throw new Error('No hay credencial de NVIDIA configurada')
  return credential
}

async function postChatCompletion({ messages, key, temperature = 0.1, maxTokens = 2048, reasoningBudget = 1024, stream = false, signal }) {
  const credential = getCredential(key)
  const payload = {
    model: NVIDIA_MODEL,
    messages,
    max_tokens: maxTokens,
    reasoning_budget: reasoningBudget,
    stream,
    temperature,
    top_p: 0.95
  }

  let lastError = null
  for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
    if (signal && signal.aborted) throw Object.assign(new Error('Operación cancelada'), { name: 'AbortError' })
    if (attempt > 0) await new Promise((r) => setTimeout(r, RETRY_DELAY_MS * attempt))

    const res = await fetch(NVIDIA_API_URL, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${credential}`,
        'Content-Type': 'application/json',
        'Accept': stream ? 'text/event-stream' : 'application/json'
      },
      body: JSON.stringify(payload),
      cache: 'no-store',
      signal
    })

    if (res.status === 503 || res.status === 429) {
      lastError = new Error(`NVIDIA no disponible temporalmente (${res.status})`)
      continue
    }

    if (!res.ok) {
      const body = await res.text().catch(() => '')
      let serverMsg = ''
      try {
        const info = JSON.parse(body)
        serverMsg = info?.error?.message || info?.detail || ''
      } catch { /* noop */ }
      if (res.status === 401 || res.status === 403) {
        throw new Error(`Credencial de NVIDIA no autorizada${serverMsg ? ` (${serverMsg})` : ''}`)
      }
      throw new Error(`Error de la API de NVIDIA (${res.status})${serverMsg ? `: ${serverMsg}` : ''}`)
    }

    if (stream) {
      return readSseContent(res)
    }

    const data = await res.json()
    const text = extractContent(data)
    if (!text) throw new Error('Respuesta vacía de NVIDIA')
    return text
  }

  throw lastError || new Error('NVIDIA no disponible tras reintentos')
}

function extractContent(data) {
  const choice = data?.choices?.[0]
  const msg = choice?.message
  if (!msg) return ''
  if (typeof msg.content === 'string') return msg.content.trim()
  if (Array.isArray(msg.content)) {
    return msg.content.map((p) => (typeof p === 'string' ? p : (p?.text || ''))).join('').trim()
  }
  return ''
}

async function readSseContent(res) {
  const reader = res.body?.getReader()
  if (!reader) throw new Error('La respuesta de NVIDIA no trae contenido en streaming')
  const decoder = new TextDecoder()
  let buffer = ''
  let content = ''

  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    const lines = buffer.split(/\r?\n/)
    buffer = lines.pop() || ''
    for (const line of lines) {
      if (!line.startsWith('data:')) continue
      const payload = line.slice(5).trim()
      if (!payload || payload === '[DONE]') continue
      try {
        const json = JSON.parse(payload)
        const delta = json?.choices?.[0]?.delta?.content
        if (typeof delta === 'string') content += delta
        else if (Array.isArray(delta)) content += delta.map((p) => p?.text || '').join('')
      } catch { /* fragmento parcial */ }
    }
  }

  content = content.trim()
  if (!content) throw new Error('Respuesta vacía de NVIDIA (stream)')
  return content
}

export async function testCredential(key) {
  const credential = (key || getApiKey()).trim()
  if (!credential) return { ok: false, message: 'No hay credencial' }
  try {
    await postChatCompletion({
      key: credential,
      messages: [{ role: 'user', content: 'responde OK' }],
      maxTokens: 32,
      reasoningBudget: 0,
      temperature: 0
    })
    return { ok: true, message: 'Credencial válida' }
  } catch (e) {
    return { ok: false, message: e?.message || 'Error de red' }
  }
}

export async function recognizeWithNvidia(imageFile, onProgress, options = {}) {
  const prompt = options.handwritten ? INVOICE_EXTRACTION_PROMPT : PRINT_EXTRACTION_PROMPT

  if (onProgress) onProgress({ status: 'convirtiendo imagen', progress: 0.1 })
  const { mimeType, data: base64 } = await prepareImageForNvidia(imageFile)

  if (onProgress) onProgress({ status: 'enviando a NVIDIA', progress: 0.3 })

  const text = await postChatCompletion({
    messages: [
      {
        role: 'user',
        content: [
          { type: 'text', text: prompt },
          { type: 'image_url', image_url: { url: `data:${mimeType};base64,${base64}` } }
        ]
      }
    ],
    temperature: 0.1,
    maxTokens: 2048,
    reasoningBudget: 1024
  })

  if (onProgress) onProgress({ status: 'parseando datos', progress: 0.9 })

  const parsed = parseNvidiaResponse(text)
  parsed.handwritten = !!options.handwritten
  const rawText = formatAsText(parsed)

  return {
    rawText,
    lines: rawText.split('\n'),
    parsedData: [parsed],
    engine: 'nvidia'
  }
}

export async function transcribeCaptchaWithNvidia(base64Image, { signal } = {}) {
  const text = await postChatCompletion({
    messages: [
      {
        role: 'user',
        content: [
          { type: 'text', text: 'Esto es una imagen CAPTCHA. Transcribe EXACTAMENTE los caracteres visibles (letras y/o números), sin espacios, sin signos, sin texto adicional. Responde SOLO con los caracteres, máximo 10.' },
          { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${base64Image}` } }
        ]
      }
    ],
    temperature: 0,
    maxTokens: 64,
    reasoningBudget: 0,
    signal
  })
  return text.trim()
}

function parseNvidiaResponse(text) {
  let cleaned = String(text || '').trim()
  cleaned = cleaned.replace(/^```json\s*/i, '').replace(/\s*```$/i, '')
  cleaned = cleaned.replace(/^```\s*/i, '').replace(/\s*```$/i, '')

  let json
  try {
    json = JSON.parse(cleaned)
  } catch (e) {
    const match = cleaned.match(/\{[\s\S]*\}/)
    if (match) json = JSON.parse(match[0])
    else throw new Error('No se pudo parsear la respuesta de NVIDIA como JSON', { cause: e })
  }
  return mapToRecord(json)
}

function mapToRecord(json) {
  const record = createEmptyRecord()

  const confidencias = {}
  Object.keys(json).forEach((key) => {
    if (key.startsWith('confianza_')) confidencias[key.replace('confianza_', '')] = json[key]
  })
  record.confidencias = confidencias

  record.tipoDocumento = normalizeTipoDocumento(json.tipoDocumento)
  record.rif = json.rif || ''
  record.nombreRazon = json.nombreRazon || ''
  record.direccionFiscal = String(json.direccionFiscal || '').trim()
  record.fecha = json.fecha || ''
  record.nroFactura = cleanDocNumber(json.nroFactura)
  record.nroControl = cleanControlNumber(json.nroControl)
  record.numeroMaquinaFiscal = json.numeroMaquinaFiscal || ''
  record.nroNotaCredito = cleanDocNumber(json.nroNotaCredito)
  record.nroNotaDebito = cleanDocNumber(json.nroNotaDebito)
  record.nroFacturaAfectada = cleanDocNumber(json.nroFacturaAfectada)
  record.totalComprasIVA = parseNumber(json.totalComprasIVA)
  record.baseNacional = parseNumber(json.baseImponible)
  record.igtf = parseNumber(json.igtf)
  record.retIVA = parseNumber(json.retIVA)

  if (json.tipoTransaccion) record.tipoTransaccion = json.tipoTransaccion

  if (record.totalComprasIVA > 0 && !record.baseNacional) {
    record.baseNacional = Math.round((record.totalComprasIVA / 1.16) * 100) / 100
  }
  if (record.baseNacional > 0) {
    record.creditoFiscalNac = Math.round(record.baseNacional * 0.16 * 100) / 100
  }

  const ctx = [json.tipoDocumento, json.nombreRazon, json.rif, json.nroControl, json.numeroMaquinaFiscal].filter(Boolean).join(' ')
  sanitizeControlNumber(record, ctx, json.numeroMaquinaFiscal)
  applyNotaAdjustments(record)
  return record
}

function cleanDocNumber(value) {
  if (!value) return ''
  let out = ''
  for (const ch of String(value)) {
    if (/[0-9]/.test(ch)) out += ch
  }
  return out
}

function cleanControlNumber(value) {
  if (!value) return ''
  const raw = String(value).trim()
  if (/^00[-.]?0$/.test(raw)) return '00-0'
  return raw.replace(/[^A-Za-z0-9]/g, '').toUpperCase()
}

function parseNumber(value) {
  if (value === null || value === undefined || value === '') return 0
  if (typeof value === 'number') return value
  return parseAmount(String(value).replace(/[^\d.,-]/g, ''))
}

function formatAsText(record) {
  const lines = []
  if (record.rif) lines.push(`RIF: ${record.rif}`)
  if (record.nombreRazon) lines.push(`RAZON: ${record.nombreRazon}`)
  if (record.fecha) lines.push(`FECHA: ${record.fecha}`)
  if (record.nroFactura) lines.push(`FACTURA: ${record.nroFactura}`)
  if (record.nroControl) lines.push(`CONTROL: ${record.nroControl}`)
  if (record.nroNotaCredito) lines.push(`NOTA DE CREDITO: ${record.nroNotaCredito}`)
  if (record.nroNotaDebito) lines.push(`NOTA DE DEBITO: ${record.nroNotaDebito}`)
  if (record.totalComprasIVA) lines.push(`TOTAL: ${record.totalComprasIVA}`)
  if (record.baseNacional) lines.push(`BASE: ${record.baseNacional}`)
  if (record.igtf) lines.push(`IGTF: ${record.igtf}`)
  if (record.retIVA) lines.push(`RET IVA: ${record.retIVA}`)
  return lines.join('\n')
}

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result.split(',')[1])
    reader.onerror = reject
    reader.readAsDataURL(file)
  })
}

async function prepareImageForNvidia(imageFile) {
  const base64 = await fileToBase64(imageFile)
  return { mimeType: imageFile.type || 'image/jpeg', data: base64 }
}
