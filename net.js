// Conta, salas e voz (WebRTC). Entrega ao jogo a mesma interface de sala que ele já usava.
(()=>{
let ws,id,ice,done,track=null;const rooms=new Map(),pcs=new Map();
const send=o=>ws?.readyState===1&&ws.send(JSON.stringify(o));
const box=document.createElement('div');
box.style.cssText='position:fixed;inset:0;z-index:100;overflow:auto;background:#0d1d3d;display:flex;flex-direction:column;align-items:center;gap:8px;padding:12px';
box.innerHTML='<b>Arena Strike 3D</b><input type="text" placeholder="Nome de jogador" maxlength="14" style="max-width:280px"><input type="password" placeholder="Senha (6 ou mais)" style="max-width:280px"><div><button>Entrar</button> <button>Criar conta</button> <button>Jogar offline</button></div><span></span>';
document.body.append(box);
const [user,pass]=box.querySelectorAll('input'),[bIn,bNew,bOff]=box.querySelectorAll('button'),msg=box.querySelector('span');
box.querySelectorAll('button').forEach(b=>b.style.padding='10px');
const list=R=>[{peer:id,sameTab:true,isMe:true,presence:R.mine},...[...R.others].map(([peer,p])=>({peer,sameTab:false,isMe:false,presence:p||{}}))];
const notify=R=>R.watch.forEach(f=>f({peers:list(R),joined:[],left:[],updated:[]}));
function drop(p){pcs.get(p)?.pc.close();pcs.get(p)?.audio.remove();pcs.delete(p)}
function peer(to){
  const pc=new RTCPeerConnection({iceServers:ice}),audio=document.body.appendChild(new Audio());audio.autoplay=true;
  const e={pc,audio,queue:[]};pcs.set(to,e);
  pc.onicecandidate=v=>v.candidate&&send({t:'rtc',to,d:{c:v.candidate}});
  pc.ontrack=v=>{audio.srcObject=new MediaStream([v.track]);audio.play().catch(()=>{})};
  return e;
}
async function rtc(from,d){
  const e=pcs.get(from)||peer(from),pc=e.pc;
  if(d.c)return pc.remoteDescription?pc.addIceCandidate(d.c):e.queue.push(d.c);
  await pc.setRemoteDescription(d.s);
  if(d.s.type==='offer'){const t=pc.getTransceivers()[0];t.direction='sendrecv';await t.sender.replaceTrack(track);await pc.setLocalDescription();send({t:'rtc',to:from,d:{s:pc.localDescription}})}
  for(const c of e.queue.splice(0))await pc.addIceCandidate(c);
}
const NET=window.NET={
  ready:new Promise(r=>done=r),onRank:null,
  join:(name,want)=>new Promise(ok=>{
    const R={mine:{},others:new Map(),on:{},watch:new Set()};rooms.set(name,R);
    R.api={name,presence:async d=>{R.mine={...R.mine,...d};for(const k in d)if(d[k]===null)delete R.mine[k];send({t:'pres',r:name,d:R.mine})},peers:()=>list(R),emit:async(topic,d)=>{send({t:'emit',r:name,topic,d})},
      on:(t,f)=>{(R.on[t]||=[]).push(f)},onPeers:f=>{R.watch.add(f);setTimeout(()=>f({peers:list(R),joined:[],left:[],updated:[]}));return()=>R.watch.delete(f)},leave:async()=>{rooms.delete(name);send({t:'leave',r:name});if(!name.startsWith('mm-'))[...pcs.keys()].forEach(drop)}};
    R.ok=ok;send({t:'join',r:name,want});
  }),
  // mapa da próxima rodada: o primeiro pedido define e todos da sala recebem o mesmo
  roundMap:(room,n,want)=>new Promise(ok=>{const R=rooms.get(room.name);if(!R)return ok(null);
    (R.maps||={})[n]=ok;send({t:'map',r:room.name,n,want});setTimeout(()=>ok(null),4000)}),
  start:(room,n)=>send({t:'start',r:room.name,n}),
  result:(room,a,b,k,d)=>send({t:'result',r:room.name,a,b,k,d}),
  voice(team){[...pcs.keys()].filter(p=>!team.includes(p)).forEach(drop);
    team.filter(p=>!pcs.has(p)&&id<p).forEach(async p=>{const {pc}=peer(p),t=pc.addTransceiver('audio',{direction:'sendrecv'});await t.sender.replaceTrack(track);await pc.setLocalDescription();send({t:'rtc',to:p,d:{s:pc.localDescription}})})},
  botStart:()=>send({t:'botstart'}),
  botResult:(a,b,team,k,d)=>send({t:'botresult',a,b,tm:team,k,d}),
  power:(k,on)=>send({t:'power',k,on}), bring:peer=>send({t:'bring',peer}),
  onPower:null,onTp:null,
  mic(t){track=t;pcs.forEach(e=>e.pc.getTransceivers()[0]?.sender.replaceTrack(t))}
};
function connect(token){
  msg.textContent='Conectando... (o servidor gratuito pode levar 1 minuto)';
  ws=new WebSocket(location.origin.replace(/^http/,'ws')+'/ws');
  ws.onopen=()=>send({t:'auth',token});
  setInterval(()=>send({t:'ping'}),10000);
  ws.onclose=()=>{box.style.display='flex';msg.textContent='Conexão perdida. Feche e abra o jogo.'};
  ws.onmessage=v=>{const m=JSON.parse(v.data),R=rooms.get(m.r);
    if(m.t==='denied'){localStorage.removeItem('arena_token');location.reload()}
    if(m.t==='hello'){id=m.id;ice=m.ice;box.style.display='none';const n=document.getElementById('nick');n.value=m.name;n.readOnly=true;NET.onRank?.(m.pts);done(NET)}
    if(m.t==='rank')NET.onRank?.(m.pts,m.delta,m.won);
    if(m.t==='hello')NET.onPower?.({});
    if(m.t==='pw')NET.onPower?.(m.pw||{});
    if(m.t==='tp')NET.onTp?.(m.x,m.z);
    if(m.t==='ann'){const a=document.body.appendChild(document.createElement('div'));a.textContent=m.text;a.style.cssText='position:fixed;left:50%;top:12%;transform:translateX(-50%);z-index:120;background:#000d;color:#ffd84a;padding:10px 16px;border-radius:8px;font-weight:700';setTimeout(()=>a.remove(),6000)}
    if(m.t==='kick'){ws.onclose=null;localStorage.removeItem('arena_token');box.style.display='flex';msg.textContent=String(m.why||'Você foi desconectado.')}
    if(m.t==='rtc')rtc(m.from,m.d).catch(console.warn);
    if(!R)return;
    if(m.t==='joined'){m.list.forEach(x=>R.others.set(x.peer,x.presence));if(m.map!=null)R.api.map=m.map;R.ok(R.api)}
    if(m.t==='map')R.maps?.[m.n]?.(m.map);
    if(m.t==='p')R.others.set(m.peer,m.d);
    if(m.t==='gone')R.others.delete(m.peer);
    if(m.t==='p'||m.t==='gone')notify(R);
    if(m.t==='msg')R.on[m.topic]?.forEach(f=>f({data:m.data,peer:m.peer,sameTab:m.peer===id}));
  };
}
async function login(path){
  msg.textContent='Aguarde...';
  try{const r=await fetch('/api/'+path,{method:'POST',body:JSON.stringify({name:user.value.trim(),pass:pass.value})}),j=await r.json();
    if(!r.ok)return msg.textContent=j.error;localStorage.setItem('arena_token',j.token);connect(j.token)}
  catch{msg.textContent='Sem conexão com o servidor.'}
}
bIn.onclick=()=>login('login');bNew.onclick=()=>login('register');
bOff.onclick=()=>{box.style.display='none';done(null)};
// ranking mundial (atualiza sozinho) e sair da conta
const top=document.createElement('div');top.style.cssText=box.style.cssText+';display:none;z-index:99';
top.innerHTML='<b>RANKING MUNDIAL</b><table style="width:100%;max-width:480px;text-align:center;border-collapse:collapse"></table><button style="padding:10px 24px">Voltar</button>';
document.body.append(top);const table=top.querySelector('table');let timer;
async function refresh(){
  const row=(cells,me)=>{const tr=table.insertRow();if(me)tr.style.color='#ffd84a';cells.forEach(c=>tr.insertCell().textContent=c)};
  try{const r=await fetch('/api/top',{headers:{Authorization:'Bearer '+localStorage.getItem('arena_token')}}),j=await r.json();
    table.textContent='';if(!r.ok)return row([j.error]);row(['Pos.','Jogador','Pontos','Vitórias','Derrotas']);j.forEach(u=>row([u.pos,u.n,u.pts,u.w,u.l],u.me))}
  catch{table.textContent='';row(['Sem conexão.'])}
}
top.querySelector('button').onclick=()=>{clearInterval(timer);top.style.display='none'};
function button(parent,text,fn){const b=document.createElement('button');b.className='go small';b.textContent=text;b.onclick=fn;const c=parent.querySelector(':scope>.close');c?parent.insertBefore(b,c):parent.append(b)}
button(document.querySelector('#pRank .box'),'Ranking mundial',()=>{top.style.display='flex';refresh();clearInterval(timer);timer=setInterval(refresh,5000)});
button(document.querySelector('#pStats .box'),'Sair da conta',()=>{localStorage.removeItem('arena_token');localStorage.removeItem('arena_rank');location.reload()});
const saved=localStorage.getItem('arena_token');if(saved&&navigator.onLine)connect(saved);
})();
