async function adminSession(request, env) {
  const auth = request.headers.get('Authorization') || '';
  if (!auth.startsWith('Bearer ')) return null;
  return env.DB.prepare(`
    SELECT u.id, u.role FROM sessoes s
    JOIN usuarios u ON u.id = s.usuario_id
    WHERE s.token = ? AND s.expira_em > ?
  `).bind(auth.slice(7), new Date().toISOString()).first();
}

export async function onRequestGet({ request, env }) {
  try {
    const session = await adminSession(request, env);
    if (!session || session.role !== 'admin') {
      return new Response(JSON.stringify({ erro: 'Não autorizado' }), {
        status: 403,
        headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
      });
    }
    const { results } = await env.DB.prepare(
      'SELECT nome, preco FROM catalogo_produtos ORDER BY nome COLLATE NOCASE'
    ).all();
    return new Response(JSON.stringify(results), {
      headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
    });
  } catch (error) {
    return new Response(JSON.stringify({ erro: error.message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }
    });
  }
}
