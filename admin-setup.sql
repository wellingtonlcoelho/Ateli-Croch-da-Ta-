YªçŠx-®éÜj×¢ëiºÚ+Š§j[h‘éÜ¢éíßm“¢Ö¥¢ëiºÙbë5-- Execute no console do banco D1 depois do schema.sql.
-- O acesso admin Ã© provisionado no primeiro login pela API, com credenciais
-- guardadas comÛm­¢G§²ÚîÆ­yÔ NULL DEFAULT (datetime('now')),
  atualizado_em TEXT
);

CREATE INDEX IF NOT EXISTS idx_vendas_admin_criado_em ON vendas_admin(criado_em DESC);

