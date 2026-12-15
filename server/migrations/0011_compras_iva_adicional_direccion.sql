-- ============================================================
-- DualLedger - Migración 0011_compras_iva_adicional_direccion
-- ============================================================
-- Campos nuevos del Libro de Compras:
--
--   1) Dirección fiscal del cliente/proveedor (se imprime en el
--      comprobante de retención y se conserva con el documento).
--   2) Tercera alícuota de IVA ("triple IVA"): una misma factura
--      puede traer, además de la alícuota nacional y la de
--      importación, una tercera (p. ej. 8 % adicional o 31 %
--      suntuario). Se guarda base, alícuota y crédito fiscal.
--
-- Idempotente: se puede aplicar dos veces.
-- ============================================================

ALTER TABLE compras_documentos
  ADD COLUMN IF NOT EXISTS direccion_fiscal   TEXT NOT NULL DEFAULT '';

ALTER TABLE compras_documentos
  ADD COLUMN IF NOT EXISTS base_adicional     NUMERIC(14,2) NOT NULL DEFAULT 0;

ALTER TABLE compras_documentos
  ADD COLUMN IF NOT EXISTS alicuota_adic      NUMERIC(6,2)  NOT NULL DEFAULT 8;

ALTER TABLE compras_documentos
  ADD COLUMN IF NOT EXISTS credito_fiscal_adic NUMERIC(14,2) NOT NULL DEFAULT 0;
