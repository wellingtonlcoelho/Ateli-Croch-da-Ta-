-- Execute no console do banco D1 depois do schema.sql.
-- O acesso admin é provisionado no primeiro login pela API, com credenciais
-- guardadas como variáveis secretas no Cloudflare Pages.
CREATE TABLE IF NOT EXISTS vendas_admin (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  produto TEXT NOT NULL,
  quantidade INTEGER NOT NULL CHECK (quantidade > 0),
  valor_unitario REAL NOT NULL CHECK (valor_unitario >= 0),
  total REAL NOT NULL CHECK (total >= 0),
  valor_recebido REAL NOT NULL DEFAULT 0 CHECK (valor_recebido >= 0),
  data_entrega TEXT,
  status_entrega TEXT NOT NULL DEFAULT 'Pendente',
  status_producao TEXT NOT NULL DEFAULT 'Pendente',
  comprador TEXT NOT NULL DEFAULT '',
  contato TEXT NOT NULL DEFAULT '',
  endereco TEXT NOT NULL DEFAULT '',
  observacoes TEXT NOT NULL DEFAULT '',
  origem_planilha TEXT UNIQUE,
  criado_por INTEGER REFERENCES usuarios(id),
  criado_em TEXT NOT NULL DEFAULT (datetime('now')),
  atualizado_em TEXT
);

CREATE INDEX IF NOT EXISTS idx_vendas_admin_criado_em ON vendas_admin(criado_em DESC);

CREATE TABLE IF NOT EXISTS catalogo_produtos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nome TEXT NOT NULL UNIQUE COLLATE NOCASE,
  preco REAL NOT NULL CHECK (preco >= 0),
  criado_em TEXT NOT NULL DEFAULT (datetime('now')),
  atualizado_em TEXT
);

CREATE INDEX IF NOT EXISTS idx_catalogo_produtos_nome ON catalogo_produtos(nome COLLATE NOCASE);

