// Clãs: fica guardado em cada conta (u.clan = { tag, nome, dono, desde }).
const MAX = 20;

const membros = (db, tag) => Object.keys(db).filter(k => db[k]?.clan?.tag === tag);
const tagDe = u => (u?.clan ? '[' + u.clan.tag + '] ' : '');

function painel(db, me) {
  const grupos = new Map();
  for (const k of Object.keys(db)) {
    const c = db[k]?.clan;
    if (!c) continue;
    const g = grupos.get(c.tag) || { tag: c.tag, nome: c.nome, membros: 0, pts: 0 };
    g.membros++;
    g.pts += db[k].pts ?? 1000;
    grupos.set(c.tag, g);
  }
  const ranking = [...grupos.values()].sort((a, b) => b.pts - a.pts).slice(0, 20);
  const c = db[me].clan;
  const meu = c ? {
    tag: c.tag, nome: c.nome, dono: !!c.dono,
    membros: membros(db, c.tag).map(k => ({ n: k, pts: db[k].pts ?? 1000, dono: !!db[k].clan.dono, eu: k === me }))
      .sort((a, b) => b.pts - a.pts)
  } : null;
  return { meu, ranking, max: MAX };
}

// quando o líder sai, o membro mais antigo assume
function sair(db, nome) {
  const c = db[nome].clan;
  delete db[nome].clan;
  if (!c.dono) return;
  const [proximo] = membros(db, c.tag).sort((a, b) => db[a].clan.desde - db[b].clan.desde);
  if (proximo) db[proximo].clan.dono = true;
}

async function rotas(q, out, { db, me, save, body }) {
  if (!me) return out(401, { error: 'Entre na sua conta.' });
  if (q.method !== 'POST') return out(200, painel(db, me));
  const parsed = await body(q, 1000);
  if (parsed.tooLarge) return;
  if (!parsed.data) return out(400, { error: 'Dados inválidos.' });
  const d = parsed.data, u = db[me];
  const tag = String(d.tag || '').trim().toUpperCase();

  if (d.acao === 'criar') {
    const nome = String(d.nome || '').trim().replace(/\s+/g, ' ');
    if (u.clan) return out(409, { error: 'Saia do seu clã primeiro.' });
    if (!/^[\p{L}\p{N} ]{3,20}$/u.test(nome)) return out(400, { error: 'Nome: 3 a 20 letras ou números.' });
    if (!/^[A-Z0-9]{2,4}$/.test(tag)) return out(400, { error: 'Tag: 2 a 4 letras ou números.' });
    const usado = Object.values(db).some(x => x?.clan && (x.clan.tag === tag || x.clan.nome.toLowerCase() === nome.toLowerCase()));
    if (usado) return out(409, { error: 'Esse nome ou tag já existe.' });
    u.clan = { tag, nome, dono: true, desde: Date.now() };
  } else if (d.acao === 'entrar') {
    if (u.clan) return out(409, { error: 'Saia do seu clã primeiro.' });
    const lista = membros(db, tag);
    if (!lista.length) return out(404, { error: 'Clã não encontrado.' });
    if (lista.length >= MAX) return out(409, { error: 'Esse clã está cheio.' });
    u.clan = { tag, nome: db[lista[0]].clan.nome, dono: false, desde: Date.now() };
  } else if (d.acao === 'sair') {
    if (!u.clan) return out(409, { error: 'Você não está em um clã.' });
    sair(db, me);
  } else if (d.acao === 'expulsar') {
    const alvo = String(d.nome || '');
    if (!u.clan?.dono || alvo === me || !Object.hasOwn(db, alvo) || db[alvo]?.clan?.tag !== u.clan.tag) {
      return out(403, { error: 'Só o líder pode remover membros.' });
    }
    delete db[alvo].clan;
  } else {
    return out(400, { error: 'Ação inválida.' });
  }
  await save();
  return out(200, painel(db, me));
}

module.exports = { rotas, tagDe };
