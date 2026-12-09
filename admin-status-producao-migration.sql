-- Execute uma única vez no console do banco D1 que já possui vendas_admin.
-- Bancos novos recebem esta coluna pelo admin-setup.sql atualizado.
ALTER TABLE vendas_admin
ADD COLUMN status_producao TEXT NOT NULL DEFAULT 'Pendente';

UPDATE vendas_admin
SET status_producao = CASE
  WHEN status_entrega = 'Entregue' THEN 'Concluído'
  WHEN status_entrega = 'Em produção' THEN 'Em produção'
  ELSE 'Pendente'
END;
