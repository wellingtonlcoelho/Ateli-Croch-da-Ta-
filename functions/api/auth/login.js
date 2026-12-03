import { hashPassword, generateToken } from '../_utils.js';

export async function onRequestPost({ request, env }) {
  try {
    const { email, senha } = await request.json();
    const normalizedEmail = String(email || '').trim().toLowerCase();
    const hash = await hashPassword(senha);
    const db = env.DB;

    let user = await db.prepare("SELECT id, nome, role FROM usuarios WHERE email = ? AND senha_hash = ?")
      .bind(normalizedEmail, hash).first();

    // Cria o acesso admin no primeiro login usando um segredo configurado
    // somente no Cloudflare Pages; a senha nunca fica no repositório.
    const adminEmail = String(env.ADMIN_EMAIL || 'thalitaadm@atelie.com.br').trim().toLowerCase();
    if (!user && env.ADMIN_INITIAL_PASSWORD && normalizedEmail === adminEmail && senha === env.ADMIN_INITIAL_PASSWORD) {
      await db.prepare(`
        INSERT INTO usuarios (nome, email, senha_hash, role) VALUES (?, ?, ?, 'admin')
        ON CONFLICT(email) DO UPDATE SET nome = excluded.nome, senha_hash = excluded.senha_hash, role = 'admin'
      `).bind('Thalita', adminEmail, hash).run();
      user = await db.prepare("SELECT id, nome, role FROM usuarios WHERE email = ? AND senha_hash = ?")
        .bind(adminEmail, hash).first();
    }

    if (!user) {
      return new Response(JSON.stringify({ erro: 'E-mail ou senha inválidos' }), { status: 401 });
    }

    const token = generateToken();
    const expira = new Date();
    expira.setDate(expira.getDate() + 7); // Token dura 7 dias

    await db.prepare("INSERT INTO sessoes (token, usuario_id, expira_em) VALUES (?, ?, ?)")
      .bind(token, user.id, expira.toISOString()).run();

    return new Response(JSON.stringify({ 
      sucesso: true, 
      token, 
      usuario: { id: user.id, nome: user.nome, role: user.role } 
    }), { status: 200, headers: { 'Content-Type': 'application/json' } });

  } catch (err) {
    return new Response(JSON.stringify({ erro: err.message }), { status: 500 });
  }
}
