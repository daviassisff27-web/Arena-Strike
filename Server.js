const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const E = process.env;

function parseIceServers() {
  if (!E.ICE_SERVERS) return [{ urls: 'stun:stun.l.google.com:19302' }];
  try {
    const parsed = JSON.parse(E.ICE_SERVERS);
    return Array.isArray(parsed) && parsed.length ? parsed : [{ urls: 'stun:stun.l.google.com:19302' }];
  } catch {
    console.error('Aviso: ICE_SERVERS inválido no ambiente; a usar STUN padrão.');
    return [{ urls: 'stun:stun.l.google.com:19302' }];
  }
}

const SECRET =
  E.SECRET ||
  (E.UPSTASH_REDIS_REST_TOKEN
    ? crypto.createHash('sha256').update('sessao:' + E.UPSTASH_REDIS_REST_TOKEN).digest('hex')
    : crypto.randomBytes(32).toString('hex'));

const ICE = parseIceServers();
let db = {};

// Limites de segurança
const MAX_WS_PAYLOAD = 8192;          // 8 KB por mensagem WS
const MAX_WS_CONN_PER_IP = 8;         // conexões simultâneas por IP
const MAX_WS_MSGS_PER_SEC = 45;       // mensagens por segundo por cliente
const MAX_PRES_PER_SEC = 25;          // atualizações de posição por segundo
const MAX_RECOVER_ATTEMPTS = 5;       // tentativas de recuperação antes de invalidar/bloquear
const RECOVER_CODE_TTL_MS = 30 * 60e3; // validade de 30 minutos para o código de recuperação
const RECOVER_LOCK_MS = 15 * 60e3;     // bloqueio de 15 minutos após exceder tentativas
const BOT_MIN_MATCH_MS = Number(E.BOT_MIN_MATCH_MS ?? 45000); // mínimo 45s contra bots
const BOT_COOLDOWN_MS = Number(E.BOT_COOLDOWN_MS ?? 30000);   // 30s entre recompensas de bot
const BOT_MAX_GOLD_DAY = Number(E.BOT_MAX_GOLD_DAY ?? 500);   // teto diário de ouro contra bots
const BOT_MAX_PTS_DAY = Number(E.BOT_MAX_PTS_DAY ?? 120);     // teto diário de pontos contra bots

const ipConns = new Map();
const recoverTries = new Map(); // chave: ip ou key -> { count, resetAt, lockUntil }

async function redis(cmd) {
  for (let i = 1; ; i++) {
    try {
      const r = await fetch(E.UPSTASH_REDIS_REST_URL, {
        method: 'POST',
        headers: {
          Authorization: 'Bearer ' + E.UPSTASH_REDIS_REST_TOKEN,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(cmd),
        signal: AbortSignal.timeout(8000)
      });
      if (!r.ok) throw new Error('redis ' + r.status);
      const data = await r.json();
      return data.result;
    } catch (e) {
      if (i >= 3) throw e;
      await new Promise((f) => setTimeout(f, 400 * i));
    }
  }
}

const useRedis = !!(E.UPSTASH_REDIS_REST_URL && E.UPSTASH_REDIS_REST_TOKEN);
if (E.RENDER && !useRedis) {
  console.error('ATENÇÃO: sem Upstash configurado, os dados somem quando o Render reinicia.');
}

let dirty = false;
let saving = null;
let retryTimer = null;

function save() {
  if (!dbLoaded) {
    return Promise.reject(new Error('Base ainda não carregada com segurança.'));
  }
  if (!useRedis) {
    try {
      const tmp = path.join(__dirname, 'db.json.tmp');
      const dst = path.join(__dirname, 'db.json');
      fs.writeFileSync(tmp, JSON.stringify(db));
      fs.renameSync(tmp, dst);
      return Promise.resolve();
    } catch (e) {
      console.error('NÃO SALVOU db.json:', e.message);
      return Promise.reject(e);
    }
  }

  dirty = true;
  if (retryTimer) {
    clearTimeout(retryTimer);
    retryTimer = null;
  }

  if (saving) return saving;

  saving = (async () => {
    try {
      while (dirty) {
        dirty = false;
        await redis(['SET', 'arena_db', JSON.stringify(db)]);
      }
    } catch (e) {
      dirty = true;
      console.error('NÃO SALVOU no Redis:', e.message);
      retryTimer = setTimeout(() => {
        retryTimer = null;
        save().catch(() => {});
      }, 3000);
      throw e;
    } finally {
      saving = null;
    }
  })();

  return saving;
}

const season = () => {
  const d = new Date();
  return d.getUTCFullYear() + ' T' + (Math.floor(d.getUTCMonth() / 3) + 1);
};

function user(n) {
  const u = db[n];
  if (u && u.season !== season()) {
    u.pts = Math.floor(1000 + ((u.pts ?? 1000) - 1000) * 0.6);
    u.season = season();
  }
  return u;
}

const mac = (v) => crypto.createHmac('sha256', SECRET).update(v).digest('hex');
const sign = (n) => {
  const v = n + '.' + (Date.now() + 30 * 864e5);
  return v + '.' + mac(v);
};

const who = (t) => {
  const [n, exp, h] = String(t || '').split('.');
  if (!n || !exp || !h) return null;
  const good = Buffer.from(mac(n + '.' + exp));
  if (Buffer.byteLength(h) !== good.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(h), good)) return null;
  if (!(Number(exp) > Date.now())) return null;
  if (!Object.hasOwn(db, n) || isBanned(db[n])) return null;
  return n;
};

const isBanned = (u) => !!u?.banned && (!u.banUntil || u.banUntil > Date.now());
const PERMS = ['ban', 'kick', 'gold', 'give', 'announce', 'rooms', 'bonus', 'config', 'mute', 'tp', 'role'];
const RANK = { owner: 6, dono: 5, sub: 4, admin: 3, mod: 2, vip: 0, inf: 0 };
const BADGE = { owner: '👑', dono: '🎖️', sub: '💎', admin: '🛡️', mod: '🔨', vip: '⭐', inf: '🎮' };
const DEF = {
  dono: PERMS,
  sub: PERMS,
  admin: ['ban', 'kick', 'mute', 'tp', 'rooms'],
  mod: ['ban', 'kick', 'mute'],
  vip: [],
  inf: []
};

const bossRec = () => Object.values(db).find((x) => E.OWNER_UID && x.uid === E.OWNER_UID);
const rolePerms = (r) => (r === 'owner' || r === 'dono' ? PERMS : bossRec()?.roles?.[r] || DEF[r] || []);
const muted = (n) => (db[n]?.mutedUntil || 0) > Date.now();
const POW = ['inv', 'speed', 'jump', 'god', 'regen', 'vision', 'ammo', 'reload', 'esp', 'aim', 'fly', 'spec', 'tp'];
const cfg = () => bossRec()?.cfg || { shop: {}, guns: {}, maps: {}, modes: {} };
const roleOf = (n) => {
  const u = db[n];
  if (!u) return '';
  if (E.OWNER_UID && u.uid === E.OWNER_UID) return 'owner';
  return Object.hasOwn(DEF, u.role) ? u.role : '';
};

const rooms = new Map();
const clients = new Map();

function send(c, o) {
  if (!c?.sock || c.sock.destroyed || !c.sock.writable) return;
  const b = Buffer.from(JSON.stringify(o));
  const n = b.length;
  let h;
  if (n < 126) {
    h = Buffer.from([129, n]);
  } else if (n < 65536) {
    h = Buffer.from([129, 126, n >> 8, n & 255]);
  } else {
    h = Buffer.alloc(10);
    h[0] = 129;
    h[1] = 127;
    h.writeBigUInt64BE(BigInt(n), 2);
  }
  c.sock.write(Buffer.concat([h, b]));
}

function sendPong(sock, payload) {
  if (!sock || sock.destroyed || !sock.writable) return;
  const b = Buffer.from(payload || []);
  const n = Math.min(125, b.length);
  const h = Buffer.from([138, n]);
  sock.write(Buffer.concat([h, b.subarray(0, n)]));
}

const cast = (r, o, except) =>
  rooms.get(r)?.members.forEach((c) => c !== except && send(c, o));

function leave(c, r) {
  const room = rooms.get(r);
  if (!room || !room.members.delete(c)) return;
  c.rooms.delete(r);
  cast(r, { t: 'gone', r, peer: c.id });
  if (!room.members.size) rooms.delete(r);
}

function kick(n, why) {
  const c = clients.get(n);
  if (!c) return;
  send(c, { t: 'kick', why });
  clients.delete(n);
  setTimeout(() => {
    if (!c.sock.destroyed) c.sock.destroy();
  }, 300);
}

const hashAsync = (p, s) =>
  new Promise((resolve, reject) => {
    crypto.scrypt(String(p), String(s), 32, (err, derivedKey) => {
      if (err) reject(err);
      else resolve(derivedKey.toString('hex'));
    });
  });
const tries = new Map();
setInterval(() => {
  tries.clear();
  const now = Date.now();
  for (const [k, v] of recoverTries.entries()) {
    if (v.resetAt < now && v.lockUntil < now) recoverTries.delete(k);
  }
}, 60000).unref();

const TYPES = {
  html: 'text/html; charset=utf-8',
  js: 'text/javascript; charset=utf-8',
  json: 'application/json; charset=utf-8',
  png: 'image/png',
  jpg: 'image/jpeg'
};

const RAR = {
  ch: ['Comum', 'Rara', 'Incomum', 'Épica', 'Lendária', 'Mítica', 'Suprema'],
  sk: ['Comum', 'Lendária', 'Épica', 'Rara', 'Comum', 'Incomum', 'Rara', 'Mítica']
};
const ODDS = { Comum: 39.5, Incomum: 25, Rara: 18, 'Épica': 11, 'Lendária': 5, 'Mítica': 1, Suprema: 0.5 };

function invOf(u) {
  u.inv ||= { boxes: 0, ch: [0], sk: [0] };
  for (const k of u.items || []) {
    const [t, i] = String(k).split(':');
    const idx = Number(i);
    if ((t === 'ch' || t === 'sk') && Number.isInteger(idx) && idx >= 0 && !u.inv[t].includes(idx)) {
      u.inv[t].push(idx);
    }
  }
  return u.inv;
}

const fixLoad = (v) =>
  String(v || '')
    .replace(/[^a-z0-9,]/g, '')
    .slice(0, 40)
    .split(',')
    .map((k) => ({ ak: 'ak47', ma: 'm4a1', mp: 'mp5' }[k] || k))
    .join(',');

const invView = (u) => {
  const v = invOf(u);
  return { boxes: v.boxes, ch: v.ch, sk: v.sk, migrated: !!v.migrated };
};

function openBox(u) {
  const inv = invOf(u);
  const left = ['ch', 'sk']
    .flatMap((type) => RAR[type].map((rar, id) => ({ type, id, rar })))
    .filter((x) => !inv[x.type].includes(x.id));
  if (inv.boxes < 1 || !left.length) return null;
  const open = Object.keys(ODDS).filter((r) => left.some((x) => x.rar === r));
  let n = crypto.randomInt(open.reduce((a, r) => a + ODDS[r] * 10, 0));
  const rar = open.find((r) => (n -= ODDS[r] * 10) < 0);
  const pool = left.filter((x) => x.rar === rar);
  const item = pool[crypto.randomInt(pool.length)];
  inv.boxes--;
  inv[item.type].push(item.id);
  return { type: item.type, id: item.id };
}

function migrate(u, d) {
  const inv = invOf(u);
  if (inv.migrated || !d || typeof d !== 'object') return;
  for (const t of ['ch', 'sk']) {
    if (Array.isArray(d[t])) {
      for (const i of d[t]) {
        if (Number.isInteger(i) && i >= 0 && i < RAR[t].length && !inv[t].includes(i)) {
          inv[t].push(i);
        }
      }
    }
  }
  inv.boxes += Math.max(0, Math.min(20, d.boxes | 0));
  inv.migrated = true;
}

const PRICE = {
  'ch:0': 500, 'ch:1': 1000, 'ch:2': 800, 'ch:3': 2500, 'ch:4': 5000, 'ch:5': 10000, 'ch:6': 20000,
  'ch:7': 500, 'ch:8': 5000, 'ch:9': 2500, 'ch:10': 1000, 'ch:11': 500, 'ch:12': 800, 'ch:13': 1000, 'ch:14': 10000,
  'sk:0': 500, 'sk:1': 5000, 'sk:2': 2500, 'sk:3': 1000, 'sk:4': 500, 'sk:5': 800, 'sk:6': 1000, 'sk:7': 10000,
  'au:fogo': 1500, 'au:gelo': 1500, 'au:azul': 1500, 'au:fumaca': 1500, 'au:brilho': 1500,
  'au:raio': 5000, 'au:sombra': 5000, 'au:rubra': 5000, 'au:ouro': 5000, 'au:cosmo': 10000,
  'au:fenix': 20000, 'au:vazio': 24000
};
const EXCL = ['au:fenix', 'au:vazio'];
const today = () => new Date(Date.now() - 3 * 36e5).toISOString().slice(0, 10);
const offers = () => [
  ...EXCL,
  Object.keys(PRICE).filter((k) => k.startsWith('au:') && !EXCL.includes(k))[
    Math.floor((Date.now() - 3 * 36e5) / 864e5) % 10
  ]
];

function coin(u, v, why) {
  u.gold = Math.max(0, (u.gold || 0) + v);
  u.hist = [(v > 0 ? '+' : '') + v + ' · ' + why, ...(u.hist || [])].slice(0, 30);
}

function ensureUid(n) {
  if (!db[n]) return '';
  if (!db[n].uid) {
    let id;
    do {
      id = String(crypto.randomInt(1e8, 1e9));
    } while (Object.values(db).some((u) => u.uid === id));
    db[n].uid = id;
    save().catch(() => {});
  }
  return db[n].uid;
}

// prev: mapa da rodada anterior, que não pode se repetir
const okMap = (w, prev) => {
  let on = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].filter((i) => !cfg().maps?.[i]?.off);
  if (on.length > 1) on = on.filter((i) => i !== prev);
  return on.includes(w) ? w : on[crypto.randomInt(on.length || 1)] ?? 0;
};

async function readJsonBody(req, maxBytes = 1024) {
  const chunks = [];
  let totalBytes = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk), 'utf8');
    totalBytes += buf.length;
    if (totalBytes > maxBytes) {
      req.destroy();
      return { tooLarge: true, data: null };
    }
    chunks.push(buf);
  }
  const body = Buffer.concat(chunks, totalBytes).toString('utf8');
  if (!body) return { tooLarge: false, data: {} };
  try {
    return { tooLarge: false, data: JSON.parse(body) || {} };
  } catch {
    return { tooLarge: false, data: null };
  }
}

async function shopApi(q, url, me, out) {
  const u = db[me];
  if (!u) return out(401, { error: 'Entre na sua conta.' });
  ensureUid(me);

  let d = {};
  if (q.method === 'POST') {
    const parsed = await readJsonBody(q, 1200);
    if (parsed.tooLarge) return;
    if (!parsed.data) return out(400, { error: 'Dados inválidos.' });
    d = parsed.data;
  }

  const role = roleOf(me);
  const mine = () => ({
    gold: u.gold || 0,
    own: u.items || [],
    hist: u.hist || [],
    uid: u.uid,
    role,
    powers: role === 'owner' ? POW : [],
    offers: offers(),
    ends: (Math.floor((Date.now() - 3 * 36e5) / 864e5) + 1) * 864e5 + 3 * 36e5
  });

  if (url === '/api/shop') return out(200, mine());

  if (url === '/api/buy') {
    const k = String(d.item || '');
    const sale = !!d.bm && offers().includes(k);
    if (!Object.hasOwn(PRICE, k) || (EXCL.includes(k) && !sale)) {
      return out(400, { error: 'Item indisponível.' });
    }
    const s = cfg().shop?.[k] || {};
    if (s.off) return out(400, { error: 'Item indisponível.' });
    const base = Math.round((s.p ?? PRICE[k]) * (1 - (s.promo || 0) / 100));
    const cost = sale ? Math.round(base * 0.7) : base;
    if (
      (u.items || []).includes(k) ||
      (/^(ch|sk):/.test(k) && invOf(u)[k.slice(0, 2)].includes(+k.slice(3)))
    ) {
      return out(409, { error: 'Você já tem esse item.' });
    }
    if ((u.gold || 0) < cost) return out(400, { error: 'Ouro insuficiente.' });
    coin(u, -cost, k);
    (u.items ||= []).push(k);
    await save();
    return out(200, mine());
  }

  if (!role) return out(403, { error: 'Sem permissão.' });
  const own = role === 'owner';
  const mine2 = rolePerms(role);
  const can = (p) => mine2.includes(p);
  if (!mine2.length) return out(403, { error: 'Sem permissão.' });

  const n = Object.keys(db).find((x) => db[x]?.uid === String(d.id || ''));
  const boss = bossRec() || u;

  if (d.do) {
    const a = String(d.do);
    const deny = () => out(403, { error: 'Sem permissão.' });
    const mappedPerm = {
      unban: 'ban',
      unmute: 'mute',
      reward: 'bonus',
      giveall: 'give',
      take: 'give',
      restore: 'rank',
      heal: 'tp',
      bring: 'tp',
      goto: 'tp'
    }[a] || a;

    if (a === 'perms' || a === 'rank' ? !own : !can(mappedPerm) || (['giveall', 'take', 'restore'].includes(a) && !own)) {
      return deny();
    }

    if (['heal', 'bring', 'goto'].includes(a)) {
      if (!own) return deny();
      const me_ = clients.get(me);
      const x = n && clients.get(n);
      const ranked = (c) => [...c.rooms.keys()].some((k) => rooms.get(k)?.match && !rooms.get(k).match.done);
      if (!x) return out(404, { error: 'Jogador offline.' });
      if (ranked(x) || (me_ && ranked(me_))) return out(409, { error: 'Não funciona na ranqueada.' });
      if (a === 'heal') {
        send(x, { t: 'heal' });
      } else {
        const room = me_ && [...me_.rooms.keys()].find((k) => x.rooms.has(k));
        const from = a === 'bring' ? me_ : x;
        const to = a === 'bring' ? x : me_;
        const p = room && from.rooms.get(room);
        if (!p || !Number.isFinite(+p.x) || !Number.isFinite(+p.z)) {
          return out(409, { error: 'Os dois precisam estar na mesma partida.' });
        }
        send(to, { t: 'tp', x: +p.x, z: +p.z });
      }
      boss.log = [new Date().toISOString().slice(0, 16) + ' ' + me + ': ' + a + ' ' + (n || ''), ...(boss.log || [])].slice(0, 200);
      await save();
      return out(200, { ok: true });
    }

    if (a === 'announce') {
      clients.forEach((c) => send(c, { t: 'ann', text: String(d.v ?? '').slice(0, 120) }));
    } else if (a === 'bonus') {
      const x = Number(d.v);
      const h = Number(d.h);
      if (!(x >= 1 && x <= 3 && h > 0 && h <= 168)) {
        return out(400, { error: 'Bônus de 1 a 3, até 168 horas.' });
      }
      boss.bonus = { x, until: Date.now() + h * 36e5 };
    } else if (a === 'perms') {
      if (!Object.hasOwn(DEF, d.v) || d.v === 'dono') return out(400, { error: 'Cargo inválido.' });
      (boss.roles ||= {})[d.v] = PERMS.filter((p) => (Array.isArray(d.perms) ? d.perms : []).includes(p));
    } else if (a === 'reward') {
      const v = Math.trunc(Number(d.v));
      if (!(v > 0 && v <= 10000)) return out(400, { error: 'Use de 1 a 10000.' });
      Object.keys(db).forEach((x) => coin(db[x], v, 'evento'));
    } else if (a === 'config') {
      const k = String(d.v || '');
      const s = d.set && typeof d.set === 'object' ? d.set : {};
      const C = (boss.cfg ||= { shop: {}, guns: {}, maps: {}, modes: {} });
      const LIM = {
        shop: { p: [0, 1e6], promo: [0, 90], off: [0, 1] },
        guns: { damage: [1, 200], rate: [40, 3000], spread: [0, 0.2], up: [0, 0.1], off: [0, 1] },
        maps: { off: [0, 1] },
        modes: { off: [0, 1] }
      };
      const ok = {
        shop: Object.hasOwn(PRICE, k),
        guns: /^[a-z0-9]{2,12}$/.test(k),
        maps: /^[0-5]$/.test(k),
        modes: ['1', '2', '4', 'train'].includes(k)
      };
      if (!Object.hasOwn(LIM, d.kind) || !ok[d.kind]) {
        return out(400, { error: 'Configuração inválida.' });
      }
      const r = {};
      for (const [f, [min, max]] of Object.entries(LIM[d.kind])) {
        if (s[f] === '' || s[f] == null) continue;
        const x = Number(s[f]);
        if (!(x >= min && x <= max)) {
          return out(400, { error: f + ': use de ' + min + ' a ' + max + '.' });
        }
        r[f] = x;
      }
      (C[d.kind] ||= {})[k] = r;
    } else if (a === 'rooms') {
      const r = rooms.get(String(d.v || ''));
      if (!r) return out(404, { error: 'Sala não existe.' });
      if (!own && [...r.members].some((c) => roleOf(c.name))) return deny();
      if (r.match) r.match.done = true;
      [...r.members].forEach((c) => {
        send(c, { t: 'closed' });
        leave(c, String(d.v));
      });
    } else {
      if (!['ban', 'unban', 'kick', 'gold', 'give', 'giveall', 'take', 'restore', 'role', 'mute', 'unmute', 'rank'].includes(a)) {
        return out(400, { error: 'Ação inválida.' });
      }
      if (!n) return out(404, { error: 'Jogador não encontrado.' });
      const t = db[n];
      const tr = roleOf(n);
      delete boss._note;
      if (
        (tr === 'owner' && !(own && ['gold', 'give', 'giveall', 'take', 'restore', 'rank'].includes(a))) ||
        (n !== me && (RANK[tr] || 0) >= RANK[role]) ||
        (n === me && !own)
      ) {
        return deny();
      }

      if (a === 'gold') {
        const v = Math.trunc(Number(d.v));
        if (!v || Math.abs(v) > 1e6) return out(400, { error: 'Valor inválido.' });
        coin(t, v, 'admin');
      } else if (a === 'giveall') {
        t.items = Object.keys(PRICE);
        coin(t, 1000000, 'dar tudo');
      } else if (a === 'take') {
        if (!Object.hasOwn(PRICE, d.v)) return out(400, { error: 'Item inválido.' });
        t.items = (t.items || []).filter((k) => k !== d.v);
        const [y, i] = String(d.v).split(':');
        if (t.inv?.[y] && +i) t.inv[y] = t.inv[y].filter((x) => x !== +i);
      } else if (a === 'restore') {
        if (t.prevPts === undefined) return out(400, { error: 'Sem patente anterior.' });
        [t.pts, t.prevPts] = [t.prevPts, t.pts];
        const c = clients.get(n);
        if (c) send(c, { t: 'rank', pts: t.pts });
      } else if (a === 'give') {
        if (!Object.hasOwn(PRICE, d.v)) return out(400, { error: 'Item inválido.' });
        t.items = [...new Set([...(t.items || []), d.v])];
      } else if (a === 'role') {
        const nr = Object.hasOwn(DEF, d.v) ? d.v : '';
        if (!own && (nr === 'dono' || tr === 'dono')) return deny();
        if (!own && (RANK[nr] >= RANK[role] || rolePerms(nr).some((p) => !can(p)))) return deny();
        t.role = nr;
      } else if (a === 'mute') {
        const h = Math.max(0.1, Math.min(720, Number(d.h) || 1));
        t.mutedUntil = Date.now() + h * 36e5;
        const c = clients.get(n);
        c?.rooms.forEach((_, roomKey) => cast(roomKey, { t: 'mute', peer: c.id }, c));
      } else if (a === 'unmute') {
        t.mutedUntil = 0;
      } else if (a === 'rank') {
        const v = Number(d.v);
        if (d.v === '' || !Number.isInteger(v) || v < 0 || v > 100000) {
          return out(400, { error: 'Pontos de 0 a 100000.' });
        }
        t.prevPts = t.pts ?? 1000;
        boss._note = (t.pts ?? 1000) + ' → ' + v + ' pts';
        t.pts = v;
        t.season = season();
        const c = clients.get(n);
        if (c) send(c, { t: 'rank', pts: v });
      } else if (a === 'ban') {
        const h = Math.max(0, Math.min(87600, Number(d.h) || 0));
        t.banned = true;
        t.banUntil = h ? Date.now() + h * 36e5 : 0;
        t.banReason = String(d.v || '').slice(0, 100);
        kick(n, 'Você foi banido. ' + t.banReason);
      } else if (a === 'unban') {
        t.banned = false;
        t.banUntil = 0;
        t.banReason = '';
      } else {
        kick(n, 'Você foi expulso. ' + String(d.v || '').slice(0, 100));
      }
    }

    boss.log = [
      new Date().toISOString().slice(0, 16) + ' ' + me + ': ' + a + ' ' + (n || '') + ' ' + (boss._note || String(d.v ?? '').slice(0, 60)),
      ...(boss.log || [])
    ].slice(0, 200);
    delete boss._note;
    await save();
  }

  const all = Object.keys(db);
  return out(200, {
    role,
    perms: mine2,
    roles: Object.fromEntries(Object.keys(DEF).map((r) => [r, rolePerms(r)])),
    all: PERMS,
    items: Object.keys(PRICE),
    log: boss.log || [],
    stats: {
      Contas: all.length,
      Online: clients.size,
      Banidos: all.filter((x) => isBanned(db[x])).length,
      Salas: rooms.size,
      Partidas: [...rooms.values()].filter((r) => r.match && !r.match.done).length,
      'Ouro total': all.reduce((s, x) => s + (db[x].gold || 0), 0)
    },
    cfg: cfg(),
    bonus: boss.bonus?.until > Date.now() ? boss.bonus : null,
    rooms: [...rooms].map(([r, v]) => ({ r, who: [...v.members].map((c) => c.name), match: !!v.match && !v.match.done })),
    players: all.map((x) => ({ id: db[x].uid, name: x, online: clients.has(x), banned: isBanned(db[x]), role: roleOf(x) })),
    player: n
      ? {
          id: db[n].uid,
          name: n,
          role: roleOf(n),
          banned: isBanned(db[n]),
          muted: muted(n),
          why: db[n].banReason,
          gold: db[n].gold || 0,
          pts: db[n].pts,
          w: db[n].w,
          l: db[n].l,
          items: db[n].items || [],
          hist: db[n].hist || [],
          stats: db[n].stats || {}
        }
      : null
  });
}

function settle(m, isBot = false) {
  const [a, b] = m.score.split(':').map(Number);
  const durMin = Math.max(0.2, (m.durationMs || 60000) / 60000);
  const maxKillsAllowed = Math.max(10, Math.min(80, Math.ceil(durMin * 12)));

  for (const [n, team] of m.roster) {
    const u = user(n);
    if (!u) continue;
    const rawRep = m.reports.get(n) || { k: 0, d: 0 };
    const k = Math.max(0, Math.min(maxKillsAllowed, rawRep.k | 0));
    const d = Math.max(0, Math.min(maxKillsAllowed, rawRep.d | 0));
    const won = (a > b ? 0 : 1) === team;
    const perf = Math.max(-5, Math.min(10, k - d));
    const tier = Math.min(5, Math.max(0, ((u.pts ?? 1000) - 1000) / 300) | 0);
    const before = u.pts ?? 1000;

    let delta = won
      ? [40, 32, 25, 20, 15, 12][tier] + perf
      : Math.min(-5, -[10, 15, 20, 22, 25, 25][tier] + perf);

    let g = won ? 70 : 40;
    if (k > 0 && [...m.reports.values()].every((x) => Math.min(maxKillsAllowed, x.k | 0) <= k)) g += 30;
    g += Math.floor(Math.min(k, 50) / 5) * 10;

    if (isBot) {
      // Controle de teto diário e menor ganho em partidas solo contra bots
      const dKey = today();
      if (u.botDay !== dKey) {
        u.botDay = dKey;
        u.botGoldToday = 0;
        u.botPtsToday = 0;
      }
      if (delta > 0) {
        const allowPts = Math.max(0, BOT_MAX_PTS_DAY - (u.botPtsToday || 0));
        delta = Math.min(delta, allowPts, 15);
        u.botPtsToday = (u.botPtsToday || 0) + delta;
      }
      g = Math.min(g, 45);
      const allowGold = Math.max(0, BOT_MAX_GOLD_DAY - (u.botGoldToday || 0));
      g = Math.min(g, allowGold);
      u.botGoldToday = (u.botGoldToday || 0) + g;
    } else {
      if (won && crypto.randomInt(100) < Number(E.BOX_CHANCE ?? 10)) invOf(u).boxes++;
      if (won && u.day !== today()) {
        u.day = today();
        g += 50;
      }
      const B = bossRec()?.bonus;
      if (B && B.until > Date.now()) g = Math.round(g * B.x);
      if (roleOf(n) === 'vip') g = Math.round(g * 1.2);
    }

    u.pts = Math.max(0, before + delta);
    if (won) u.w = (u.w || 0) + 1;
    else u.l = (u.l || 0) + 1;
    u.games = (u.games || 0) + 1;

    if (g > 0) coin(u, g, isBot ? 'bot' : won ? 'vitória' : 'participação');
    const c = clients.get(n);
    if (c) send(c, { t: 'rank', pts: u.pts, delta: u.pts - before, won, isBot });
  }
  save().catch(() => {});
}

function settleBot(c, m) {
  const B = c.bot;
  const now = Date.now();
  const a = m.a | 0;
  const b = m.b | 0;
  if (!B || a === b || a < 0 || b < 0) return;
  if (a > 100 || b > 100) return;
  const elapsed = now - B.at;
  if (elapsed < BOT_MIN_MATCH_MS) return;
  if (c.lastBotRewardAt && now - c.lastBotRewardAt < BOT_COOLDOWN_MS) return;

  // Limita abates/mortes reportados à duração da partida
  const maxReasonable = Math.max(5, Math.ceil((elapsed / 60000) * 10));
  const k = Math.max(0, Math.min(maxReasonable, m.k | 0));
  const d = Math.max(0, Math.min(maxReasonable, m.d | 0));

  c.bot = null;
  c.lastBotRewardAt = now;
  const tm = m.tm === 1 ? 1 : 0;
  settle(
    {
      score: a + ':' + b,
      durationMs: elapsed,
      roster: new Map([[c.name, tm]]),
      reports: new Map([[c.name, { k, d }]])
    },
    true
  );
}

function handle(c, m) {
  if (!m || typeof m !== 'object') return;
  if (m.t === 'auth') {
    if (c.name) {
      return send(c, { t: 'denied', reason: 'already_authenticated' });
    }
    const n = who(m.token);
    if (!n) return send(c, { t: 'denied' });
    const old = clients.get(n);
    if (old && old !== c && !old.sock.destroyed) old.sock.destroy();
    c.name = n;
    clients.set(n, c);
    return send(c, {
      t: 'hello',
      uid: ensureUid(n),
      id: c.id,
      name: n,
      pts: user(n)?.pts ?? 1000,
      ice: ICE
    });
  }
  if (!c.name) return;

  if (['leave', 'result', 'botresult'].includes(m.t) && c.pw?.fly) {
    delete c.pw.fly;
    send(c, { t: 'pw', pw: c.pw });
  }
  if (m.t === 'botstart') {
    c.bot = { at: Date.now() };
    return;
  }
  if (m.t === 'power') {
    if (roleOf(c.name) !== 'owner' || !POW.includes(m.k)) return;
    c.pw ||= {};
    if (m.on) {
      c.pw[m.k] = 1;
      c.rooms.forEach((_, k) => {
        const M = rooms.get(k)?.match;
        if (M && !M.done) M.tainted = true;
      });
    } else {
      delete c.pw[m.k];
    }
    return send(c, { t: 'pw', pw: c.pw });
  }
  if (m.t === 'bring') {
    if (!rolePerms(roleOf(c.name)).includes('tp')) return;
    for (const k of c.rooms.keys()) {
      const room = rooms.get(k);
      const x = room && [...room.members].find((y) => y.id === m.peer);
      const p = c.rooms.get(k);
      const M = room?.match;
      if (x && p && (!M || roleOf(c.name) === 'owner') && (RANK[roleOf(x.name)] || 0) < RANK[roleOf(c.name)]) {
        if (M) M.tainted = true;
        send(x, { t: 'tp', x: +p.x, z: +p.z });
        const B = bossRec();
        if (B) {
          B.log = [new Date().toISOString().slice(0, 16) + ' ' + c.name + ': tp ' + x.name, ...(B.log || [])].slice(0, 200);
          save().catch(() => {});
        }
      }
    }
    return;
  }
  if (m.t === 'botresult') return settleBot(c, m);

  const r = String(m.r || '').slice(0, 60);
  if (m.t === 'join') {
    if (!r || c.rooms.size > 7) return;
    let room = rooms.get(r);
    if (!room) rooms.set(r, (room = { members: new Set() }));
    if (r.startsWith('pub-') && !room.maps) {
      room.maps = [okMap(m.want)];
      room.cur = 0;
    }
    room.members.add(c);
    c.rooms.set(r, null);
    return send(c, {
      t: 'joined',
      r,
      map: room.maps?.[room.cur],
      list: [...room.members]
        .filter((x) => x !== c)
        .map((x) => ({ peer: x.id, presence: x.rooms.get(r) }))
    });
  }

  // Sinalização RTC restrita estritamente à mesma sala informada em m.r
  if (m.t === 'rtc') {
    if (!r || !c.rooms.has(r)) return;
    if (muted(c.name) && m.d?.s) return;
    const room = rooms.get(r);
    if (!room) return;
    const to = [...room.members].find((x) => x !== c && x.id === m.to);
    return to && send(to, { t: 'rtc', r, from: c.id, d: m.d });
  }

  if (!c.rooms.has(r)) return;
  const room = rooms.get(r);
  if (!room) return;

  if (m.t === 'leave') leave(c, r);
  if (m.t === 'map') {
    const n = m.n | 0;
    if (n < 0 || n > 999) return;
    room.maps ||= [];
    room.maps[n] ??= okMap(m.want, room.maps[n - 1]);
    room.cur = Math.max(room.cur || 0, n);
    return send(c, { t: 'map', r, n, map: room.maps[n] });
  }
  if (m.t === 'pres') {
    const now = Date.now();
    if (now - c.presWindowStart >= 1000) {
      c.presWindowStart = now;
      c.presCount = 0;
    }
    if (++c.presCount > MAX_PRES_PER_SEC) return;

    if (m.d && typeof m.d === 'object') {
      const safe = { ...m.d };
      if (!c.pw?.fly && !c.pw?.jump && Number(safe.y) > 1.5) safe.y = 1.5;
      delete safe.pw;
      delete safe.tag;
      if (Object.keys(c.pw || {}).length) safe.pw = c.pw;
      safe.tag = (BADGE[roleOf(c.name)] || '') + require('./clan.js').tagDe(db[c.name]);
      c.rooms.set(r, safe);
      cast(r, { t: 'p', r, peer: c.id, d: safe }, c);
    }
  }
  if (
    m.t === 'emit' &&
    !(muted(c.name) && ['chat', 'voice'].includes(m.topic)) &&
    !(m.topic === 'hit' && [...room.members].some((x) => x.id === m.d?.target && (x.pw?.god || x.pw?.inv)))
  ) {
    cast(r, { t: 'msg', r, topic: String(m.topic || ''), data: m.d, peer: c.id });
  }
  if (m.t === 'start' && !room.match && (m.n === 2 || m.n === 4) && room.members.size === m.n * 2) {
    const roster = new Map([...room.members].map((x) => [x.name, x.rooms.get(r)?.tm === 1 ? 1 : 0]));
    if (roster.size === m.n * 2 && [...roster.values()].filter(Boolean).length === m.n) {
      room.match = { n: m.n, roster, at: Date.now(), reports: new Map() };
      room.members.forEach((x) => {
        if (roleOf(x.name) !== 'owner') {
          x.pw = {};
          send(x, { t: 'pw', pw: {} });
        } else if (Object.keys(x.pw || {}).length) {
          room.match.tainted = true;
        }
      });
    }
  }

  const M = room.match;
  if (m.t === 'result' && M && !M.done && M.roster.has(c.name)) {
    const elapsed = Date.now() - M.at;
    if (elapsed < Number(E.MIN_MATCH_MS ?? 15000)) return;
    const a = m.a | 0;
    const b = m.b | 0;
    if (a === b || a < 0 || b < 0 || a > 100 || b > 100) return;
    if (M.tainted) {
      M.done = true;
      room.members.forEach((x) => send(x, { t: 'ann', text: 'Partida com habilidades do dono: os pontos não mudam' }));
      return;
    }

    // Só aceita o primeiro reporte de cada jogador
    if (!M.reports.has(c.name)) {
      M.reports.set(c.name, {
        team: M.roster.get(c.name),
        score: a + ':' + b,
        k: Math.max(0, m.k | 0),
        d: Math.max(0, m.d | 0)
      });
    }

    const matching = [...M.reports.values()].filter((x) => x.score === a + ':' + b);
    const hasTeam0 = matching.some((x) => x.team === 0);
    const hasTeam1 = matching.some((x) => x.team === 1);
    // Exige maioria absoluta E confirmação de ambos os times para encerrar o placar
    if (matching.length > M.n && hasTeam0 && hasTeam1) {
      M.done = true;
      M.score = a + ':' + b;
      M.durationMs = elapsed;
      setTimeout(() => settle(M, false), 1500);
    }
  }
}

const server = http.createServer(async (q, res) => {
  const url = (q.url || '/').split('?')[0];
  const out = (c, o) => {
    if (res.headersSent) return;
    res.writeHead(c, { 'content-type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify(o));
  };

  try {
    const bearer = String(q.headers.authorization || '').replace(/^Bearer\s+/i, '');

    if (['/api/shop', '/api/buy', '/api/admin'].includes(url)) {
      const me = who(bearer);
      if (!me) return out(401, { error: 'Entre na sua conta.' });
      return await shopApi(q, url, me, out);
    }

    if (url === '/api/equip') {
      const me = who(bearer);
      if (!me) return out(401, { error: 'Entre na sua conta.' });
      const u = db[me];
      if (q.method !== 'POST') {
        return out(200, { eq: u.eq ? { ...u.eq, load: fixLoad(u.eq.load) } : null });
      }
      const parsed = await readJsonBody(q, 1000);
      if (parsed.tooLarge) return;
      if (!parsed.data) return out(400, { error: 'Dados inválidos.' });
      const d = parsed.data;
      const inv = invOf(u);
      u.eq = {
        ch: inv.ch.includes(+d.ch) ? +d.ch : 0,
        sk: inv.sk.includes(+d.sk) ? +d.sk : 0,
        load: fixLoad(d.load)
      };
      await save();
      return out(200, { eq: u.eq });
    }

    if (url.startsWith('/api/mail/')) {
      return await require('./email.js')(url, q, out, { db, me: who(bearer), save, hash: hashAsync, body: readJsonBody });
    }

    if (url === '/api/clan') {
      return await require('./clan.js').rotas(q, out, { db, me: who(bearer), save, body: readJsonBody });
    }

    if (url === '/api/config') {
      return out(200, cfg());
    }

    if (url === '/api/top') {
      const me = who(bearer);
      if (!me) return out(401, { error: 'Entre na sua conta.' });
      const all = Object.keys(db)
        .map((n) => ({ n, id: db[n].uid, pts: user(n)?.pts ?? 1000, w: db[n].w || 0, l: db[n].l || 0 }))
        .sort((a, b) => b.pts - a.pts)
        .map((u, i) => {
          const elite = i < 100 && u.pts >= 2500;
          return {
            ...u,
            n: (BADGE[roleOf(u.n)] || '') + (elite ? '★ ' : '') + require('./clan.js').tagDe(db[u.n]) + u.n,
            elite,
            pos: i + 1,
            me: u.n === me
          };
        });
      return out(200, all.filter((u) => u.pos <= 100 || u.me));
    }

    if (url === '/api/stats') {
      const me = who(bearer);
      if (!me) return out(401, { error: 'Entre na sua conta.' });
      const u = db[me];
      u.stats ||= {};
      if (q.method === 'POST') {
        const parsed = await readJsonBody(q, 1000);
        if (parsed.tooLarge) return;
        const d = parsed.data || {};
        let changed = false;
        for (const k of ['k', 'd', 'm', 'w', 'l', 'best', 'hits', 'shots']) {
          const v = Math.min(1e9, Math.floor(Number(d[k])));
          if (Number.isFinite(v) && v > (u.stats[k] || 0)) {
            u.stats[k] = v;
            changed = true;
          }
        }
        if (changed) await save();
      }
      return out(200, u.stats);
    }

    if (url === '/api/inv' || url === '/api/box/open') {
      const me = who(bearer);
      if (!me) return out(401, { error: 'Entre na sua conta.' });
      const u = db[me];
      let d = {};
      let item = null;
      if (q.method === 'POST') {
        const parsed = await readJsonBody(q, 2500);
        if (parsed.tooLarge) return;
        if (!parsed.data) return out(400, { error: 'Dados inválidos.' });
        d = parsed.data;
        if (url === '/api/inv') {
          migrate(u, d);
        } else {
          item = openBox(u);
          if (!item) return out(409, { error: 'Nenhuma caixa disponível.' });
        }
        await save();
      }
      return out(200, { ...invView(u), item });
    }

    if (url === '/api/find') {
      const id = new URLSearchParams((q.url || '').split('?')[1] || '').get('id') || '';
      const n = /^\d{9}$/.test(id) && Object.keys(db).find((k) => db[k]?.uid === id);
      return out(200, n ? { id, name: n, pts: user(n)?.pts ?? 1000 } : {});
    }

    if (url === '/api/check') {
      const n = (new URLSearchParams((q.url || '').split('?')[1] || '').get('name') || '').toLowerCase();
      return out(200, { free: /^[a-z0-9_]{3,14}$/.test(n) && !Object.hasOwn(db, n) });
    }

    if (q.method === 'POST' && ['/api/login', '/api/register', '/api/recover'].includes(url)) {
      const ip = String(q.headers['x-forwarded-for'] || q.socket.remoteAddress || '').split(',')[0].trim();
      tries.set(ip, (tries.get(ip) || 0) + 1);
      if (tries.get(ip) > 30) {
        return out(429, { error: 'Muitas tentativas. Espere um minuto.' });
      }
      const parsed = await readJsonBody(q, 1000);
      if (parsed.tooLarge) return;
      if (!parsed.data) return out(400, { error: 'Dados inválidos.' });
      const d = parsed.data;

      const n = String(d.name || '').trim();
      const p = String(d.pass || '');
      const email = String(d.email || '').trim().toLowerCase();
      const byMail = (e) => Object.keys(db).find((k) => db[k]?.email === e);
      const key = (n.includes('@') ? byMail(n.toLowerCase()) : n.toLowerCase()) || '';

      const newCode = async (u) => {
        const code = crypto.randomBytes(6).toString('hex').toUpperCase();
        u.rec = await hashAsync(code, u.salt);
        u.recExp = Date.now() + RECOVER_CODE_TTL_MS;
        return code;
      };

      if (p.length < 6) {
        return out(400, { error: 'A senha precisa de 6 ou mais caracteres.' });
      }

      let recovery;
      if (url === '/api/register') {
        if (!/^[A-Za-z0-9_]{3,14}$/.test(n)) {
          return out(400, { error: 'Nome: 3 a 14 letras, números ou _.' });
        }
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || email.length > 80) {
          return out(400, { error: 'E-mail inválido.' });
        }
        if (Object.hasOwn(db, key)) return out(409, { error: 'Esse nome já existe.' });
        if (byMail(email)) return out(409, { error: 'Esse e-mail já tem conta.' });
        const salt = crypto.randomBytes(16).toString('hex');
        const pwHash = await hashAsync(p, salt);
        db[key] = {
          id: crypto.randomUUID(),
          name: key,
          email,
          salt,
          hash: pwHash,
          pts: 1000,
          w: 0,
          l: 0,
          games: 0,
          season: season(),
          inv: { boxes: 0, ch: [0], sk: [0], migrated: true }
        };
        recovery = await newCode(db[key]);
        await save();
      } else if (url === '/api/recover') {
        const now = Date.now();
        const lockKey = 'rec:' + ip + ':' + key;
        const st = recoverTries.get(lockKey) || { count: 0, resetAt: now + RECOVER_LOCK_MS, lockUntil: 0 };
        if (st.lockUntil > now) {
          return out(429, { error: 'Muitas tentativas de recuperação. Tente novamente mais tarde.' });
        }
        if (st.resetAt < now) {
          st.count = 0;
          st.resetAt = now + RECOVER_LOCK_MS;
        }

        const u = Object.hasOwn(db, key) && db[key];
        const codeHash = u && u.salt ? await hashAsync(String(d.code || '').trim().toUpperCase(), u.salt) : null;
        const valid =
          u &&
          u.rec &&
          u.recExp &&
          u.recExp > now &&
          codeHash &&
          u.rec === codeHash;

        // código enviado por e-mail (vale 15 minutos e 5 tentativas)
        const m = u && u.mrec;
        const okMail = !!(m && codeHash && m.exp > now && m.h === codeHash);
        if (m && !okMail && ++m.n >= 5) delete u.mrec;

        if (!valid && !okMail) {
          st.count++;
          if (st.count >= MAX_RECOVER_ATTEMPTS) {
            st.lockUntil = now + RECOVER_LOCK_MS;
            if (u) {
              u.rec = null;
              u.recExp = 0;
              await save();
            }
          }
          recoverTries.set(lockKey, st);
          return out(401, { error: 'Nome, código incorreto ou código expirado.' });
        }

        recoverTries.delete(lockKey);
        delete u.mrec;
        u.hash = await hashAsync(p, u.salt);
        recovery = await newCode(u);
        await save();
      } else {
        const acc = Object.hasOwn(db, key) ? db[key] : null;
        const pwHash = acc && acc.salt ? await hashAsync(p, acc.salt) : null;
        if (!acc || !pwHash || acc.hash !== pwHash) {
          return out(401, { error: 'Nome ou senha incorretos.' });
        }
        if (isBanned(db[key])) {
          return out(403, {
            error:
              'Conta banida. Motivo: ' +
              (db[key].banReason || 'não informado') +
              (db[key].banUntil
                ? ' · até ' + new Date(db[key].banUntil - 3 * 36e5).toISOString().slice(0, 16).replace('T', ' ')
                : ' · permanente')
          });
        }
        if (!db[key].rec || !db[key].recExp || db[key].recExp <= Date.now()) {
          recovery = await newCode(db[key]);
          await save();
        }
      }

      return out(200, { token: sign(key), name: key, recovery });
    }

    const rawName = url === '/' ? 'index.html' : url.slice(1);
    const safeName = path.basename(rawName);
    const allowedFiles = [
      'index.html',
      'net.js',
      'loading.jpg',
      'manifest.json',
      'service-worker.js',
      'icon-192.png',
      'icon-512.png',
      'maskable-192.png',
      'maskable-512.png'
    ];
    if (safeName !== rawName || !allowedFiles.includes(safeName)) {
      return out(404, {});
    }

    const file = path.join(__dirname, safeName);
    fs.readFile(file, (err, data) => {
      if (err) return out(404, {});
      let body = data;
      if (safeName === 'manifest.json') {
        try {
          body = JSON.stringify({ ...JSON.parse(data.toString('utf8')), display: 'fullscreen', orientation: 'landscape' });
        } catch {}
      }
      const ext = path.extname(safeName).slice(1);
      res.writeHead(200, {
        'content-type': TYPES[ext] || 'application/octet-stream',
        'cache-control': 'no-cache'
      });
      res.end(body);
    });
  } catch (e) {
    console.error('Erro HTTP:', e);
    out(500, { error: 'Erro interno no servidor.' });
  }
});

server.on('upgrade', (q, sock) => {
  const key = q.headers['sec-websocket-key'];
  const reqUrl = (q.url || '').split('?')[0];
  if (reqUrl !== '/ws' || !key) return sock.destroy();

  const ip = String(q.headers['x-forwarded-for'] || q.socket.remoteAddress || '').split(',')[0].trim();
  const active = ipConns.get(ip) || 0;
  if (active >= MAX_WS_CONN_PER_IP) return sock.destroy();
  ipConns.set(ip, active + 1);

  const accept = crypto
    .createHash('sha1')
    .update(key + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11')
    .digest('base64');

  sock.write(
    'HTTP/1.1 101 Switching Protocols\r\n' +
      'Upgrade: websocket\r\n' +
      'Connection: Upgrade\r\n' +
      'Sec-WebSocket-Accept: ' +
      accept +
      '\r\n\r\n'
  );

  const c = {
    sock,
    id: crypto.randomBytes(5).toString('hex'),
    ip,
    rooms: new Map(),
    seen: Date.now(),
    msgWindowStart: Date.now(),
    msgCount: 0,
    presWindowStart: Date.now(),
    presCount: 0
  };
  let buf = Buffer.alloc(0);

  const timer = setInterval(() => {
    if (Date.now() - c.seen > 30000) sock.destroy();
  }, 5000);

  sock.on('data', (d) => {
    c.seen = Date.now();
    buf = Buffer.concat([buf, d]);
    if (buf.length > MAX_WS_PAYLOAD * 2) {
      sock.destroy();
      return;
    }

    while (buf.length >= 2) {
      const fin = !!(buf[0] & 128);
      const op = buf[0] & 15;
      const masked = !!(buf[1] & 128);
      let n = buf[1] & 127;
      let o = 2;

      if (n === 126) {
        if (buf.length < 4) break;
        n = buf.readUInt16BE(2);
        o = 4;
      } else if (n === 127) {
        sock.destroy();
        return;
      }

      if (n > MAX_WS_PAYLOAD || !fin || !masked) {
        sock.destroy();
        return;
      }

      const frameLen = o + 4 + n;
      if (buf.length < frameLen) break;

      const mask = buf.subarray(o, o + 4);
      const p = Buffer.from(buf.subarray(o + 4, frameLen));
      for (let i = 0; i < p.length; i++) p[i] ^= mask[i & 3];
      buf = buf.subarray(frameLen);

      // Control frames (op >= 8) must have payload <= 125 bytes and FIN=1
      if (op >= 8 && (!fin || n > 125)) {
        sock.destroy();
        return;
      }
      if (op === 8) {
        sock.destroy();
        return;
      }
      if (op === 9) {
        sendPong(sock, p);
        continue;
      }
      if (op === 10) {
        continue;
      }
      if (op !== 1) {
        sock.destroy();
        return;
      }
      if (op === 1) {
        const now = Date.now();
        if (now - c.msgWindowStart >= 1000) {
          c.msgWindowStart = now;
          c.msgCount = 0;
        }
        if (++c.msgCount > MAX_WS_MSGS_PER_SEC) {
          sock.destroy();
          return;
        }
        try {
          handle(c, JSON.parse(p.toString('utf8')));
        } catch (e) {
          console.error('WS JSON:', e.message);
        }
      }
    }
  });

  sock.on('error', () => {});
  sock.on('close', () => {
    clearInterval(timer);
    const left = (ipConns.get(ip) || 1) - 1;
    if (left <= 0) ipConns.delete(ip);
    else ipConns.set(ip, left);
    [...c.rooms.keys()].forEach((r) => leave(c, r));
    if (clients.get(c.name) === c) clients.delete(c.name);
  });
});

let dbLoaded = false;

(async () => {
  try {
    if (useRedis) {
      const raw = await redis(['GET', 'arena_db']);
      db = JSON.parse(raw || '{}');
      if (!db || typeof db !== 'object' || Array.isArray(db)) {
        throw new Error('Formato inválido de arena_db no Redis');
      }
      if (raw) {
        await redis(['SET', 'arena_db_backup_' + today(), raw, 'NX', 'EX', 2592000]);
      }
      dbLoaded = true;
    } else {
      const dbPath = path.join(__dirname, 'db.json');
      try {
        const rawLocal = fs.readFileSync(dbPath, 'utf8');
        db = JSON.parse(rawLocal || '{}');
        if (!db || typeof db !== 'object' || Array.isArray(db)) {
          throw new Error('Formato inválido de db.json');
        }
      } catch (e) {
        if (e.code === 'ENOENT') {
          db = {};
        } else {
          throw e;
        }
      }
      dbLoaded = true;
    }
  } catch (e) {
    console.error('Falha crítica ao carregar base inicial (abortando para evitar sobrescrita):', e.message);
    process.exit(1);
  }

  Object.keys(db).forEach(ensureUid);
  const port = Number(E.PORT) || 3000;
  server.listen(port, () => console.log('Arena Strike no ar na porta ' + port));
})();
