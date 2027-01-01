// Vincular e-mail à conta e recuperar a senha por código.
// Precisa no Render: MAIL_URL (endereço do script do Gmail) e MAIL_KEY (a mesma chave do script).
const crypto = require('crypto');
const VALIDADE = 15 * 60e3;
const envios = new Map(); // limite de envios (protege a cota diária do Gmail)

function podeEnviar(chave, max, janela) {
  const agora = Date.now();
  const v = (envios.get(chave) || []).filter(t => agora - t < janela);
  if (v.length >= max) return false;
  v.push(agora);
  envios.set(chave, v);
  return true;
}
const liberado = (ip, destino) =>
  podeEnviar('m:' + destino, 1, 60e3) && podeEnviar('d:' + destino, 5, 864e5) &&
  podeEnviar('ip:' + ip, 10, 36e5) && podeEnviar('total', 90, 864e5);

async function enviar(to, code, motivo) {
  const r = await fetch(process.env.MAIL_URL, {
    method: 'POST',
    body: JSON.stringify({
      key: process.env.MAIL_KEY, to,
      subject: 'Arena Strike: seu código ' + code,
      text: 'Seu código para ' + motivo + ' é ' + code + '.\nEle vale por 15 minutos.\nSe não foi você, ignore este e-mail.'
    }),
    signal: AbortSignal.timeout(15000)
  });
  if (!r.ok || (await r.text()).trim() !== 'ok') throw new Error('envio recusado (' + r.status + ')');
}

const novoCodigo = () => String(crypto.randomInt(0, 1e6)).padStart(6, '0');
const mascarar = e => e.replace(/^(.{2})[^@]*/, '$1***');

module.exports = async function rotas(url, q, out, { db, me, save, hash, body }) {
  const pronto = !!(process.env.MAIL_URL && process.env.MAIL_KEY);
  const ip = String(q.headers['x-forwarded-for'] || q.socket.remoteAddress || '').split(',').pop().trim();

  if (url === '/api/mail/status') {
    if (!me) return out(401, { error: 'Entre na sua conta.' });
    const u = db[me];
    return out(200, { pronto, vinculado: !!u.emailOk, email: u.emailOk ? mascarar(u.email) : '' });
  }
  if (q.method !== 'POST') return out(404, {});
  if (!pronto) return out(503, { error: 'O envio de e-mail ainda não foi ativado.' });
  const parsed = await body(q, 1000);
  if (parsed.tooLarge) return;
  if (!parsed.data) return out(400, { error: 'Dados inválidos.' });
  const d = parsed.data;

  // "Esqueci a senha": resposta sempre igual, para não revelar quais contas existem
  if (url === '/api/mail/forgot') {
    const n = String(d.name || '').trim().toLowerCase();
    const key = n.includes('@') ? Object.keys(db).find(k => db[k]?.email === n) : n;
    const u = key && Object.hasOwn(db, key) ? db[key] : null;
    if (u && u.emailOk && u.salt && liberado(ip, 'senha:' + u.email)) {
      const code = novoCodigo();
      u.mrec = { h: await hash(code, u.salt), exp: Date.now() + VALIDADE, n: 0 };
      await save();
      enviar(u.email, code, 'trocar a senha').catch(e => console.error('E-mail não enviado:', e.message));
    }
    return out(200, { msg: 'Se a conta tiver um e-mail vinculado, o código foi enviado. Olhe também o spam.' });
  }

  if (!me) return out(401, { error: 'Entre na sua conta.' });
  const u = db[me];

  if (url === '/api/mail/link') {
    const email = String(d.email || '').trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || email.length > 80) return out(400, { error: 'E-mail inválido.' });
    if (!podeEnviar('tentativa:' + me, 10, 36e5)) return out(429, { error: 'Muitas tentativas. Tente mais tarde.' });
    if (await hash(String(d.pass || ''), u.salt) !== u.hash) return out(401, { error: 'Senha incorreta.' });
    if (Object.keys(db).some(k => k !== me && db[k]?.email === email)) return out(409, { error: 'Esse e-mail já está em outra conta.' });
    if (!liberado(ip, 'vinculo:' + email)) return out(429, { error: 'Espere um minuto antes de pedir outro código.' });
    const code = novoCodigo();
    try { await enviar(email, code, 'vincular sua conta'); }
    catch (e) { console.error('E-mail não enviado:', e.message); return out(502, { error: 'Não consegui enviar o e-mail. Tente mais tarde.' }); }
    u.mlink = { email, h: await hash(code, u.salt), exp: Date.now() + VALIDADE, n: 0 };
    await save();
    return out(200, { msg: 'Código enviado. Olhe também o spam.' });
  }

  if (url === '/api/mail/confirm') {
    const p = u.mlink;
    if (!p || p.exp < Date.now()) return out(400, { error: 'Código expirado. Peça outro.' });
    if (await hash(String(d.code || '').trim(), u.salt) !== p.h) {
      if (++p.n >= 5) delete u.mlink;
      await save();
      return out(401, { error: 'Código incorreto.' });
    }
    if (Object.keys(db).some(k => k !== me && db[k]?.email === p.email)) return out(409, { error: 'Esse e-mail já está em outra conta.' });
    u.email = p.email;
    u.emailOk = true;
    delete u.mlink;
    await save();
    return out(200, { msg: 'E-mail vinculado!', email: mascarar(u.email) });
  }
  return out(404, {});
};
