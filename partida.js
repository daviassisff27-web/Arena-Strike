// Preparação antes da partida. Carregado por: node -r ./missoes.js -r ./partida.js start.js
const fs=require('fs'),path=require('path'),Module=require('module');
const TEMPO=10000;
// o servidor marca a hora de início da sala; todos recebem quanto falta
globalThis.PARTIDA=(c,m,rooms,send)=>{
  const r=String(m.r||'').slice(0,60),sala=rooms.get(r);
  if(m.t==='prep'){if(sala&&c.rooms.has(r)){sala.prep||=Date.now()+TEMPO;send(c,{t:'prep',ms:Math.max(0,sala.prep-Date.now())})}return true}
  return m.t==='emit'&&sala?.prep>Date.now()&&/^(hit|shoot|hb|blast)$/.test(m.topic); // sem dano antes de começar
};
const trocar=(s,a,b,nome)=>{if(s.includes(a))return s.replace(a,()=>b);console.error('ATENÇÃO: preparação não ligou em '+nome);return s};
const compilar=Module.prototype._compile;
Module.prototype._compile=function(s,file){
  if(path.basename(file)==='Server.js')s=trocar(s,'if (!c.name) return;','if (!c.name) return;\n  if (globalThis.PARTIDA(c, m, rooms, send)) return;','Server.js');
  return compilar.call(this,s,file);
};
// ---- roda dentro do módulo do jogo ----
function preparo(){
  let pp=null,feito=false;
  const css=document.createElement('style');
  css.textContent='body.prep #fireBtn,body.prep #fire2,body.prep #nadeBtn{display:none!important}#ppTopo{position:fixed;top:54px;left:50%;transform:translateX(-50%);z-index:40;text-align:center;font:italic 900 20px system-ui;color:#fff;text-shadow:0 2px 6px #000;pointer-events:none}#ppTopo b{display:block;font-size:54px;color:#ffb21f}#ppBtn{position:fixed;left:64px;top:38%;z-index:41;padding:12px 18px;border:2px solid #ff9a1f;border-radius:8px;background:#140c04e6;color:#fff;font-weight:900}#ppArs{position:fixed;left:8px;top:8px;bottom:8px;width:min(330px,46vw);z-index:45;overflow:auto;touch-action:pan-y;padding:10px;border:2px solid #ff9a1f;border-radius:10px;background:#0b0d14f2;color:#fff;font:700 13px system-ui}#ppArs button{margin:3px;padding:9px;border:1px solid #444c66;border-radius:6px;background:#171b29;color:#fff;font-weight:800}#ppArs button.sel{border-color:#ff9a1f;background:#5a3406}';
  document.head.appendChild(css);
  const novo=(tag,pai,txt,id)=>{const e=document.createElement(tag);if(txt)e.textContent=txt;if(id)e.id=id;pai.appendChild(e);return e};
  const tipo=k=>({deagle:'Pistola',awm:'Sniper',doze:'Escopeta',ump:'Submetralhadora',mp5:'Submetralhadora'}[k]||'Fuzil');
  function equipar(p,s){
    cfg.load=p+','+s;keep();me.primary=me.gun=p;me.reloadAt=0;
    for(const k of [p,s])me.ammo[k]=GUNS[k].mag;ui();
  }
  function arsenal(){
    document.getElementById('ppArs')?.remove();
    const a=novo('div',document.body,null,'ppArs'),[p,s=p]=loadout();
    novo('div',a,'ARSENAL · a arma na sua mão é a principal');
    for(const [titulo,atual,pos] of [['PRIMÁRIA',p,0],['SECUNDÁRIA',s,1]]){
      novo('p',a,titulo);
      for(const k of ARSENAL){const b=novo('button',a,GUNS[k].name+' · '+tipo(k));b.className=k===atual?'sel':'';
        b.onclick=()=>{let n=[p,s];n[pos]=k;if(n[0]===n[1])n[1-pos]=atual;equipar(...n);arsenal()}}
    }
    novo('button',a,'CONFIRMAR ✔').onclick=()=>a.remove();
  }
  function iniciar(ms){
    if(!pp||pp.fim)return;
    pp.fim=performance.now()+ms;
    if(matched?.end)matched.end+=ms;
    if(solo?.end)solo.end+=ms;
  }
  function fim(){
    ['ppTopo','ppBtn','ppArs'].forEach(i=>document.getElementById(i)?.remove());
    document.body.classList.remove('prep');
    if(pp?.anel){scene.remove(pp.anel);pp.anel.geometry.dispose();pp.anel.material.dispose()}
    me.lastShot=0;pp=null;
  }
  function quadro(){
    requestAnimationFrame(quadro);
    if(!inGame){if(pp)fim();feito=false;return}
    if(!feito&&!training()&&(!matched||matched.end)){
      feito=true;
      const c=rig.position;
      const anel=new THREE.Mesh(new THREE.CylinderGeometry(4,4,1.6,28,1,true),new THREE.MeshBasicMaterial({color:0xff9a1f,wireframe:true,transparent:true,opacity:.35}));
      anel.position.set(c.x,.8,c.z);scene.add(anel);
      pp={x:c.x,z:c.z,fim:0,anel};
      document.body.classList.add('prep');
      novo('div',document.body,null,'ppTopo');
      novo('button',document.body,'🔫 ARSENAL','ppBtn').onclick=arsenal;
      if(room&&window.NET?.prep){NET.prep(room,iniciar);setTimeout(()=>iniciar(10000),2500)}else iniciar(10000);
    }
    if(!pp)return;
    // barreira: ninguém sai do círculo, nem pulando, deslizando ou voando
    const dx=rig.position.x-pp.x,dz=rig.position.z-pp.z,d=Math.hypot(dx,dz);
    if(d>3.6){rig.position.x=pp.x+dx/d*3.6;rig.position.z=pp.z+dz/d*3.6}
    firing=false;me.lastShot=performance.now()+1e7;me.safeUntil=performance.now()+1000;
    const topo=document.getElementById('ppTopo'),s=pp.fim?Math.ceil((pp.fim-performance.now())/1000):10;
    if(topo&&topo.dataset.s!==String(s)){topo.dataset.s=s;topo.textContent='PREPARE-SE · A PARTIDA COMEÇA EM';novo('b',topo,String(Math.max(0,s)));play('tick',.6)}
    if(pp.fim&&performance.now()>=pp.fim){fim();feed('PARTIDA INICIADA!')}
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
