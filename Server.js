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
const who=t=>{const [n,exp,h]=String(t).split('.'),good=Buffer.from(mac(n+'.'+exp));return h&&Buffer.byteLength(h)===good.length&&crypto.timingSafeEqual(Buffer.from(h),good)&&Number(exp)>Date.now()&&Object.hasOwn(db,n)&&!isBanned(db[n])?n:null};
const isBanned=u=>!!u.banned&&(!u.banUntil||u.banUntil>Date.now());
const PERMS=['ban','kick','gold','give','announce','rooms','bonus','config','mute','tp','role'];
const RANK={owner:6,dono:5,sub:4,admin:3,mod:2,vip:0,inf:0},BADGE={owner:'👑',dono:'🎖️',sub:'💎',admin:'🛡️',mod:'🔨',vip:'⭐',inf:'🎮'};
const DEF={dono:PERMS,sub:PERMS,admin:['ban','kick','mute','tp','rooms'],mod:['ban','kick','mute'],vip:[],inf:[]};
const rolePerms=r=>r==='owner'||r==='dono'?PERMS:bossRec()?.roles?.[r]||DEF[r]||[];
const muted=n=>(db[n]?.mutedUntil||0)>Date.now();
const POW=['inv','speed','jump','god','regen','vision','ammo','reload','esp','aim','fly','spec','tp'];
const cfg=()=>bossRec()?.cfg||{shop:{},guns:{},maps:{},modes:{}};
const bossRec=()=>Object.values(db).find(x=>E.OWNER_UID&&x.uid===E.OWNER_UID);
function kick(n,why){const c=clients.get(n);if(!c)return;send(c,{t:'kick',why});clients.delete(n);setTimeout(()=>c.sock.destroy(),300)}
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
const fixLoad=v=>String(v||'').replace(/[^a-z0-9,]/g,'').slice(0,40).split(',').map(k=>({ak:'ak47',ma:'m4a1',mp:'mp5'})[k]||k).join(',');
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
const roleOf=n=>E.OWNER_UID&&db[n].uid===E.OWNER_UID?'owner':Object.hasOwn(DEF,db[n].role)?db[n].role:'';
async function shopApi(q,url,me,out){
  const u=db[me];ensureUid(me);let d={};
  if(q.method==='POST'){let body='';for await(const c of q){body+=c;if(body.length>600)return q.destroy()}try{d=JSON.parse(body)||{}}catch{return out(400,{error:'Dados inválidos.'})}}
  const role=roleOf(me), mine=()=>({gold:u.gold||0,own:u.items||[],hist:u.hist||[],uid:u.uid,role,powers:role==='owner'?POW:[],offers:offers(),ends:(Math.floor((Date.now()-3*36e5)/864e5)+1)*864e5+3*36e5});
  if(url==='/api/shop')return out(200,mine());
  if(url==='/api/buy'){
    const k=String(d.item),sale=!!d.bm&&offers().includes(k);
    if(!Object.hasOwn(PRICE,k)||(EXCL.includes(k)&&!sale))return out(400,{error:'Item indisponível.'});
    const s=cfg().shop[k]||{};if(s.off)return out(400,{error:'Item indisponível.'});
    const base=Math.round((s.p??PRICE[k])*(1-(s.promo||0)/100)),cost=sale?Math.round(base*.7):base;
    if((u.items||[]).includes(k)||(/^(ch|sk):/.test(k)&&invOf(u)[k.slice(0,2)].includes(+k.slice(3))))return out(409,{error:'Você já tem esse item.'});
    if((u.gold||0)<cost)return out(400,{error:'Ouro insuficiente.'});
    coin(u,-cost,k);(u.items||=[]).push(k);await save();return out(200,mine())}
  if(!role)return out(403,{error:'Sem permissão.'});
  const own=role==='owner',mine2=rolePerms(role),can=p=>mine2.includes(p);
  if(!mine2.length)return out(403,{error:'Sem permissão.'});
  const n=Object.keys(db).find(x=>db[x].uid===String(d.id||''));
  const boss=bossRec()||u;
  if(d.do){
    const a=String(d.do),deny=()=>out(403,{error:'Sem permissão.'});
    if(a==='perms'||a==='rank'?!own:!can({unban:'ban',unmute:'mute',reward:'bonus',giveall:'give',take:'give',restore:'rank',heal:'tp',bring:'tp',goto:'tp'}[a]||a)||(['giveall','take','restore'].includes(a)&&!own))return deny();
    if(['heal','bring','goto'].includes(a)){   // só o dono, e nunca em ranqueada
      if(!own)return deny();const me_=clients.get(me),x=n&&clients.get(n),ranked=c=>[...c.rooms.keys()].some(k=>rooms.get(k)?.match&&!rooms.get(k).match.done);
      if(!x)return out(404,{error:'Jogador offline.'});if(ranked(x)||(me_&&ranked(me_)))return out(409,{error:'Não funciona na ranqueada.'});
      if(a==='heal')send(x,{t:'heal'});else{const room=me_&&[...me_.rooms.keys()].find(k=>x.rooms.has(k));
        const from=a==='bring'?me_:x,to=a==='bring'?x:me_,p=room&&from.rooms.get(room);if(!p||!Number.isFinite(+p.x))return out(409,{error:'Os dois precisam estar na mesma partida.'});send(to,{t:'tp',x:+p.x,z:+p.z})}
      boss.log=[new Date().toISOString().slice(0,16)+' '+me+': '+a+' '+n,...(boss.log||[])].slice(0,200);await save();return out(200,{ok:true})}
    if(a==='announce')clients.forEach(c=>send(c,{t:'ann',text:String(d.v).slice(0,120)}));
    else if(a==='bonus'){const x=Number(d.v),h=Number(d.h);if(!(x>=1&&x<=3&&h>0&&h<=168))return out(400,{error:'Bônus de 1 a 3, até 168 horas.'});boss.bonus={x,until:Date.now()+h*36e5}}
    else if(a==='perms'){if(!Object.hasOwn(DEF,d.v)||d.v==='dono')return out(400,{error:'Cargo inválido.'});(boss.roles||={})[d.v]=PERMS.filter(p=>(Array.isArray(d.perms)?d.perms:[]).includes(p))}
    else if(a==='reward'){const v=Math.trunc(Number(d.v));if(!(v>0&&v<=10000))return out(400,{error:'Use de 1 a 10000.'});Object.keys(db).forEach(x=>coin(db[x],v,'evento'))}
    else if(a==='config'){const k=String(d.v),s=d.set||{},C=boss.cfg||={shop:{},guns:{},maps:{},modes:{}};
      const LIM={shop:{p:[0,1e6],promo:[0,90],off:[0,1]},guns:{damage:[1,200],rate:[40,3000],spread:[0,.2],up:[0,.1],off:[0,1]},maps:{off:[0,1]},modes:{off:[0,1]}};
      const ok={shop:Object.hasOwn(PRICE,k),guns:/^[a-z0-9]{2,12}$/.test(k),maps:/^[0-5]$/.test(k),modes:['1','2','4','train'].includes(k)};
      if(!Object.hasOwn(LIM,d.kind)||!ok[d.kind])return out(400,{error:'Configuração inválida.'});
      const r={};for(const [f,[min,max]] of Object.entries(LIM[d.kind])){if(s[f]===''||s[f]==null)continue;const x=Number(s[f]);if(!(x>=min&&x<=max))return out(400,{error:f+': use de '+min+' a '+max+'.'});r[f]=x}
      C[d.kind][k]=r}
    else if(a==='rooms'){const r=rooms.get(String(d.v));if(!r)return out(404,{error:'Sala não existe.'});
      if(!own&&[...r.members].some(c=>roleOf(c.name)))return deny();
      if(r.match)r.match.done=true;[...r.members].forEach(c=>{send(c,{t:'closed'});leave(c,String(d.v))})}
    else{
      if(!['ban','unban','kick','gold','give','giveall','take','restore','role','mute','unmute','rank'].includes(a))return out(400,{error:'Ação inválida.'});
      if(!n)return out(404,{error:'Jogador não encontrado.'});
      const t=db[n],tr=roleOf(n);delete boss._note;
      if((tr==='owner'&&!(own&&['gold','give','giveall','take','restore','rank'].includes(a)))||(n!==me&&(RANK[tr]||0)>=RANK[role])||(n===me&&!own))return deny();
      if(a==='gold'){const v=Math.trunc(Number(d.v));if(!v||Math.abs(v)>1e6)return out(400,{error:'Valor inválido.'});coin(t,v,'admin')}
      else if(a==='giveall'){t.items=Object.keys(PRICE);coin(t,1000000,'dar tudo')}
      else if(a==='take'){if(!Object.hasOwn(PRICE,d.v))return out(400,{error:'Item inválido.'});t.items=(t.items||[]).filter(k=>k!==d.v);const[y,i]=d.v.split(':');if(t.inv?.[y]&&+i)t.inv[y]=t.inv[y].filter(x=>x!==+i)}
      else if(a==='restore'){if(t.prevPts===undefined)return out(400,{error:'Sem patente anterior.'});[t.pts,t.prevPts]=[t.prevPts,t.pts];const c=clients.get(n);if(c)send(c,{t:'rank',pts:t.pts})}
      else if(a==='give'){if(!Object.hasOwn(PRICE,d.v))return out(400,{error:'Item inválido.'});t.items=[...new Set([...(t.items||[]),d.v])]}
      else if(a==='role'){const nr=Object.hasOwn(DEF,d.v)?d.v:'';if(!own&&(nr==='dono'||tr==='dono'))return deny();if(!own&&(RANK[nr]>=RANK[role]||rolePerms(nr).some(p=>!can(p))))return deny();t.role=nr}
      else if(a==='mute'){const h=Math.max(.1,Math.min(720,Number(d.h)||1));t.mutedUntil=Date.now()+h*36e5;const c=clients.get(n);c?.rooms.forEach((_,r)=>cast(r,{t:'mute',peer:c.id},c))}
      else if(a==='unmute')t.mutedUntil=0
      else if(a==='rank'){const v=Number(d.v);if(d.v===''||!Number.isInteger(v)||v<0||v>100000)return out(400,{error:'Pontos de 0 a 100000.'});t.prevPts=t.pts??1000;boss._note=(t.pts??1000)+' → '+v+' pts';t.pts=v;t.season=season();const c=clients.get(n);if(c)send(c,{t:'rank',pts:v})}
      else if(a==='ban'){const h=Math.max(0,Math.min(87600,Number(d.h)||0));t.banned=true;t.banUntil=h?Date.now()+h*36e5:0;t.banReason=String(d.v||'').slice(0,100);kick(n,'Você foi banido. '+t.banReason)}
      else if(a==='unban'){t.banned=false;t.banUntil=0;t.banReason=''}
      else kick(n,'Você foi expulso. '+String(d.v||'').slice(0,100))}
    boss.log=[new Date().toISOString().slice(0,16)+' '+me+': '+a+' '+(n||'')+' '+(boss._note||String(d.v??'').slice(0,60)),...(boss.log||[])].slice(0,200);delete boss._note;await save()}
  const all=Object.keys(db);
  return out(200,{role,perms:mine2,roles:Object.fromEntries(Object.keys(DEF).map(r=>[r,rolePerms(r)])),all:PERMS,items:Object.keys(PRICE),log:boss.log||[],
    stats:{Contas:all.length,Online:clients.size,Banidos:all.filter(x=>isBanned(db[x])).length,Salas:rooms.size,Partidas:[...rooms.values()].filter(r=>r.match&&!r.match.done).length,'Ouro total':all.reduce((s,x)=>s+(db[x].gold||0),0)},
    cfg:cfg(),bonus:boss.bonus?.until>Date.now()?boss.bonus:null,
    rooms:[...rooms].map(([r,v])=>({r,who:[...v.members].map(c=>c.name),match:!!v.match&&!v.match.done})),
    players:all.map(x=>({id:db[x].uid,name:x,online:clients.has(x),banned:isBanned(db[x]),role:roleOf(x)})),
    player:n&&{id:db[n].uid,name:n,role:roleOf(n),banned:isBanned(db[n]),muted:muted(n),why:db[n].banReason,gold:db[n].gold||0,pts:db[n].pts,w:db[n].w,l:db[n].l,items:db[n].items||[],hist:db[n].hist||[],stats:db[n].stats||{},}})}
const server=http.createServer(async(q,res)=>{
  const url=q.url.split('?')[0], out=(c,o)=>{res.writeHead(c,{'content-type':'application/json'});res.end(JSON.stringify(o))};
  if(['/api/shop','/api/buy','/api/admin'].includes(url)){const me=who(String(q.headers.authorization).replace('Bearer ',''));return me?shopApi(q,url,me,out).catch(e=>{console.error(e);out(500,{error:'Erro no servidor.'})}):out(401,{error:'Entre na sua conta.'})}
  if(url==='/api/equip'){const me=who(String(q.headers.authorization).replace('Bearer ',''));if(!me)return out(401,{error:'Entre na sua conta.'});const u=db[me];
    if(q.method!=='POST')return out(200,{eq:u.eq?{...u.eq,load:fixLoad(u.eq.load)}:null});
    let body='';q.on('data',c=>{body+=c;if(body.length>500)q.destroy()});return q.on('end',async()=>{try{const d=JSON.parse(body),inv=invOf(u);
      u.eq={ch:inv.ch.includes(+d.ch)?+d.ch:0,sk:inv.sk.includes(+d.sk)?+d.sk:0,load:fixLoad(d.load)};await save();out(200,{eq:u.eq})}catch{out(400,{error:'Dados inválidos.'})}})}
  if(url==='/api/config')return out(200,cfg());
  if(url==='/api/top'){const me=who(String(q.headers.authorization).replace('Bearer ',''));if(!me)return out(401,{error:'Entre na sua conta.'});
    const all=Object.keys(db).map(n=>({n,id:db[n].uid,pts:user(n).pts,w:db[n].w,l:db[n].l})).sort((a,b)=>b.pts-a.pts).map((u,i)=>{const elite=i<100&&u.pts>=2500;return {...u,n:(BADGE[roleOf(u.n)]||'')+(elite?'★ ':'')+u.n,elite,pos:i+1,me:u.n===me}});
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
      if(isBanned(db[key]))return out(403,{error:'Conta banida. Motivo: '+(db[key].banReason||'não informado')+(db[key].banUntil?' · até '+new Date(db[key].banUntil-3*36e5).toISOString().slice(0,16).replace('T',' '):' · permanente')});
      if(!db[key].rec){recovery=newCode(db[key]);await save()} // contas antigas ganham um código
    }
    return out(200,{token:sign(key),name:key,recovery});
  }
  // só estes arquivos são públicos (server.js e os dados nunca são enviados)
  const name=url==='/'?'index.html':url.slice(1);
  if(!['index.html','net.js','manifest.json','service-worker.js','icon-192.png','icon-512.png','maskable-192.png','maskable-512.png'].includes(name))return out(404,{});
  const file=path.join(__dirname,name);
  fs.readFile(file,(err,data)=>{if(err)return out(404,{});if(name==='manifest.json')try{data=JSON.stringify({...JSON.parse(data),display:'fullscreen',orientation:'landscape'})}catch{}if(name==='index.html')data=patchGame(data.toString('utf8'));if(name==='net.js')data=patchNet(data.toString('utf8'));res.writeHead(200,{'content-type':TYPES[file.split('.').pop()]||'text/plain','cache-control':'no-cache'});res.end(data)});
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
    u.pts=Math.max(0,u.pts+delta);won?u.w++:u.l++;u.games++;if(won&&crypto.randomInt(100)<Number(E.BOX_CHANCE??10))invOf(u).boxes++;
    let g=won?70:40;const k=rep.k|0;if(k>0&&[...m.reports.values()].every(x=>x.k<=k))g+=30;g+=Math.floor(Math.min(k,50)/5)*10;
    if(won&&u.day!==today()){u.day=today();g+=50}
    const B=bossRec()?.bonus;if(B&&B.until>Date.now())g=Math.round(g*B.x);
    if(roleOf(n)==='vip')g=Math.round(g*1.2);
    coin(u,g,won?'vitória':'participação');
    const c=clients.get(n);if(c)send(c,{t:'rank',pts:u.pts,delta:u.pts-before,won})}
  save();
}
// ranqueada contra bots: um resultado por partida iniciada
function settleBot(c,m){
  const B=c.bot,a=m.a|0,b=m.b|0;
  if(!B||a===b||a<0||b<0||Date.now()-B.at<Number(E.MIN_MATCH_MS??8000))return;
  c.bot=null;
  const tm=m.tm===1?1:0;
  settle({score:a+':'+b,roster:new Map([[c.name,tm]]),reports:new Map([[c.name,{k:Math.max(0,m.k|0),d:Math.max(0,m.d|0)}]])});
}
// ID numérico de 9 dígitos, único; contas antigas ganham o seu sem perder nada
function ensureUid(n){
  if(!db[n].uid){let id;do id=String(crypto.randomInt(1e8,1e9));while(Object.values(db).some(u=>u.uid===id));db[n].uid=id;save()}
  return db[n].uid}
// mapas: o mesmo para toda a sala; respeita os desativados no painel
const okMap=w=>{const on=[0,1,2,3,4,5].filter(i=>!cfg().maps?.[i]?.off);return on.includes(w)?w:on[crypto.randomInt(on.length||1)]??0};
// Cada item: [trecho do index.html, novo trecho]. O arquivo no disco não muda.
const RANKING=`function openRank() {
  const el = document.createElement('div'); el.style.cssText = 'position:fixed;inset:0;z-index:60;overflow:auto;touch-action:pan-y;background:linear-gradient(#08102a,#03050c);color:#fff;font:14px system-ui;padding:12px';
  const add = (tag, txt, css, to=el) => { const e = document.createElement(tag); e.textContent = txt; e.style.cssText = css || ''; to.appendChild(e); return e; };
  add('button','← Voltar','padding:12px 18px;background:#111a2b;color:#fff;border:1px solid #148cff').onclick = () => el.remove();
  add('h2','RANKING','text-align:center;font-style:italic');
  const mine = add('div','','max-width:640px;margin:auto;padding:12px;border:2px solid #148cff;border-radius:10px;display:flex;gap:12px;align-items:center'), list = add('div','Carregando...','max-width:640px;margin:10px auto');
  document.body.appendChild(el);
  const badge = p => rankName(p);
  fetch('/api/top',{headers:{Authorization:'Bearer '+localStorage.getItem('arena_token')}}).then(r => { if (!r.ok) throw 0; return r.json(); }).then(all => {
    const me = all.find(u => u.me), p = me ? me.pts : rank.pts, sum = rank.hist.reduce((a,h) => a + (+h.d||0), 0);
    mine.innerHTML = emblem(me?.elite ? 6 : tierOf(p), 76);
    add('div','Meu desempenho\\n' + (me?.elite ? 'Lenda Suprema' : badge(p)) + ' · ' + p + ' pontos\\nPosição global: ' + (me ? '#' + me.pos : '-') + '\\nTemporada ' + (rank.season || '-') + ': ' + (sum >= 0 ? '+' : '') + sum + ' nas últimas ' + rank.hist.length + ' partidas','white-space:pre-line;line-height:1.6;font-weight:700',mine);
    list.textContent = ''; add('h3','Top Global','',list);
    all.filter(u => u.pos <= 100).forEach(u => {
      const c = ['#ffd21f','#cbd5e0','#c07a42'][u.pos-1];
      const row = add('div','','display:flex;gap:10px;align-items:center;margin:4px 0;padding:' + (c ? '12px' : '7px') + ';border-radius:8px;background:' + (u.me ? '#12408a' : '#0f172a') + ';border-left:5px solid ' + (c || '#223'), list);
      add('b','#' + u.pos,'width:40px;color:' + (c || '#8aa'),row);
      add('b',u.n.replace(/[^A-Za-z0-9_]/g,'').slice(0,1).toUpperCase(),'width:36px;line-height:36px;text-align:center;border-radius:50%;background:hsl(' + (Number(u.id)%360) + ' 55% 38%)',row);
      add('div',u.n + '\\nID ' + u.id,'flex:1;white-space:pre-line;font-weight:700',row);
      add('div',(u.elite ? 'Lenda Suprema' : badge(u.pts)) + '\\n' + u.pts + ' pts','text-align:right;white-space:pre-line',row);
    });
  }).catch(() => list.textContent = 'Não consegui carregar o ranking.');
}`;
// a conexão volta sozinha e entra de novo nas salas
function patchNet(js){
  js=js.replace("if(m.t==='hello'){",()=>"if(m.t==='heal'){window.ownerHeal&&window.ownerHeal();return}if(m.t==='hello'){");
  return js.replace(/ws\.onclose=[^\n]*/,()=>"ws.onclose=()=>{box.style.display='flex';msg.textContent='Reconectando...';setTimeout(()=>connect(token),2000)};")
    .replace("if(m.t==='hello'){",()=>"window.flyOff=()=>send({t:'power',k:'fly',on:false});"+"if(m.t==='hello'){rooms.forEach((R,k)=>{R.others.clear();send({t:'join',r:k});if(R.mine)send({t:'pres',r:k,d:R.mine})});")}
// ---- código extra do jogo: tela cheia, voo e equipamento salvo na conta ----
function clientMods(){
  const root=document.documentElement;
  // tela cheia: o Chrome só deixa entrar depois de um toque, então o primeiro toque ao voltar já restaura
  const full=e=>{if(document.fullscreenElement||e.target.closest?.('#fullBtn,input,select')||!matchMedia('(pointer:coarse)').matches)return;
    root.requestFullscreen?.({navigationUI:'hide'}).then(()=>screen.orientation?.lock?.('landscape')).catch(()=>{})};
  addEventListener('touchend',full,true);
  // voo (o servidor só liga o poder 'fly' para o dono)
  let h=0,up=0,fast=1;const SPEEDS=[5,8,12];
  const bar=document.createElement('div');bar.style.cssText='position:fixed;left:50%;top:56px;transform:translateX(-50%);z-index:40;display:none;gap:8px;touch-action:none';
  const btn=t=>{const b=document.createElement('button');b.textContent=t;b.style.cssText='width:64px;height:48px;border:2px solid #ffd21f;border-radius:10px;background:#0b1026cc;color:#fff;font-weight:900;touch-action:none;user-select:none';bar.appendChild(b);return b};
  [['▲',1],['▼',-1]].forEach(([t,v])=>{const b=btn(t);b.onpointerdown=e=>{e.stopPropagation();b.setPointerCapture(e.pointerId);up=v};b.onpointerup=b.onpointercancel=()=>up=0});
  const sp=btn('VEL 2');sp.onpointerdown=e=>{e.stopPropagation();fast=(fast+1)%3;sp.textContent='VEL '+(fast+1)};
  document.body.appendChild(bar);
  const walk=step;
  step=function(dt,now){
    walk(dt,now);
    const on=typeof PW!=='undefined'&&!!PW.fly&&inGame&&!matched?.over&&me.alive;
    bar.style.display=on?'flex':'none';
    if(!me.alive){h=up=0;return}
    if(on){if(!h)h=Math.max(jumpY,.3);h=clamp(h+up*5*dt,Math.max(.05,floorAt(rig.position.x,rig.position.z,h)),8);
      const f=V(-Math.sin(yaw),0,-Math.cos(yaw)),r=V(Math.cos(yaw),0,-Math.sin(yaw)),d=V().addScaledVector(f,-move.y).addScaledVector(r,move.x);
      if(d.lengthSq()>1)d.normalize();
      // passos curtos para não atravessar parede
      const extra=Math.max(0,SPEEDS[fast]-4.6)*dt;for(let i=0;i<3;i++){rig.position.addScaledVector(d,extra/3);collide(rig.position,.36,h)}}
    else if(h){up=0;const f=floorAt(rig.position.x,rig.position.z,h);h=Math.max(f,h-3*dt);if(h<=f){h=0;jumpY=f;rig.position.y=eye+f;return}}
    else return;
    jumpV=0;jumpY=h;rig.position.y=eye+h;
  };
  // ao terminar ou sair da partida (e ao começar outra) o voo é desligado
  const off=()=>{const was=h||(typeof PW!=='undefined'&&PW.fly);h=up=0;fast=1;sp.textContent='VEL 2';bar.style.display='none';
    if(!was)return;if(typeof PW!=='undefined')delete PW.fly;window.flyOff?.();jumpY=jumpV=0;rig.position.y=eye};
  let was=false;setInterval(()=>{if(!inGame||!was)off();was=inGame},150);
  if(typeof endMatch==='function'){const end=endMatch;endMatch=function(...a){off();return end(...a)}}
  // equipamento salvo na conta: grava na hora da troca e tenta de novo se a internet falhar
  const tk=()=>localStorage.getItem('arena_token')||'';
  const api=body=>fetch('/api/equip',{method:body?'POST':'GET',keepalive:true,headers:{Authorization:'Bearer '+tk()},body}).then(r=>{if(!r.ok)throw 0;return r.json()});
  const now=()=>JSON.stringify({ch:+cfg.ch||0,sk:+cfg.sk||0,load:cfg.load||''});
  let user='',last='',busy=false;
  // marca no aparelho o que o servidor ainda não confirmou
  const mark=(u,v)=>{try{localStorage.setItem('arena_eqp',JSON.stringify({u,v}))}catch{}};
  const pend=()=>{try{return JSON.parse(localStorage.getItem('arena_eqp'))}catch{return null}};
  const send=async(u,v)=>{mark(u,v);await api(v);last=v;if(now()===v)localStorage.removeItem('arena_eqp')};
  const show=eq=>{cfg.ch=eq.ch;cfg.sk=eq.sk;if(eq.load)cfg.load=eq.load;keep();
    const gk=loadout()[0];picks.gun=showGun=gk;
    document.querySelectorAll('.seg[data-k=gun] button').forEach(b=>b.classList.toggle('sel',b.dataset.v===gk));gunStats(gk);refresh();
    window.drawLoadout?.()};
  const sync=async()=>{
    const u=tk().split('.')[0];if(!u||busy)return;busy=true;
    try{
      if(u!==user){
        const before=now();
        if(pend()?.u===u){await send(u,before);show(JSON.parse(before))}
        else{const {eq}=await api();
          if(eq&&now()===before){show(eq);last=now()}else await send(u,now())}
        user=u;
      }else if(now()!==last)await send(u,now());
    }catch{}finally{busy=false}
  };
  sync();setInterval(sync,500);
  document.addEventListener('click',()=>setTimeout(sync,0));
  addEventListener('pagehide',()=>{const u=tk().split('.')[0];if(u&&u===user&&now()!==last){const v=now();mark(u,v);api(v).catch(()=>{})}});
}
const PATCH=[
  // lobby: sai o JOGAR da esquerda; o amarelo abre todos os modos
  [`['▶ JOGAR',()=>showModes('main')],`,``],
  [`card.querySelector('#go').onclick=()=>$('rankBtn').click();`,`card.querySelector('#go').onclick=()=>showModes('main');`],
  // aimbot: poder do dono, desligado na ranqueada
  [`['esp','◎ ESP']];`,`['esp','◎ ESP'],['aim','🎯 Aimbot'],['fly','🕊 Voar']];`],
  [`const origin = camera.getWorldPosition(V()), dir = camera.getWorldDirection(V());`,
   `const origin = camera.getWorldPosition(V()), dir = camera.getWorldDirection(V()), bot = PW.aim;
  if (bot) { let near = 45; [...actors, ...[...peers].filter(([id]) => !PWP.get(id)?.inv).map(x => x[1])].forEach(o => {
    if (!o.alive || o.team === me.team || !canSee(rig.position, o.pos)) return;
    const to = V(o.pos.x, o.cr ? 1.05 : 1.55, o.pos.z).sub(origin), d = to.length(); if (d < near) { near = d; dir.copy(to).normalize(); } }); }`],
  [`const sp = w.spread * (aiming ? .3 : 1) * (moving ? 1.4 : 1);`,`const sp = bot ? 0 : w.spread * (aiming ? .3 : 1) * (moving ? 1.4 : 1);`],
  // painel: botão Dar TUDO
  [`btn('Liberar item',()=>call('give',{v:s.value}),main)}`,`btn('Liberar item',()=>call('give',{v:s.value}),main);if(own)btn('🎁 Dar TUDO',()=>call('giveall'),main);if(own)btn('Remover item',()=>{if(confirm('Remover este item?'))call('take',{v:s.value})},main)}`],
  [`btn('Salvar patente',()=>call('rank',{v:v.value}),main)}`,`btn('Salvar patente',()=>{if(confirm('Mudar a patente?'))call('rank',{v:v.value})},main);btn('Restaurar anterior',()=>{if(confirm('Voltar à patente anterior?'))call('restore')},main)}`],
  // ranking só para consulta; a fila ranqueada fica no menu Jogar
  [`['📊 RANKING',()=>$('rankBtn').click()]`,`['📊 RANKING',()=>openRank()]`],
  [`['🏆','Mata-mata ranqueado','Vale pontos de patente. Jogar',()=>{close();$('rankBtn').click()}]`,`['🏆','Ranqueada 4v4','Vale pontos de patente',()=>{close();$('mmCancel').textContent='CANCELAR BUSCA';mmStart(4)}],['🥈','Ranqueada 2v2','Vale pontos de patente',()=>{close();$('mmCancel').textContent='CANCELAR BUSCA';mmStart(2)}]`],
  [`// ---------- visual novo do lobby ----------`,RANKING+`\n// ---------- visual novo do lobby ----------`],
  // sala privada: só o código, sem senha
  [`p.placeholder = 'Senha (mínimo 4)'; p.type = 'password';`,`p.hidden = true;`],
  [`% 900000), p.value));`,`% 900000), ''));`],
  [`if (pass.length < 4) return home('A senha precisa de pelo menos 4 caracteres.');`,`pass = pass || 'sala' + c;`],
  [`if (!host && !boss()) return leave`,`for (let i=0;i<24 && !host && !boss();i++) await new Promise(r=>setTimeout(r,250));\n      if (!host && !boss()) return leave`],
  [`Sala não encontrada. Confira o código e a senha.`,`Sala não encontrada. Confira o código.`],
  [`then(() => feed('Código copiado')));`,`then(() => feed('Código copiado')));\n    el2('button','Convidar amigos',box,() => { const text = 'Entre na minha sala do Arena Strike. Código: ' + code + ' ' + location.origin; if (navigator.share) navigator.share({ text }).catch(()=>{}); else navigator.clipboard?.writeText(text); });`],
  // skins na arma inteira (as mãos ficam sem pintura)
  [`const g = new THREE.Group(), metal = kit(), matte = kit();`,`const g = new THREE.Group(), metal = kit(); let matte = kit();`],
  [`const glove = 0x2c3128, pad = 0x171a15`,`const body = matte.mesh(matteMat); body.userData.metal = true; g.add(body); matte = kit();
  const glove = 0x2c3128, pad = 0x171a15`],
  [`m.position.set(x*.0415,.01,.005); g.add(m);`,`m.position.set(x*.0415,.01,.005); m.userData.metal = true; g.add(m);`],
  [`partMats[0], 0, -.12, .15, .3);`,`partMats[0], 0, -.12, .15, .3); g.children[g.children.length-1].userData.metal = true;`],
  [`u.pump = w.pump;`,`u.pump = w.pump; if (w.pump) paintSkin(w.pump, sk);`],
  [`Servidor disponível ✔ · v13`,`Servidor disponível ✔ · v22`]
];
// ---- correções dos mapas (se um trecho já estiver corrigido no index.html, o ajuste é só ignorado) ----
PATCH.push(
  [`if (gfx === 'bonito') world.add(ground);`, `world.add(ground);`],
  [`PlaneGeometry(W*S+120, H*S+120), new THREE.MeshLambertMaterial({ color: 0x3f8a2a }));`, `PlaneGeometry(W*S+440, H*S+440), new THREE.MeshLambertMaterial({ color: THEMES[mapId] ? THEMES[mapId].ground : 0x3f8a2a }));`],
  [`o.position.set(Math.cos(a)*(W*S/2+rnd(4,9)), 0, Math.sin(a)*(H*S/2+rnd(4,9)));`, `const k = 1/Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)));
    o.position.set(Math.cos(a)*k*(W*S/2+rnd(4,9)), 0, Math.sin(a)*k*(H*S/2+rnd(4,9)));`],
  [`if (t.roof === 'arch') deco.cyl(sz/2, sz/2, sx, t.roofColor, [x, tall, z], [0,0,Math.PI/2], [.6,1,1], 16);`, `if (t.roof === 'arch') { const g = new THREE.CylinderGeometry(sz/2+.07, sz/2+.07, sx+.14, 16, 1, false, 0, Math.PI); g.rotateZ(Math.PI/2); g.scale(1,.6,1);
      const roof = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: t.roofColor, side: THREE.DoubleSide })); roof.position.set(x, tall+.01, z); roof.castShadow = true; world.add(roof); }`],
  [`sun.shadow.bias = -.0006; sun.shadow.normalBias = .03;`, `sun.shadow.bias = -.001; sun.shadow.normalBias = .09;`]
);
PATCH.push(
  // tira os botões de gráficos de dentro do inventário
  [`first.parentNode.parentNode.insertBefore(row, first.parentNode); mark();`, ``],
  // voando, a câmera fica em 1ª pessoa
  [`if (!tpsOn || aiming || !me.alive) return false;`, `if (!tpsOn || aiming || !me.alive || (typeof PW !== 'undefined' && PW.fly)) return false;`]
);
// ---- console de comandos do dono (a permissão é conferida no servidor, em /api/admin) ----
function ownerConsole(){
  const call=async d=>{const r=await fetch('/api/admin',{method:'POST',headers:{Authorization:'Bearer '+localStorage.getItem('arena_token')},body:JSON.stringify(d)}),j=await r.json();if(!r.ok)throw Error(j.error||'Erro '+r.status);return j};
  const HELP='/jogadores [nome] · /info ID · /itens\n/ban ID motivo · /unban ID · /kick ID motivo · /mute ID horas · /unmute ID\n/givegold ID qtd · /removegold ID qtd\n/giveitem ID item · /removeitem ID item · /giveall ID\n/setpoints ID n · /addpoints ID n · /removepoints ID n\n/cargo ID subdono|admin|mod|vip|inf|dono|nenhum\n/setrank ID bronze|prata|ouro|platina|diamante|lendario [1-3]\n/heal ID · /teleport ID (traz até você) · /ir ID\n/aviso texto · /recompensa ouro (todos)';
  async function run(line){
    const [c,...a]=line.trim().split(/\s+/),cmd=c.toLowerCase().replace(/^\//,''),id=a[0],rest=a.slice(1).join(' ');
    if(cmd==='ajuda')return HELP;
    if(cmd==='itens')return (await call({})).items.join(', ');
    if(cmd==='jogadores')return (await call({})).players.filter(p=>p.name.includes(a.join(' ').toLowerCase())).map(p=>p.id+' '+p.name+(p.online?' ●':'')+(p.banned?' (banido)':'')+(p.role?' ['+p.role+']':'')).join('\n')||'Ninguém encontrado.';
    if(cmd==='aviso'){await call({do:'announce',v:a.join(' ')});return 'Aviso enviado.'}
    if(cmd==='recompensa'){await call({do:'reward',v:+id});return 'Recompensa enviada a todos.'}
    if(!/^\d{9}$/.test(id||''))return 'Informe o ID de 9 números (/jogadores). Comandos: /ajuda';
    const p=(await call({id})).player;if(!p)return 'Jogador não encontrado.';
    if(cmd==='info')return p.name+' · ouro '+p.gold+' · pontos '+(p.pts??1000)+' · '+(p.w||0)+'V/'+(p.l||0)+'D'+(p.banned?' · BANIDO':'')+(p.role?' · '+p.role:'')+'\nItens: '+(p.items.join(', ')||'nenhum');
    if(cmd==='heal'){await call({do:'heal',id});return p.name+' curado.'}
    if(cmd==='teleport'||cmd==='ir'){await call({do:cmd==='ir'?'goto':'bring',id});return 'Teleporte enviado.'}
    if(cmd==='setrank'){const t=['bronze','prata','ouro','platina','diamante','lendario'].indexOf((a[1]||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,''));
      if(t<0)return 'Patentes: bronze, prata, ouro, platina, diamante, lendario. Lenda Suprema é automática (top 100 com 2500+).';
      const v=1000+t*300+(t<5?(Math.min(3,Math.max(1,+a[2]||1))-1)*100:0);if(!confirm('Mudar '+p.name+' para '+v+' pontos?'))return 'Cancelado.';
      await call({do:'rank',v,id});return p.name+' agora tem '+v+' pontos.'}
    const n=Math.abs(Math.trunc(+a[1])),num=()=>{if(a[1]===undefined||!Number.isFinite(n))throw Error('Informe o número.');return n};
    const d={ban:()=>({do:'ban',v:rest}),unban:()=>({do:'unban'}),kick:()=>({do:'kick',v:rest}),mute:()=>({do:'mute',h:+a[1]||1}),unmute:()=>({do:'unmute'}),
      givegold:()=>({do:'gold',v:num()}),removegold:()=>({do:'gold',v:-num()}),giveitem:()=>({do:'give',v:a[1]}),removeitem:()=>({do:'take',v:a[1]}),giveall:()=>({do:'giveall'}),
      setpoints:()=>({do:'rank',v:num()}),addpoints:()=>({do:'rank',v:Math.min(100000,(p.pts??1000)+num())}),removepoints:()=>({do:'rank',v:Math.max(0,(p.pts??1000)-num())}),
      cargo:()=>({do:'role',v:a[1]==='subdono'?'sub':a[1]==='nenhum'?'':a[1]})}[cmd];
    if(!d)return 'Comando desconhecido. Use /ajuda';
    if(cmd==='cargo'&&!['subdono','sub','admin','mod','vip','inf','dono','nenhum'].includes(a[1]))return 'Cargo inválido.';
    const body=d();
    if(['ban','kick','removeitem','removegold','cargo','setpoints','removepoints','giveall'].includes(cmd)&&!confirm(cmd+' em '+p.name+'?'))return 'Cancelado.';
    await call({...body,id});return 'Feito: '+cmd+' em '+p.name;
  }
  window.ownerCmd=run;if(typeof NET!=='undefined'&&!NET.onTp)NET.onTp=(x,z)=>{rig.position.x=x;rig.position.z=z};window.ownerHeal=()=>{if(me.alive)me.hp=100};
  const el=(t,css,to)=>{const e=document.createElement(t);e.style.cssText=css;to.appendChild(e);return e};
  const open=el('button','display:none;position:fixed;left:50%;bottom:4px;transform:translateX(-50%);z-index:60;padding:8px;background:#ffd21f;border:0;border-radius:8px;font-weight:900',document.body);open.textContent='>_ Console';
  const box=el('div','display:none;position:fixed;inset:0;z-index:61;background:#050a16f5;color:#fff;padding:12px;flex-direction:column;gap:8px;font:14px monospace',document.body);
  const out=el('div','flex:1;overflow:auto;white-space:pre-wrap;user-select:text',box),inp=el('input','padding:12px;font-size:16px',box),list=el('datalist','',box);
  list.id='cmds';inp.setAttribute('list','cmds');inp.placeholder='/ajuda';HELP.match(/\/\w+/g).forEach(c=>{el('option','',list).value=c+' '});
  const go=async()=>{const v=inp.value.trim();if(!v)return;inp.value='';let r;try{r=await run(v)}catch(e){r='Erro: '+e.message}out.textContent+='> '+v+'\n'+r+'\n\n';out.scrollTop=out.scrollHeight};
  inp.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Enter')go()});
  const b=(t,f)=>{const x=el('button','padding:12px;font-weight:900',box);x.textContent=t;x.onclick=f};b('Executar',go);b('Fechar',()=>box.style.display='none');
  open.onclick=()=>box.style.display='flex';
  setInterval(async()=>{let own=false;if(localStorage.getItem('arena_token'))try{own=(await call({})).role==='owner'}catch{}open.style.display=own?'block':'none';if(!own)box.style.display='none'},4000);
}
// ---- miniaturas 3D das skins e Doze sem mão na prévia ----
PATCH.push(
  [`for (let i=0;i<4;i++) { const y = -.085-i*.024; pmm.limb`, `if (!bare) for (let i=0;i<4;i++) { const y = -.085-i*.024; pmm.limb`],
  [`pmm.ball(.042,glove,[-.03,-.115,-.28]`, `if (!bare) pmm.ball(.042,glove,[-.03,-.115,-.28]`]
);
function skinThumbs(){
  const cache={};let r,sc,cam;
  function thumb(kind,i){
    const key=kind+i;if(cache[key])return cache[key];
    if(!r){r=new THREE.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});r.setSize(260,110);sc=new THREE.Scene();
      sc.add(new THREE.AmbientLight(0xffffff,.85));const d=new THREE.DirectionalLight(0xffffff,.9);d.position.set(3,4,2);sc.add(d);cam=new THREE.OrthographicCamera(-1,1,1,-1,.01,20)}
    const m=['scar','ump','deagle','doze'].includes(kind)?buildGunModel(kind,true):gunModels[kind].clone(),hands=[];
    m.traverse(o=>{if(o.material===gloveMat||o.material===sleeveMat)hands.push(o)});hands.forEach(o=>o.parent.remove(o));
    m.traverse(o=>{if(o.material===metalMat)o.userData.metal=true;if(o.userData.metal)paintSkin(o,i)});
    m.visible=true;m.position.set(0,0,0);m.rotation.set(0,0,0);sc.add(m);m.updateMatrixWorld(true);
    const b=new THREE.Box3().setFromObject(m),c=b.getCenter(new THREE.Vector3()),z=b.getSize(new THREE.Vector3()),w=Math.max(z.z,z.y*260/110)*.54;
    cam.left=-w;cam.right=w;cam.top=w*110/260;cam.bottom=-w*110/260;cam.updateProjectionMatrix();cam.position.set(c.x+3,c.y,c.z);cam.lookAt(c);
    r.render(sc,cam);sc.remove(m);return cache[key]=r.domElement.toDataURL();
  }
  setInterval(()=>{
    const list=document.getElementById('skList');if(!list||!list.offsetParent)return;
    const kind=PARTS[cfg.view]?cfg.view:'scar';
    [...list.children].forEach((b,i)=>{const pic=b.querySelector('i');if(!pic||pic.dataset.kind===kind||!SKINS[i])return;
      try{const u=thumb(kind,i);pic.style.cssText='display:block;height:58px;background:url('+u+') center/contain no-repeat';pic.dataset.kind=kind}catch(e){console.error('miniatura',e);pic.dataset.kind=kind}});
  },400);
}
// ---- partidas até 4 e escolha de arma na Coleção ----
PATCH.push(
  [`const GOALS = { 1:10, 2:15, 4:30,`, `const GOALS = { 1:4, 2:4, 4:4,`],
  [`kills:30, secs:300`, `kills:4, secs:300`],
  [`[10,15,30,40,50]`, `[4,10,15,30,40]`],
  [`shopPics['s'+it.id+picks.gun]||=gunShot(it.id)`, `shopPics['s'+it.id+(showGun||picks.gun)]||=gunShot(it.id)`],
  [`const isAura=cat==='au'||cat==='bm',pic=`, `if(cat==='sk'&&!box.querySelector('.gunbar')){const bar=document.createElement('div');bar.className='gunbar';bar.style.cssText='display:flex;gap:4px;flex-wrap:wrap;width:100%;grid-column:1/-1';
    for(const [k,n] of [['scar','SCAR'],['ump','UMP'],['deagle','Desert'],['doze','Doze'],['awm','AWM']]){const g=document.createElement('button');g.textContent=n;g.style.cssText='flex:1;padding:8px 4px;font-weight:800;color:#fff;background:#111a2b;border:2px solid '+((showGun||picks.gun)===k?'#ffd21f':'#2a3f6b');g.onclick=()=>{showGun=k;cfg.view='hero';refresh();draw()};bar.appendChild(g)}box.appendChild(bar)}
  const isAura=cat==='au'||cat==='bm',pic=`]
);
// ---- modos da ranqueada e da sala privada ----
PATCH.push(
  [`PAGES.ranked=['Outros modos',[['⚔️','Mata-mata','Online, em equipe',fechar(()=>$('quick').click())],...PAGES.ranked[1].slice(0,3)]];`,
   `PAGES.rk[1].push(...PAGES.ranked[1].slice(0,3));
  const rkModos=PAGES.rk[1].slice(), rkNomes=rkModos.map(m=>m[1]);
  const rkLer=()=>{try{const v=JSON.parse(localStorage.getItem('arena_rkm'));const f=v.filter(n=>rkNomes.includes(n));if(f.length)return f}catch(e){}return rkNomes.slice()};
  function rkEscolher(){
    const box=document.createElement('div');box.style.cssText='position:fixed;inset:0;z-index:55;overflow:auto;background:#050a16f7;color:#fff;font:16px system-ui;padding:20px;text-align:center';
    const t=document.createElement('h2');t.textContent='Marque os modos do sorteio';box.appendChild(t);let sel=rkLer();
    const btn=(txt,f)=>{const b=document.createElement('button');b.textContent=txt;b.style.cssText='display:block;width:100%;max-width:340px;margin:6px auto;padding:12px;font-weight:800;color:#fff;background:#111a2b;border:3px solid #2a3f6b';b.onclick=f;box.appendChild(b);return b};
    rkNomes.forEach(n=>{const paint=()=>{const on=sel.includes(n);b.textContent=(on?'✔ ':'')+n;b.style.borderColor=on?'#ffd21f':'#2a3f6b'};
      const b=btn(n,()=>{sel=sel.includes(n)?sel.filter(x=>x!==n):[...sel,n];paint()});paint()});
    btn('Salvar',()=>{if(!sel.length){t.textContent='Marque pelo menos um modo';return}try{localStorage.setItem('arena_rkm',JSON.stringify(sel))}catch(e){}box.remove()});
    document.body.appendChild(box);
  }
  PAGES.rk[1].unshift(['🎲','Aleatório','Sorteia entre os modos marcados',()=>{
    const sel=rkLer(),op=rkModos.filter(m=>sel.includes(m[1]));let ult='',i;try{ult=localStorage.getItem('arena_rk')||''}catch(e){}
    do i=Math.random()*op.length|0;while(op.length>1&&op[i][1]===ult);try{localStorage.setItem('arena_rk',op[i][1])}catch(e){}
    op[i][3]();feed('Modo sorteado: '+op[i][1]);}],['✅','Escolher modos','Marque 2, 3, 4 ou todos',rkEscolher]);
  PAGES.ranked=['Outros modos',[['⚔️','Mata-mata','Online, em equipe',fechar(()=>$('quick').click())]]];
  const salaModo=(i,n,d,k)=>[i,n,d,fechar(()=>{window.salaKind=k;window.openPriv()})];
  PAGES.sala[1].splice(0,1,salaModo('⚔️','Mata-mata em equipe','Criar ou entrar na sala','tdm'),salaModo('🚩','Dominação','Criar ou entrar na sala','dom'),salaModo('🔥','Ponto Quente','Criar ou entrar na sala','hot'));`],
  [`code = c; host = isHost;`, `code = c; host = isHost; if (isHost && window.salaKind) set.kind = window.salaKind;`]
);
function patchGame(html){
  let skip=0;for(const [a,b] of PATCH){if(!html.includes(a)){skip++;continue}html=html.replace(a,()=>b)}
  if(skip&&!patchGame.avisou){patchGame.avisou=true;console.log(skip+' ajustes dispensados (o trecho não está mais no index.html)')}
  {const end=html.lastIndexOf('</script>');html=html.slice(0,end)+'\n;('+clientMods+')();\n;('+skinThumbs+')();\n'+html.slice(end)}
  return html}
function handle(c,m){
  if(m.t==='auth'){const n=who(m.token);if(!n)return send(c,{t:'denied'});
    const old=clients.get(n);if(old&&old!==c)old.sock.destroy();c.name=n;clients.set(n,c);return send(c,{t:'hello',uid:ensureUid(n),id:c.id,name:n,pts:user(n).pts,ice:ICE})}
  if(!c.name)return;
  if(['leave','result','botresult'].includes(m.t)&&c.pw?.fly){delete c.pw.fly;send(c,{t:'pw',pw:c.pw})}
  if(m.t==='botstart'){c.bot={at:Date.now()};return} // contra bots vale pontos, mesmo com os poderes do dono
  if(m.t==='power'){if(roleOf(c.name)!=='owner'||!POW.includes(m.k))return;
    c.pw||={};if(m.on){c.pw[m.k]=1;c.rooms.forEach((_,k)=>{const M=rooms.get(k)?.match;if(M&&!M.done)M.tainted=true})}else delete c.pw[m.k];return send(c,{t:'pw',pw:c.pw})}
  if(m.t==='bring'){if(!rolePerms(roleOf(c.name)).includes('tp'))return;
    for(const k of c.rooms.keys()){const x=[...rooms.get(k).members].find(y=>y.id===m.peer),p=c.rooms.get(k);
      const M=rooms.get(k).match;if(x&&p&&(!M||roleOf(c.name)==='owner')&&(RANK[roleOf(x.name)]||0)<RANK[roleOf(c.name)]){if(M)M.tainted=true;send(x,{t:'tp',x:+p.x,z:+p.z});const B=bossRec();if(B){B.log=[new Date().toISOString().slice(0,16)+' '+c.name+': tp '+x.name,...(B.log||[])].slice(0,200);save()}}}return}
  if(m.t==='botresult')return settleBot(c,m);
  const r=String(m.r||'').slice(0,60);
  if(m.t==='join'){if(c.rooms.size>7)return;let room=rooms.get(r);if(!room)rooms.set(r,room={members:new Set()});
    if(r.startsWith('pub-')&&!room.maps){room.maps=[okMap(m.want)];room.cur=0}
    room.members.add(c);c.rooms.set(r,null);return send(c,{t:'joined',r,map:room.maps?.[room.cur],list:[...room.members].filter(x=>x!==c).map(x=>({peer:x.id,presence:x.rooms.get(r)}))})}
  if(m.t==='rtc'){if(muted(c.name)&&m.d?.s)return;const to=[...c.rooms.keys()].flatMap(k=>[...rooms.get(k).members]).find(x=>x.id===m.to);return to&&send(to,{t:'rtc',from:c.id,d:m.d})}
  if(!c.rooms.has(r))return;const room=rooms.get(r);
  if(m.t==='leave')leave(c,r);
  if(m.t==='map'){const n=m.n|0;if(n<0||n>999)return;room.maps||=[];room.maps[n]??=okMap(m.want);room.cur=Math.max(room.cur||0,n);return send(c,{t:'map',r,n,map:room.maps[n]})}
  if(m.t==='pres'){if(m.d){if(!c.pw?.fly&&!c.pw?.jump&&m.d.y>1.5)m.d.y=1.5;delete m.d.pw;delete m.d.tag;if(Object.keys(c.pw||{}).length)m.d.pw=c.pw;m.d.tag=BADGE[roleOf(c.name)]}c.rooms.set(r,m.d);cast(r,{t:'p',r,peer:c.id,d:m.d},c)}
  if(m.t==='emit'&&!(muted(c.name)&&['chat','voice'].includes(m.topic))&&!(m.topic==='hit'&&[...room.members].some(x=>x.id===m.d?.target&&(x.pw?.god||x.pw?.inv))))cast(r,{t:'msg',r,topic:String(m.topic),data:m.d,peer:c.id});
  if(m.t==='start'&&!room.match&&(m.n===2||m.n===4)&&room.members.size===m.n*2){
    const roster=new Map([...room.members].map(x=>[x.name,x.rooms.get(r)?.tm===1?1:0]));
    if(roster.size===m.n*2&&[...roster.values()].filter(Boolean).length===m.n){room.match={n:m.n,roster,at:Date.now(),reports:new Map()};room.members.forEach(x=>{if(roleOf(x.name)!=='owner'){x.pw={};send(x,{t:'pw',pw:{}})}else if(Object.keys(x.pw||{}).length)room.match.tainted=true})}}
  const M=room.match;
  if(m.t==='result'&&M&&!M.done&&M.roster.has(c.name)&&Date.now()-M.at>=Number(E.MIN_MATCH_MS??8000)){
    const a=m.a|0,b=m.b|0;if(a===b)return;
    if(M.tainted){M.done=true;room.members.forEach(x=>send(x,{t:'ann',text:'Partida com habilidades do dono: os pontos não mudam'}));return}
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
