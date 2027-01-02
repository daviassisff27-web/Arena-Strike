// Conta, salas e voz (WebRTC). Entrega ao jogo a mesma interface de sala que ele já usava.
(()=>{
let ws,id,ice,done,track=null;const rooms=new Map(),pcs=new Map();
const send=o=>ws?.readyState===1&&ws.send(JSON.stringify(o));
const css=document.createElement('style');css.textContent=`
#auth{position:fixed;inset:0;z-index:100;overflow:auto;display:flex;padding:14px;color:#e8f1ff;font-family:system-ui,sans-serif;
background:linear-gradient(115deg,#000 30%,#04122b 65%,#000);background-size:200% 200%;animation:bg 12s ease-in-out infinite alternate}
@keyframes bg{to{background-position:100% 100%}}@keyframes glow{50%{text-shadow:0 0 28px #00a2ff,0 0 60px #0057ff}}@keyframes spin{to{transform:rotate(360deg)}}
#auth .card{margin:auto;width:100%;max-width:340px;display:flex;flex-direction:column;gap:8px;padding:16px;border:1px solid #1e90ff66;border-top:3px solid #1e90ff;background:#05080ff0;box-shadow:0 0 40px #0066ff44;clip-path:polygon(14px 0,100% 0,100% calc(100% - 14px),calc(100% - 14px) 100%,0 100%,0 14px)}
#auth h1{margin:0;text-align:center;font:italic 900 30px system-ui;letter-spacing:3px;text-shadow:0 0 12px #00a2ff;animation:glow 2.5s infinite;position:static;width:auto}
#auth input{width:100%;box-sizing:border-box;padding:11px;background:#0b1424;border:1px solid #2a4a75;color:#fff;font-size:15px;max-width:none}
#auth input:focus{outline:0;border-color:#00a2ff;box-shadow:0 0 10px #00a2ff88}
#auth button{padding:9px;border:1px solid #2a4a75;background:#0b1424;color:#cfe4ff;font-weight:700;cursor:pointer;transition:.15s}
#auth button:active{transform:scale(.96)}#auth .main{padding:13px;font-size:17px;letter-spacing:2px;background:linear-gradient(90deg,#0057ff,#00b3ff);color:#fff;border:0}
#auth .msg{min-height:18px;font-size:13px;text-align:center}#auth .err{color:#ff4d5e}
#auth .busy .main::after{content:'';display:inline-block;width:12px;height:12px;margin-left:8px;border:2px solid #fff;border-right-color:transparent;border-radius:50%;animation:spin .7s linear infinite}`;
document.head.append(css);
const box=document.createElement('div');box.id='auth';
box.innerHTML=`<div class="card"><h1>ARENA STRIKE</h1><input name="user" maxlength="80" autocomplete="username"><small class="free"></small><input name="email" type="email" placeholder="E-mail"><input name="code" placeholder="Código de recuperação"><input name="pass" type="password" placeholder="Senha (6 ou mais)"><input name="pass2" type="password" placeholder="Confirmar senha"><button class="send">📧 Enviar código para meu e-mail</button><button class="eye">👁 Mostrar senha</button><button class="main"></button><div class="msg"></div><button class="new">CRIAR CONTA</button><button class="forgot">Esqueci a senha</button><button class="off">Jogar offline</button></div>`;
document.body.append(box);
const $q=x=>box.querySelector(x),user=$q('[name=user]'),email=$q('[name=email]'),code=$q('[name=code]'),pass=$q('[name=pass]'),pass2=$q('[name=pass2]'),msg=$q('.msg'),main=$q('.main'),card=$q('.card'),free=$q('.free');
let mode='login',pending=null,checkT;
const say=(t,err)=>{msg.textContent=t;msg.className='msg'+(err?' err':'')};
function show(m){mode=m;say('');free.textContent='';
  email.hidden=m!=='register';code.hidden=m!=='recover';pass2.hidden=m==='login';$q('.send').hidden=m!=='recover';
  user.placeholder=m==='register'?'Nome de jogador':'Nome de jogador ou e-mail';
  main.textContent={login:'ENTRAR',register:'CRIAR CONTA',recover:'TROCAR SENHA'}[m];
  $q('.new').textContent=m==='login'?'CRIAR CONTA':'← Voltar';$q('.forgot').hidden=m!=='login'}
show('login');
$q('.new').onclick=()=>show(mode==='login'?'register':'login');
$q('.forgot').onclick=()=>show('recover');
$q('.send').onclick=async()=>{if(!user.value.trim())return say('Digite seu nome de jogador ou e-mail.',true);say('Enviando...');
  try{const r=await fetch('/api/mail/forgot',{method:'POST',body:JSON.stringify({name:user.value.trim()})}),j=await r.json();say(j.msg||j.error,!r.ok)}catch{say('Sem conexão com o servidor.',true)}};
$q('.eye').onclick=()=>[pass,pass2].forEach(i=>i.type=i.type==='password'?'text':'password');
user.oninput=()=>{clearTimeout(checkT);free.textContent='';if(mode!=='register'||user.value.length<3)return;
  checkT=setTimeout(async()=>{try{const n=user.value.trim(),j=await(await fetch('/api/check?name='+encodeURIComponent(n))).json();
    if(mode==='register'&&n===user.value.trim()){free.textContent=j.free?'✔ Nome disponível':'✖ Nome indisponível';free.style.color=j.free?'#3df58b':'#ff4d5e'}}catch{}},400)};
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
  botStart:n=>send({t:'botstart',n}),
  botResult:(a,b,tm,k,d)=>send({t:'botresult',a,b,tm,k,d}),
  voice(team){[...pcs.keys()].filter(p=>!team.includes(p)).forEach(drop);
    team.filter(p=>!pcs.has(p)&&id<p).forEach(async p=>{const {pc}=peer(p),t=pc.addTransceiver('audio',{direction:'sendrecv'});await t.sender.replaceTrack(track);await pc.setLocalDescription();send({t:'rtc',to:p,d:{s:pc.localDescription}})})},
  power:(k,on)=>send({t:'power',k,on}),
  bring:peer=>send({t:'bring',peer}),
  mic(t){track=t;pcs.forEach(e=>e.pc.getTransceivers()[0]?.sender.replaceTrack(t))}
};
function connect(token){
  msg.textContent='Conectando... (o servidor gratuito pode levar 1 minuto)';
  ws=new WebSocket(location.origin.replace(/^http/,'ws')+'/ws');
  ws.onopen=()=>send({t:'auth',token});
  setInterval(()=>send({t:'ping'}),10000);
  let why='';ws.onclose=()=>{box.style.display='flex';msg.textContent=why||'Conexão perdida. Feche e abra o jogo.'};
  ws.onmessage=v=>{const m=JSON.parse(v.data),R=rooms.get(m.r);
    if(m.t==='denied'){localStorage.removeItem('arena_token');location.reload()}
    if(m.t==='hello'){NET.uid=m.uid;id=m.id;ice=m.ice;box.style.display='none';const n=document.getElementById('nick');n.value=m.name;n.readOnly=true;NET.onRank?.(m.pts);done(NET)}
    if(m.t==='rank')NET.onRank?.(m.pts,m.delta,m.won);
    if(m.t==='rtc')rtc(m.from,m.d).catch(console.warn);
    if(m.t==='kick')why=m.why;
    if(m.t==='closed'){alert('A sala foi encerrada pela administração.');location.reload()}
    if(m.t==='pw')NET.onPower?.(m.pw);
    if(m.t==='tp')NET.onTp?.(m.x,m.z);
    if(m.t==='mute')drop(m.peer);
    if(m.t==='ann'){window.SFX?.play('notify');setTimeout(()=>alert('📢 '+m.text),300)}
    if(!R)return;
    if(m.t==='joined'){m.list.forEach(x=>R.others.set(x.peer,x.presence));if(m.map!=null)R.api.map=m.map;R.ok(R.api)}
    if(m.t==='map')R.maps?.[m.n]?.(m.map);
    if(m.t==='p')R.others.set(m.peer,m.d);
    if(m.t==='gone')R.others.delete(m.peer);
    if(m.t==='p'||m.t==='gone')notify(R);
    if(m.t==='msg')R.on[m.topic]?.forEach(f=>f({data:m.data,peer:m.peer,sameTab:m.peer===id}));
  };
}
async function login(){
  if(pending){const t=pending;pending=null;return connect(t)}
  if(mode!=='login'&&pass.value!==pass2.value)return say('As senhas não são iguais.',true);
  say('Aguarde...');card.classList.add('busy');main.disabled=true;
  try{const r=await fetch('/api/'+mode,{method:'POST',body:JSON.stringify({name:user.value.trim(),email:email.value,code:code.value,pass:pass.value})}),j=await r.json();
    if(!r.ok)return say(j.error,true);localStorage.setItem('arena_token',j.token);
    if(!j.recovery)return connect(j.token);
    pending=j.token;say('Anote seu código de recuperação: '+j.recovery+' (ele não aparece de novo)');main.textContent='JÁ ANOTEI, ENTRAR';}
  catch{say('Sem conexão com o servidor.',true)}
  finally{card.classList.remove('busy');main.disabled=false}
}
main.onclick=login;
box.onkeydown=e=>{if(e.key==='Enter'&&e.target.tagName==='INPUT')login()};
$q('.off').onclick=()=>{box.style.display='none';done(null)};
// ranking mundial (atualiza sozinho) e sair da conta
const top=document.createElement('div');top.style.cssText='position:fixed;inset:0;z-index:99;overflow:auto;background:#05080f;display:none;flex-direction:column;align-items:center;gap:8px;padding:12px';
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
const saved=localStorage.getItem('arena_token');if(saved&&navigator.onLine)connect(saved);
// configurações > Conta: vincular e-mail
const conta=document.querySelector('#menu [data-sec="u"]');
if(conta){
  const v=document.createElement('div');
  v.style.cssText='display:flex;flex-direction:column;gap:6px;margin:8px 0';
  v.innerHTML='<b>📧 Vincular Gmail</b><small class="st"></small><button class="sm swap" hidden>🔁 Trocar vinculação</button><div class="form" style="display:flex;flex-direction:column;gap:6px"><input class="em" type="email" placeholder="seuemail@gmail.com"><input class="pw" type="password" placeholder="Sua senha" autocomplete="current-password"><button class="sm ask">Enviar código</button><input class="cd" inputmode="numeric" maxlength="6" placeholder="Código de 6 números"><button class="sm ok">Confirmar</button><button class="sm back" hidden>Cancelar</button></div>';
  v.querySelectorAll('input').forEach(i=>{i.style.cssText='padding:9px;background:#0a1228;color:#fff;border:1px solid #33508c;border-radius:6px';i.onkeydown=i.onkeyup=e=>e.stopPropagation()});
  conta.insertBefore(v,conta.querySelector('#logoutAcc'));
  const f=x=>v.querySelector(x),st=f('.st');
  const api=async(rota,dados)=>{const t=localStorage.getItem('arena_token');if(!t)throw Error('Entre na sua conta primeiro.');
    const r=await fetch('/api/mail/'+rota,{method:dados?'POST':'GET',headers:{Authorization:'Bearer '+t},body:dados&&JSON.stringify(dados)}),j=await r.json();
    if(!r.ok)throw Error(j.error);return j};
  const tenta=async fn=>{st.textContent='Aguarde...';try{st.textContent=await fn()}catch(e){st.textContent=e.message}};
  // vinculado: mostra só o e-mail e o botão de trocar
  let atual='';
  const modo=trocando=>{f('.form').style.display=!atual||trocando?'flex':'none';f('.swap').hidden=!atual||trocando;f('.back').hidden=!trocando;v.querySelector('b').textContent=atual&&!trocando?'📧 Gmail vinculado':'📧 Vincular Gmail'};
  const vinculado=email=>{atual=email;v.querySelectorAll('input').forEach(i=>i.value='');modo(false);return '✔ Vinculado: '+email};
  f('.swap').onclick=()=>{modo(true);st.textContent='Digite o novo Gmail e a senha do jogo.'};
  f('.back').onclick=()=>{st.textContent=vinculado(atual)};
  const ver=()=>tenta(async()=>{const j=await api('status');if(j.vinculado)return vinculado(j.email);atual='';modo(false);return j.pronto?'Nenhum e-mail vinculado. Vincule para recuperar a senha.':'O envio de e-mail ainda não foi ativado.'});
  f('.ask').onclick=()=>tenta(async()=>(await api('link',{email:f('.em').value,pass:f('.pw').value})).msg);
  f('.ok').onclick=()=>tenta(async()=>{const j=await api('confirm',{code:f('.cd').value});return vinculado(j.email)});
  document.querySelector('#menu [data-tab="u"]').addEventListener('click',ver);
}
})();
