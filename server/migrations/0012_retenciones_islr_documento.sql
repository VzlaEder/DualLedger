-- ============================================================
-- DualLedger - Migración 0012_retenciones_islr_documento
-- ============================================================
-- Ret ISLR 1 y Ret ISLR 2 con sus montos, como el sistema anterior:
--
--   RET ISLR (1)  monto retenido de ISLR del primer concepto
--   I.S.L.R. (1)  impuesto sobre la renta informativo del grupo 1
--   RET ISLR (2)  monto retenido de ISLR del segundo concepto
--   I.S.L.R. (2)  impuesto sobre la renta informativo del grupo 2
--
-- En el documento se derivan:
--   Total retenido = Ret IVA + Ret ISLR 1 + Ret ISLR 2
--   Total a pagar  = Total de compras - Total retenido
--
-- Idempotente: se puede aplicar dos veces.
-- ============================================================

ALTER TABLE compras_documentos
  ADD COLUMN IF NOT EXISTS ret_islr1 NUMERIC(14,2) NOT NULL DEFAULT 0;

ALTER TABLE compras_documentos
  ADD COLUMN IF NOT EXISTS islr1     NUMERIC(14,2) NOT NULL DEFAULT 0;

ALTER TABLE compras_documentos
  ADD COLUMN IF NOT EXISTS ret_islr2 NUMERIC(14,2) NOT NULL DEFAULT 0;

ALTER TABLE compras_documentos
  ADD COLUMN IF NOT EXISTS islr2     NUMERIC(14,2) NOT NULL DEFAULT 0;
