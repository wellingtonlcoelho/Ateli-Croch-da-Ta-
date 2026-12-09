async function adminSession(request, env) {
  const auth = request.headers.get('Authorization') || '';
  if (!auth.startsWith('Bearer ')) return null;
  const token = auth.slice(7);
  return env.DB.prepare(`
    SELECT u.id, u.role FROM sessoes s
    JOIN usuarios u ON u.id = s.usuario_id
    WHERE s.token = ? AND s.expira_em > ?
  `).bind(token, new Date().toISOString()).first();
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
  });
}

function validSale(sale) {
  const quantity = Number(sale.quantidade);
  const unitPrice = Number(sale.valor_unitario);
  const received = Number(sale.valor_recebido || 0);
  const productionStatus = sale.status_producao || 'Pendente';
  const allowedProductionStatuses = ['Pendente', 'Em produção', 'Concluído', 'Falta material'];
  return typeof sale.produto === 'string' && sale.produto.trim().length > 0 &&
    Number.isInteger(quantity) && quantity > 0 && Number.isFinite(unitPrice) && unitPrice >= 0 &&
    Number.isFinite(received) && received >= 0 && received <= quantity * unitPrice &&
    typeof (sale.comprador || '') === 'string' && typeof (sale.contato || '') === 'string' &&
    typeof (sale.endereco || '') === 'string' && typeof (sale.observacoes || '') === 'string' &&
    allowedProductionStatuses.includes(productionStatus);
}

export async function onRequestGet({ request, env }) {
  try {
    const session = await adminSession(request, env);
    if (!session || session.role !== 'admin') return json({ erro: 'Não autorizado' }, 403);
    const { results } = await env.DB.prepare('SELECT * FROM vendas_admin ORDER BY criado_em DESC, id DESC').all();
    return json(results);
  } catch (error) {
    return json({ erro: error.message }, 500);
  }
}

export async function onRequestPost({ request, env }) {
  try {
    const session = await adminSession(request, env);
    if (!session || session.role !== 'admin') return json({ erro: 'Não autorizado' }, 403);
    const sale = await request.json();
    if (!validSale(sale)) return json({ erro: 'Confira produto, quantidade e valores informados.' }, 400);
    const total = Number(sale.quantidade) * Number(sale.valor_unitario);
    await env.DB.prepare(`
      INSERT INTO catalogo_produtos (nome, preco) VALUES (?, ?)
      ON CONFLICT(nome) DO NOTHING
    `).bind(sale.produto.trim(), Number(sale.valor_unitario)).run();
    const result = await env.DB.prepare(`
      INSERT INTO vendas_admin
        (produto, quantidade, valor_unitario, total, valor_recebido, data_entrega, status_entrega, status_producao, comprador, contato, endereco, observacoes, criado_por)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(
      sale.produto.trim(), Number(sale.quantidade), Number(sale.valor_unitario), total,
      Number(sale.valor_recebido || 0), sale.data_entrega || null, sale.status_entrega || 'Pendente', sale.status_producao || 'Pendente',
      (sale.comprador || '').trim(), (sale.contato || '').trim(), (sale.endereco || '').trim(),
      (sale.observacoes || '').trim(), session.id
    ).run();
    return json({ id: result.meta.last_row_id, sucesso: true }, 201);
  } catch (error) {
    return json({ erro: error.message }, 500);
  }
}

export async function onRequestPut({ request, env }) {
  try {
    const session = await adminSession(request, env);
    if (!session || session.role !== 'admin') return json({ erro: 'Não autorizado' }, 403);
    const sale = await request.json();
    const id = Number(sale.id);
    if (!Number.isInteger(id) || id < 1 || !validSale(sale)) return json({ erro: 'Confira os dados da venda.' }, 400);
    const total = Number(sale.quantidade) * Number(sale.valor_unitario);
    const result = await env.DB.prepare(`
      UPDATE vendas_admin SET produto = ?, quantidade = ?, valor_unitario = ?, total = ?, valor_recebido = ?,
        data_entrega = ?, status_entrega = ?, status_producao = ?, comprador = ?, contato = ?, endereco = ?, observacoes = ?, atualizado_em = datetime('now')
      WHERE id = ?
    `).bind(
      sale.produto.trim(), Number(sale.quantidade), Number(sale.valor_unitario), total,
      Number(sale.valor_recebido || 0), sale.data_entrega || null, sale.status_entrega || 'Pendente', sale.status_producao || 'Pendente',
      (sale.comprador || '').trim(), (sale.contato || '').trim(), (sale.endereco || '').trim(),
      (sale.observacoes || '').trim(), id
    ).run();
    if (!result.meta.changes) return json({ erro: 'Venda não encontrada.' }, 404);
    return json({ sucesso: true });
  } catch (error) {
    return json({ erro: error.message }, 500);
  }
}

export async function onRequestDelete({ request, env }) {
  try {
    const session = await adminSession(request, env);
    if (!session || session.role !== 'admin') return json({ erro: 'Não autorizado' }, 403);
    const id = Number(new URL(request.url).searchParams.get('id'));
    if (!Number.isInteger(id) || id < 1) return json({ erro: 'Identificador inválido.' }, 400);
    const result = await env.DB.prepare('DELETE FROM vendas_admin WHERE id = ?').bind(id).run();
    if (!result.meta.changes) return json({ erro: 'Venda não encontrada.' }, 404);
    return json({ sucesso: true });
  } catch (error) {
    return json({ erro: error.message }, 500);
  }
}
