// Preparação antes de cada round. Carregado por: node -r ./missoes.js -r ./partida.js start.js
const fs=require('fs'),path=require('path'),Module=require('module');
const TEMPO=10000;
// o servidor marca o fim da preparação da sala; todos recebem quanto falta
globalThis.PARTIDA=(c,m,rooms,send)=>{
  const r=String(m.r||'').slice(0,60),sala=rooms.get(r),agora=Date.now();
  if(m.t==='prep'){if(sala&&c.rooms.has(r)){
    // só quem já estava na sala abre um novo round (quem entra no meio não trava os outros)
    if(!sala.prep||(c.prepSala===sala&&agora-sala.prep>3000))sala.prep=agora+TEMPO;
    c.prepSala=sala;c.cerca=null;send(c,{t:'prep',ms:Math.max(0,sala.prep-agora)})}return true}
  if(!(sala?.prep>agora))return false;
  // barreira também no servidor: os outros nunca veem ninguém fora do círculo
  if(m.t==='pres'&&m.d&&c.prepSala===sala){
    if(!c.cerca)c.cerca={x:+m.d.x,z:+m.d.z};
    else{const dx=m.d.x-c.cerca.x,dz=m.d.z-c.cerca.z,d=Math.hypot(dx,dz);if(d>4){m.d.x=c.cerca.x+dx/d*4;m.d.z=c.cerca.z+dz/d*4}}}
  return m.t==='emit'&&/^(hit|shoot|hb|blast)$/.test(m.topic); // sem dano antes de começar
};
const trocar=(s,a,b,nome)=>{if(s.includes(a))return s.replace(a,()=>b);console.error('ATENÇÃO: preparação não ligou em '+nome);return s};
const compilar=Module.prototype._compile;
Module.prototype._compile=function(s,file){
  if(path.basename(file)==='Server.js')s=trocar(s,'if (!c.name) return;','if (!c.name) return;\n  if (globalThis.PARTIDA(c, m, rooms, send)) return;','Server.js');
  return compilar.call(this,s,file);
};
// ---- roda dentro do módulo do jogo ----
function preparo(){
  let pp=null,ultimo=null,anel=null,aba='Fuzis',vaga=0,escolha=null,R=null;const fotos={};
  const css=document.createElement('style');
  css.textContent='body.prep #fireBtn,body.prep #fire2,body.prep #nadeBtn{display:none!important}#ppTopo{position:fixed;top:54px;left:50%;transform:translateX(-50%);z-index:40;text-align:center;font:italic 900 15px system-ui;color:#fff;text-shadow:0 2px 6px #000;pointer-events:none}#ppTopo b{display:block;font-size:40px;color:#ffc814}#ppBtn{position:fixed;right:10px;top:31%;z-index:41;padding:8px 12px;border:1px solid #ffc814;border-radius:8px;background:#0d0f16cc;color:#ffc814;font:900 12px system-ui}'
  +'#ppArs{position:fixed;left:50%;top:6px;transform:translateX(-50%);width:min(640px,88vw);max-height:92vh;overflow:auto;touch-action:pan-y;z-index:60;background:#0e1016f5;border:2px solid #ffc814;border-radius:8px;color:#fff;font:700 12px system-ui;padding:8px}#ppArs .l{display:flex;flex-wrap:wrap;gap:4px;align-items:center;margin-bottom:6px}#ppArs h3{flex:1;margin:0;color:#ffc814;font:italic 900 20px system-ui}#ppArs button{padding:7px 9px;border:1px solid #343a4d;border-radius:4px;background:#1a1e29;color:#fff;font:800 11px system-ui}#ppArs button.s{border-color:#ffc814;background:#4a3a08}#ppArs .g{display:grid;grid-template-columns:1fr 1fr 190px;gap:6px}#ppArs .c{display:grid;grid-column:span 2;grid-template-columns:1fr 1fr;gap:6px;align-content:start}#ppArs img{width:100%;height:56px;object-fit:contain}#ppArs .bar{height:5px;background:#2a2f3e;margin:2px 0 5px}#ppArs .bar i{display:block;height:100%;background:#ffc814}';
  document.head.appendChild(css);
  const novo=(tag,pai,txt,cls)=>{const e=document.createElement(tag);if(txt)e.textContent=txt;if(cls)e.className=cls;pai.appendChild(e);return e};
  const TIPO={deagle:'Pistolas',awm:'Snipers',kar98k:'Snipers',barrett:'Snipers',doze:'Escopetas',ump:'SMGs',mp5:'SMGs',p90:'SMGs'},tipo=k=>TIPO[k]||'Fuzis';
  // miniatura tirada do próprio modelo 3D do jogo
  function foto(k){
    if(fotos[k]!==undefined)return fotos[k];
    try{R=R||new THREE.WebGLRenderer({alpha:true,antialias:true});R.setSize(240,120,false);
      const s=new THREE.Scene(),m=gunModels[k].clone(true);m.visible=true;m.position.set(0,0,0);m.rotation.set(0,Math.PI/2,0);
      s.add(m,new THREE.AmbientLight(0xffffff,1));const sol=new THREE.DirectionalLight(0xffffff,.9);sol.position.set(1,2,3);s.add(sol);
      const cx=new THREE.Box3().setFromObject(m),meio=cx.getCenter(new THREE.Vector3()),t=cx.getSize(new THREE.Vector3()),w=Math.max(t.x,t.y*2)*.55;
      const cam=new THREE.OrthographicCamera(-w,w,w/2,-w/2,.01,20);cam.position.set(meio.x,meio.y,meio.z+5);R.render(s,cam);
      fotos[k]=R.domElement.toDataURL()}catch(e){fotos[k]=''}
    return fotos[k];
  }
  function equipar(k){
    const L=loadout(),n=[L[0],L[1]||L[0]];if(n[1-vaga]===k)n[1-vaga]=n[vaga];n[vaga]=k;
    cfg.load=[...new Set(n)].join(',');keep();me.primary=me.gun=loadout()[0];me.reloadAt=0;for(const g of loadout())me.ammo[g]=GUNS[g].mag;ui();
  }
  const fechar=()=>document.getElementById('ppArs')?.remove();
  function arsenal(){
    fechar();if(!pp)return;
    const L=loadout();escolha=escolha||L[vaga]||L[0];
    const a=novo('div',document.body);a.id='ppArs';a.onpointerdown=a.ontouchstart=e=>e.stopPropagation();
    const topo=novo('div',a,'','l');novo('h3',topo,'ARSENAL');novo('span',topo,'','t');novo('button',topo,'✕').onclick=fechar;
    const vagas=novo('div',a,'','l');['PRIMÁRIA','SECUNDÁRIA'].forEach((n,i)=>{novo('button',vagas,n+': '+(L[i]?GUNS[L[i]].name:'—'),i===vaga?'s':'').onclick=()=>{vaga=i;escolha=L[i]||L[0];aba=tipo(escolha);arsenal()}});
    const abas=novo('div',a,'','l');for(const t of [...new Set(ARSENAL.map(tipo))])novo('button',abas,t.toUpperCase(),t===aba?'s':'').onclick=()=>{aba=t;arsenal()};
    const g=novo('div',a,'','g'),cs=novo('div',g,'','c');
    for(const k of ARSENAL.filter(k=>tipo(k)===aba)){const b=novo('button',cs,'',k===escolha?'s':''),u=foto(k);if(u)novo('img',b).src=u;novo('div',b,GUNS[k].name);b.onclick=()=>{escolha=k;arsenal()}}
    const d=novo('div',g),w=GUNS[escolha];novo('h3',d,w.name);
    for(const [n,v] of [['Dano',w.damage*(w.pellets||1)/100],['Cadência',100/w.rate],['Precisão',1-w.spread*20],['Pente',w.mag/40]]){novo('div',d,n);novo('i',novo('div',d,'','bar')).style.width=Math.max(8,Math.min(100,v*100))+'%'}
    novo('button',d,'✔ SELECIONAR','s').onclick=()=>{equipar(escolha);arsenal()};
    relogio();
  }
  function relogio(){const s=pp.fim?Math.max(0,Math.ceil((pp.fim-performance.now())/1000)):10,t=document.querySelector('#ppArs .t');if(t)t.textContent='Tempo restante: '+s+'s';return s}
  function fim(){
    fechar();document.getElementById('ppTopo')?.remove();document.getElementById('ppBtn')?.remove();
    document.body.classList.remove('prep');if(anel)anel.visible=false;me.lastShot=0;pp=null;
  }
  function comecar(){
    const c=rig.position;
    if(!anel){anel=new THREE.Mesh(new THREE.CylinderGeometry(4,4,1.6,28,1,true),new THREE.MeshBasicMaterial({color:0xffc814,wireframe:true,transparent:true,opacity:.3}))}
    anel.position.set(c.x,.8,c.z);anel.visible=true;scene.add(anel);
    const este=pp={x:c.x,z:c.z,fim:0,dom:dom.left,s:null};escolha=null;
    document.body.classList.add('prep');novo('div',document.body).id='ppTopo';
    const b=novo('button',document.body,'🧰 ARSENAL');b.id='ppBtn';b.onclick=arsenal;
    const iniciar=ms=>{if(pp!==este||este.fim)return;este.fim=performance.now()+ms;if(matched?.end)matched.end+=ms;if(solo?.end)solo.end+=ms};
    if(room&&window.NET?.prep){NET.prep(room,iniciar);setTimeout(()=>iniciar(TEMPO_LOCAL),2500)}else iniciar(TEMPO_LOCAL);
  }
  const TEMPO_LOCAL=10000;
  // muda a cada round, em qualquer modo
  const chave=()=>[round,typeof rwGrace==='number'?rwGrace:0,dom.on?dom.round||0:0].join('|');
  function quadro(){
    requestAnimationFrame(quadro);
    if(!inGame){if(pp)fim();ultimo=null;return}
    const k=chave();
    if(k!==ultimo&&!training()&&(!matched||matched.end)){ultimo=k;if(pp)fim();comecar()}
    if(!pp)return;
    const dx=rig.position.x-pp.x,dz=rig.position.z-pp.z,d=Math.hypot(dx,dz);
    if(d>3.6){rig.position.x=pp.x+dx/d*3.6;rig.position.z=pp.z+dz/d*3.6}
    firing=false;me.lastShot=performance.now()+1e7;me.safeUntil=performance.now()+1000;if(dom.on)dom.left=pp.dom;
    const s=relogio(),topo=document.getElementById('ppTopo');
    if(pp.s!==s){pp.s=s;topo.textContent='PREPARE-SE';novo('b',topo,String(s));play('tick',.6)}
    if(pp.fim&&performance.now()>=pp.fim){fim();feed('ROUND INICIADO!')}
  }
  const bots=updateBots;updateBots=(dt,now)=>{if(!pp)bots(dt,now)};
  // último sobrevivente: o fim da partida espera a câmera de eliminação terminar
  const rodadas=rounds;rounds=now=>{if(!me.alive&&kcBusy())return;rodadas(now)};
  requestAnimationFrame(quadro);
}
const ler=fs.readFile;
fs.readFile=function(p,...args){
  const nome=path.basename(String(p));
  if(nome!=='index.html'&&nome!=='net.js')return ler.call(fs,p,...args);
  const cb=args.pop();
  return ler.call(fs,p,...args,(err,data)=>{
    if(err)return cb(err,data);
    let t=data.toString('utf8');
    if(nome==='net.js'){
      t=trocar(t,'  mic(t){',"  prep:(room,f)=>{NET.onPrep=f;send({t:'prep',r:room.name})},\n  mic(t){",'net.js');
      t=trocar(t,"if(m.t==='rtc')","if(m.t==='prep')NET.onPrep?.(m.ms);\n    if(m.t==='rtc')",'net.js');
    }else{
      const i=t.indexOf('<script type="module">'),f=t.indexOf('</script>',i);
      if(i>=0&&f>i)t=t.slice(0,f)+'\n;('+preparo+')();\n'+t.slice(f);
    }
    cb(null,Buffer.from(t));
  });
};
module.exports={preparo};
