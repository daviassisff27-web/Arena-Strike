const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto');
const E=process.env;
// chave fixa do login: a sessão continua valendo depois que o Render reinicia
const SECRET=E.SECRET||(E.UPSTASH_REDIS_REST_TOKEN?crypto.createHash('sha256').update('sessao:'+E.UPSTASH_REDIS_REST_TOKEN).digest('hex'):crypto.randomBytes(32).toString('hex'));
const ICE=E.ICE_SERVERS?JSON.parse(E.ICE_SERVERS):[{urls:'stun:stun.l.google.com:19302'}];
let db={};
async function redis(cmd){
  for(let i=1;;i++)try{
    const r=await fetch(E.UPSTASH_REDIS_REST_URL,{method:'POST',headers:{Authorization:'Bearer '+E.UPSTASH_REDIS_REST_TOKEN},body:JSON.stringify(cmd),signal:AbortSignal.timeout(8000)});
    if(!r.ok)throw Error('redis '+r.status);return (await r.json()).result
  }catch(e){if(i>=3)throw e;await new Promise(f=>setTimeout(f,400*i))}
}
const useRedis=!!E.UPSTASH_REDIS_REST_URL;
if(E.RENDER&&!useRedis)console.error('ATENÇÃO: sem Upstash configurado, os dados somem quando o Render reinicia.');
// uma gravação por vez, sempre com os dados mais novos; se falhar, tenta de novo
let dirty=false,saving=null;
function save(){
  if(!useRedis){fs.writeFileSync('db.json',JSON.stringify(db));return Promise.resolve()}
  dirty=true;
  return saving||=(async()=>{try{while(dirty){dirty=false;await redis(['SET','arena_db',JSON.stringify(db)])}}
    catch(e){dirty=true;console.error('NÃO SALVOU:',e.message);setTimeout(save,3000)}finally{saving=null}})();
}
const season=()=>{const d=new Date();return d.getUTCFullYear()+' T'+(Math.floor(d.getUTCMonth()/3)+1)};
function user(n){const u=db[n];if(u&&u.season!==season()){u.pts=Math.floor(1000+(u.pts-1000)*.6);u.season=season()}return u}
const mac=v=>crypto.createHmac('sha256',SECRET).update(v).digest('hex');
const sign=n=>{const v=n+'.'+(Date.now()+30*864e5);return v+'.'+mac(v)};
const who=t=>{const [n,exp,h]=String(t).split('.'),good=Buffer.from(mac(n+'.'+exp));return h&&Buffer.byteLength(h)===good.length&&crypto.timingSafeEqual(Buffer.from(h),good)&&Number(exp)>Date.now()&&Object.hasOwn(db,n)&&!db[n].banned?n:null};
const hash=(p,s)=>crypto.scryptSync(p,s,32).toString('hex');
const tries=new Map();setInterval(()=>tries.clear(),60000).unref();
const TYPES={html:'text/html; charset=utf-8',js:'text/javascript',json:'application/json',png:'image/png'};
// ---- caixas e inventário (o sorteio é só aqui no servidor) ----
const RAR={"ch": ["Comum", "Rara", "Incomum", "Épica", "Lendária", "Mítica", "Suprema"], "sk": ["Comum", "Lendária", "Épica", "Rara", "Comum", "Incomum", "Rara", "Mítica"]};
const ODDS={Comum:39.5,Incomum:25,Rara:18,'Épica':11,'Lendária':5,'Mítica':1,Suprema:0.5};
function invOf(u){
  u.inv||={boxes:0,ch:[0],sk:[0]};
  // itens comprados na loja ou dados pelo dono também contam
  for(const k of u.items||[]){const [t,i]=k.split(':');if((t==='ch'||t==='sk')&&!u.inv[t].includes(+i))u.inv[t].push(+i)}
  return u.inv;
}
const invView=u=>{const v=invOf(u);return {boxes:v.boxes,ch:v.ch,sk:v.sk,migrated:!!v.migrated}};
function openBox(u){
  const inv=invOf(u),left=['ch','sk'].flatMap(type=>RAR[type].map((rar,id)=>({type,id,rar}))).filter(x=>!inv[x.type].includes(x.id));
  if(inv.boxes<1||!left.length)return null;
  const open=Object.keys(ODDS).filter(r=>left.some(x=>x.rar===r));
  let n=crypto.randomInt(open.reduce((a,r)=>a+ODDS[r]*10,0));
  const rar=open.find(r=>(n-=ODDS[r]*10)<0),pool=left.filter(x=>x.rar===rar),item=pool[crypto.randomInt(pool.length)];
  inv.boxes--;inv[item.type].push(item.id);return {type:item.type,id:item.id};
}
// uma única vez por conta antiga: leva para a conta o que estava salvo no celular
function migrate(u,d){
  const inv=invOf(u);if(inv.migrated)return;
  for(const t of ['ch','sk'])if(Array.isArray(d[t]))for(const i of d[t])if(Number.isInteger(i)&&i>=0&&i<RAR[t].length&&!inv[t].includes(i))inv[t].push(i);
  inv.boxes+=Math.max(0,Math.min(20,d.boxes|0));inv.migrated=true;
}

// ---- Ouro, loja e painel do dono ----
const PRICE={"ch:0": 500, "ch:1": 1000, "ch:2": 800, "ch:3": 2500, "ch:4": 5000, "ch:5": 10000, "ch:6": 20000, "ch:7": 500, "ch:8": 5000, "ch:9": 2500, "ch:10": 1000, "ch:11": 500, "ch:12": 800, "ch:13": 1000, "ch:14": 10000, "sk:0": 500, "sk:1": 5000, "sk:2": 2500, "sk:3": 1000, "sk:4": 500, "sk:5": 800, "sk:6": 1000, "sk:7": 10000, "au:fogo": 1500, "au:gelo": 1500, "au:azul": 1500, "au:fumaca": 1500, "au:brilho": 1500, "au:raio": 5000, "au:sombra": 5000, "au:rubra": 5000, "au:ouro": 5000, "au:cosmo": 10000, "au:fenix": 20000, "au:vazio": 24000}, EXCL=['au:fenix','au:vazio'];
const today=()=>new Date(Date.now()-3*36e5).toISOString().slice(0,10); // dia no horário de Brasília
const offers=()=>[...EXCL,Object.keys(PRICE).filter(k=>k.startsWith('au:')&&!EXCL.includes(k))[Math.floor((Date.now()-3*36e5)/864e5)%10]];
function coin(u,v,why){u.gold=Math.max(0,(u.gold||0)+v);u.hist=[(v>0?'+':'')+v+' · '+why,...(u.hist||[])].slice(0,30)}
const roleOf=n=>E.OWNER_UID&&db[n].uid===E.OWNER_UID?'owner':db[n].role==='admin'?'admin':'';
async function shopApi(q,url,me,out){
  const u=db[me];ensureUid(me);let d={};
  if(q.method==='POST'){let body='';for await(const c of q){body+=c;if(body.length>600)return q.destroy()}try{d=JSON.parse(body)||{}}catch{return out(400,{error:'Dados inválidos.'})}}
  const role=roleOf(me), mine=()=>({gold:u.gold||0,own:u.items||[],hist:u.hist||[],uid:u.uid,role,offers:offers(),ends:(Math.floor((Date.now()-3*36e5)/864e5)+1)*864e5+3*36e5});
  if(url==='/api/shop')return out(200,mine());
  if(url==='/api/buy'){
    const k=String(d.item),sale=!!d.bm&&offers().includes(k);
    if(!Object.hasOwn(PRICE,k)||(EXCL.includes(k)&&!sale))return out(400,{error:'Item indisponível.'});
    const cost=sale?Math.round(PRICE[k]*.7):PRICE[k];
    if((u.items||[]).includes(k)||(/^(ch|sk):/.test(k)&&invOf(u)[k.slice(0,2)].includes(+k.slice(3))))return out(409,{error:'Você já tem esse item.'});
    if((u.gold||0)<cost)return out(400,{error:'Ouro insuficiente.'});
    coin(u,-cost,k);(u.items||=[]).push(k);await save();return out(200,mine())}
  if(!role)return out(403,{error:'Sem permissão.'});
  const n=Object.keys(db).find(x=>db[x].uid===String(d.id||''));
  const boss=Object.values(db).find(x=>E.OWNER_UID&&x.uid===E.OWNER_UID)||u;
  const info=()=>({players:Object.keys(db).map(x=>({id:db[x].uid,name:x,online:clients.has(x),banned:!!db[x].banned})).slice(0,200),
    player:n&&{id:db[n].uid,name:n,gold:db[n].gold||0,pts:db[n].pts,w:db[n].w,l:db[n].l,items:db[n].items||[],banned:!!db[n].banned,role:roleOf(n)},log:boss.log||[],items:Object.keys(PRICE)});
  if(d.do){
    if(d.do==='announce'){if(role!=='owner')return out(403,{error:'Só o dono.'});clients.forEach(c=>send(c,{t:'ann',text:String(d.v).slice(0,120)}))}
    else{
      if(!n)return out(404,{error:'Jogador não encontrado.'});
      const t=db[n],target=roleOf(n);
      if(target==='owner'&&n!==me)return out(403,{error:'O dono não pode ser alterado.'});
      if(['gold','give','admin'].includes(d.do)&&role!=='owner')return out(403,{error:'Só o dono.'});
      if(d.do==='gold'){const v=Math.trunc(Number(d.v));if(!v||Math.abs(v)>1e6)return out(400,{error:'Valor inválido.'});coin(t,v,'dono')}
      else if(d.do==='give'){if(!Object.hasOwn(PRICE,d.v))return out(400,{error:'Item inválido.'});t.items=[...new Set([...(t.items||[]),d.v])]}
      else if(d.do==='admin')t.role=t.role==='admin'?'':'admin';
      else if(d.do==='ban'){if(n===me||(target&&role!=='owner'))return out(403,{error:'Sem permissão.'});t.banned=!t.banned;if(t.banned)clients.get(n)?.sock.destroy()}
      else return out(400,{error:'Ação inválida.'})}
    boss.log=[new Date().toISOString().slice(0,16)+' '+me+': '+d.do+' '+(n||'')+' '+String(d.v??''),...(boss.log||[])].slice(0,100);await save()}
  return out(200,info())}
const server=http.createServer(async(q,res)=>{
  const url=q.url.split('?')[0], out=(c,o)=>{res.writeHead(c,{'content-type':'application/json'});res.end(JSON.stringify(o))};
  if(['/api/shop','/api/buy','/api/admin'].includes(url)){const me=who(String(q.headers.authorization).replace('Bearer ',''));return me?shopApi(q,url,me,out).catch(e=>{console.error(e);out(500,{error:'Erro no servidor.'})}):out(401,{error:'Entre na sua conta.'})}
  if(url==='/api/top'){const me=who(String(q.headers.authorization).replace('Bearer ',''));if(!me)return out(401,{error:'Entre na sua conta.'});
    const all=Object.keys(db).map(n=>({n,pts:user(n).pts,w:db[n].w,l:db[n].l})).sort((a,b)=>b.pts-a.pts).map((u,i)=>{const elite=i<100&&u.pts>=2500;return {...u,n:elite?'★ '+u.n:u.n,elite,pos:i+1,me:u.n===me}});
    return out(200,all.filter(u=>u.pos<=100||u.me))}
  if(url==='/api/stats'){const me=who(String(q.headers.authorization).replace('Bearer ',''));if(!me)return out(401,{error:'Entre na sua conta.'});
    const u=db[me];u.stats||={};
    if(q.method==='POST'){let body='';for await(const c of q){body+=c;if(body.length>500)return q.destroy()}
      let d;try{d=JSON.parse(body)||{}}catch{return out(400,{})}
      let changed=false;for(const k of ['k','d','m','w','l','best','hits','shots']){const v=Math.min(1e9,Math.floor(Number(d[k])));if(v>(u.stats[k]||0)){u.stats[k]=v;changed=true}}
      if(changed)await save()}
    return out(200,u.stats)}
  if(url==='/api/inv'||url==='/api/box/open'){const me=who(String(q.headers.authorization).replace('Bearer ',''));if(!me)return out(401,{error:'Entre na sua conta.'});
    const u=db[me];let d={},item=null;
    if(q.method==='POST'){let body='';for await(const c of q){body+=c;if(body.length>2000)return q.destroy()}try{d=JSON.parse(body||'{}')||{}}catch{return out(400,{error:'Dados inválidos.'})}
      if(url==='/api/inv')migrate(u,d);else{item=openBox(u);if(!item)return out(409,{error:'Nenhuma caixa disponível.'})}
      await save()}
    return out(200,{...invView(u),item})}
  if(url==='/api/find'){const id=new URLSearchParams(q.url.split('?')[1]).get('id')||'',n=/^\d{9}$/.test(id)&&Object.keys(db).find(k=>db[k].uid===id);return out(200,n?{id,name:n,pts:user(n).pts}:{})}
  if(url==='/api/check'){const n=(new URLSearchParams(q.url.split('?')[1]).get('name')||'').toLowerCase();return out(200,{free:/^[a-z0-9_]{3,14}$/.test(n)&&!Object.hasOwn(db,n)})}
  if(q.method==='POST'&&['/api/login','/api/register','/api/recover'].includes(url)){
    const ip=String(q.headers['x-forwarded-for']||q.socket.remoteAddress);tries.set(ip,(tries.get(ip)||0)+1);
    if(tries.get(ip)>30)return out(429,{error:'Muitas tentativas. Espere um minuto.'});
    let body='';for await(const c of q){body+=c;if(body.length>500)return q.destroy()}
    let d;try{d=JSON.parse(body)||{}}catch{return out(400,{error:'Dados inválidos.'})}
    const n=String(d.name||'').trim(),p=String(d.pass||''),email=String(d.email||'').trim().toLowerCase();
    const byMail=e=>Object.keys(db).find(k=>db[k].email===e);
    const key=(n.includes('@')?byMail(n.toLowerCase()):n.toLowerCase())||'';
    const newCode=u=>{const code=crypto.randomBytes(5).toString('hex').toUpperCase();u.rec=hash(code,u.salt);return code};
    if(p.length<6)return out(400,{error:'A senha precisa de 6 ou mais caracteres.'});
    let recovery;
    if(url==='/api/register'){
      if(!/^[A-Za-z0-9_]{3,14}$/.test(n))return out(400,{error:'Nome: 3 a 14 letras, números ou _.'});
      if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)||email.length>80)return out(400,{error:'E-mail inválido.'});
      if(Object.hasOwn(db,key))return out(409,{error:'Esse nome já existe.'});
      if(byMail(email))return out(409,{error:'Esse e-mail já tem conta.'});
      const salt=crypto.randomBytes(16).toString('hex');db[key]={id:crypto.randomUUID(),name:key,email,salt,hash:hash(p,salt),pts:1000,w:0,l:0,games:0,season:season(),inv:{boxes:0,ch:[0],sk:[0],migrated:true}};
      recovery=newCode(db[key]);await save();
    }else if(url==='/api/recover'){
      const u=Object.hasOwn(db,key)&&db[key];
      if(!u||!u.rec||u.rec!==hash(String(d.code||'').trim().toUpperCase(),u.salt))return out(401,{error:'Nome ou código de recuperação incorreto.'});
      u.hash=hash(p,u.salt);recovery=newCode(u);await save();
    }else{
      if(!Object.hasOwn(db,key)||db[key].hash!==hash(p,db[key].salt))return out(401,{error:'Nome ou senha incorretos.'});
      if(db[key].banned)return out(403,{error:'Conta banida.'});
      if(!db[key].rec){recovery=newCode(db[key]);await save()} // contas antigas ganham um código
    }
    return out(200,{token:sign(key),name:key,recovery});
  }
  // só estes arquivos são públicos (server.js e os dados nunca são enviados)
  const name=url==='/'?'index.html':url.slice(1);
  if(!['index.html','net.js','manifest.json','service-worker.js','icon-192.png','icon-512.png','maskable-192.png','maskable-512.png'].includes(name))return out(404,{});
  const file=path.join(__dirname,name);
  fs.readFile(file,(err,data)=>{if(err)return out(404,{});res.writeHead(200,{'content-type':TYPES[file.split('.').pop()]||'text/plain','cache-control':'no-cache'});res.end(data)});
});
// ---- WebSocket ----
const rooms=new Map(), clients=new Map();
function send(c,o){if(c.sock.destroyed)return;const b=Buffer.from(JSON.stringify(o)),n=b.length;let h;
  if(n<126)h=Buffer.from([129,n]);else if(n<65536)h=Buffer.from([129,126,n>>8,n&255]);else{h=Buffer.alloc(10);h[0]=129;h[1]=127;h.writeBigUInt64BE(BigInt(n),2)}
  c.sock.write(Buffer.concat([h,b]))}
const cast=(r,o,except)=>rooms.get(r)?.members.forEach(c=>c!==except&&send(c,o));
function leave(c,r){const room=rooms.get(r);if(!room||!room.members.delete(c))return;c.rooms.delete(r);cast(r,{t:'gone',r,peer:c.id});if(!room.members.size)rooms.delete(r)}
function settle(m){
  const [a,b]=m.score.split(':').map(Number);
  for(const [n,team] of m.roster){const u=user(n),rep=m.reports.get(n)||{k:0,d:0},won=(a>b?0:1)===team;
    const perf=Math.max(-5,Math.min(10,rep.k-rep.d)),tier=Math.min(5,Math.max(0,u.pts-1000)/300|0),before=u.pts;
    // fácil no Bronze, mais difícil a cada patente: Bronze, Prata, Ouro, Platina, Diamante, Lendário
    const delta=won?[40,32,25,20,15,12][tier]+perf:Math.min(-5,-[10,15,20,22,25,25][tier]+perf);
    u.pts=Math.max(0,u.pts+delta);won?u.w++:u.l++;u.games++;if(won)invOf(u).boxes++;
    let g=won?70:40;const k=rep.k|0;if(k>0&&[...m.reports.values()].every(x=>x.k<=k))g+=30;g+=Math.floor(Math.min(k,50)/5)*10;
    if(won&&u.day!==today()){u.day=today();g+=50}
    coin(u,g,won?'vitória':'participação');
    const c=clients.get(n);if(c)send(c,{t:'rank',pts:u.pts,delta:u.pts-before,won})}
  save();
}
// ranqueada contra bots: um resultado por partida iniciada
function settleBot(c,m){
  const B=c.bot,a=m.a|0,b=m.b|0;
  if(!B||a===b||a<0||b<0||Date.now()-B.at<Number(E.MIN_MATCH_MS??30000))return;
  c.bot=null;
  const tm=m.tm===1?1:0;
  settle({score:a+':'+b,roster:new Map([[c.name,tm]]),reports:new Map([[c.name,{k:Math.max(0,m.k|0),d:Math.max(0,m.d|0)}]])});
}
// ID numérico de 9 dígitos, único; contas antigas ganham o seu sem perder nada
function ensureUid(n){
  if(!db[n].uid){let id;do id=String(crypto.randomInt(1e8,1e9));while(Object.values(db).some(u=>u.uid===id));db[n].uid=id;save()}
  return db[n].uid}
function handle(c,m){
  if(m.t==='auth'){const n=who(m.token);if(!n)return send(c,{t:'denied'});
    const old=clients.get(n);if(old&&old!==c)old.sock.destroy();c.name=n;clients.set(n,c);return send(c,{t:'hello',uid:ensureUid(n),id:c.id,name:n,pts:user(n).pts,ice:ICE})}
  if(!c.name)return;
  if(m.t==='botstart'){c.bot={at:Date.now()};return}
  if(m.t==='botresult')return settleBot(c,m);
  const r=String(m.r||'').slice(0,60);
  if(m.t==='join'){if(c.rooms.size>7)return;let room=rooms.get(r);if(!room)rooms.set(r,room={members:new Set()});
    room.members.add(c);c.rooms.set(r,null);return send(c,{t:'joined',r,list:[...room.members].filter(x=>x!==c).map(x=>({peer:x.id,presence:x.rooms.get(r)}))})}
  if(m.t==='rtc'){const to=[...c.rooms.keys()].flatMap(k=>[...rooms.get(k).members]).find(x=>x.id===m.to);return to&&send(to,{t:'rtc',from:c.id,d:m.d})}
  if(!c.rooms.has(r))return;const room=rooms.get(r);
  if(m.t==='leave')leave(c,r);
  if(m.t==='pres'){c.rooms.set(r,m.d);cast(r,{t:'p',r,peer:c.id,d:m.d},c)}
  if(m.t==='emit')cast(r,{t:'msg',r,topic:String(m.topic),data:m.d,peer:c.id});
  if(m.t==='start'&&!room.match&&(m.n===2||m.n===4)&&room.members.size===m.n*2){
    const roster=new Map([...room.members].map(x=>[x.name,x.rooms.get(r)?.tm===1?1:0]));
    if(roster.size===m.n*2&&[...roster.values()].filter(Boolean).length===m.n)room.match={n:m.n,roster,at:Date.now(),reports:new Map()}}
  const M=room.match;
  if(m.t==='result'&&M&&!M.done&&M.roster.has(c.name)&&Date.now()-M.at>=Number(E.MIN_MATCH_MS??45000)){
    const a=m.a|0,b=m.b|0;if(a===b)return;
    M.reports.set(c.name,{score:a+':'+b,k:Math.max(0,m.k|0),d:Math.max(0,m.d|0)});
    const same=[...M.reports.values()].filter(x=>x.score===a+':'+b).length;
    if(same>M.n){M.done=true;M.score=a+':'+b;setTimeout(()=>settle(M),1500)}}
}
server.on('upgrade',(q,sock)=>{
  const key=q.headers['sec-websocket-key'];if(q.url!=='/ws'||!key)return sock.destroy();
  sock.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: '+crypto.createHash('sha1').update(key+'258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64')+'\r\n\r\n');
  const c={sock,id:crypto.randomBytes(5).toString('hex'),rooms:new Map(),seen:Date.now()};let buf=Buffer.alloc(0);
  const timer=setInterval(()=>{if(Date.now()-c.seen>30000)sock.destroy()},5000);
  sock.on('data',d=>{c.seen=Date.now();buf=Buffer.concat([buf,d]);
    while(buf.length>=6){let n=buf[1]&127,o=2;if(n===126){n=buf.readUInt16BE(2);o=4}else if(n===127)return sock.destroy();
      if(!(buf[1]&128)||!(buf[0]&128))return sock.destroy();if(buf.length<o+4+n)break;
      const mask=buf.subarray(o,o+4),p=Buffer.from(buf.subarray(o+4,o+4+n)),op=buf[0]&15;p.forEach((v,i)=>p[i]=v^mask[i&3]);buf=buf.subarray(o+4+n);
      if(op===8)return sock.destroy();if(op===1)try{handle(c,JSON.parse(p))}catch(e){console.error(e.message)}}});
  sock.on('error',()=>{});
  sock.on('close',()=>{clearInterval(timer);[...c.rooms.keys()].forEach(r=>leave(c,r));if(clients.get(c.name)===c)clients.delete(c.name)});
});
(async()=>{if(useRedis){const raw=await redis(['GET','arena_db']);db=JSON.parse(raw||'{}');
    // cópia de segurança do dia, guardada por 30 dias
    if(raw)await redis(['SET','arena_db_backup_'+today(),raw,'NX','EX',2592000])}else try{db=JSON.parse(fs.readFileSync('db.json'))}catch{}
  Object.keys(db).forEach(ensureUid);server.listen(E.PORT||3000,()=>console.log('Arena Strike no ar'))})();
