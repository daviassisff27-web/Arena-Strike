// Missões diárias. Carregado antes do start.js (node -r ./missoes.js start.js).
const fs=require('fs'),path=require('path'),Module=require('module');
// [id, ícone, texto, meta, ouro, xp, quanto uma partida soma]
const LISTA=[
 ['jogar','🎮','Jogue 3 partidas ranqueadas',3,50,100,()=>1],
 ['abates','🎯','Faça 15 abates',15,80,150,r=>r.k],
 ['vencer','🏆','Vença 2 partidas',2,100,200,r=>+r.won],
 ['online','🌐','Jogue 2 partidas só com jogadores reais',2,90,180,r=>+!r.isBot],
 ['saldo','⚔️','Termine 2 partidas com mais abates que mortes',2,80,150,r=>+(r.k>r.d)],
 ['cinco','🔥','Faça 5+ abates em 2 partidas',2,90,160,r=>+(r.k>=5)],
 ['bots','🤖','Jogue 2 partidas com bots',2,40,90,r=>+!!r.isBot],
 ['vivo','🛡️','Termine uma partida com até 3 mortes',1,60,120,r=>+(r.d<=3)]
];
// cinco por dia, iguais para todos, trocando conforme a data
function doDia(u,dia){
  if(u.miss?.dia!==dia){const n=Math.floor(Date.parse(dia)/864e5);
    u.miss={dia,ids:[0,1,2,3,4].map(i=>LISTA[(n+i)%LISTA.length][0]),p:{},pago:{}}}
  return u.miss;
}
const achar=id=>LISTA.find(m=>m[0]===id);
// principais: permanentes, em etapas; [campo, ícone, texto, [metas], [ouro], [xp]]
const PRINCIPAIS=[
 ['j','🎮','Jogue partidas ranqueadas',[10,50,150,400],[300,800,2000,5000],[500,1500,4000,10000]],
 ['k','🎯','Elimine adversários',[50,250,1000,3000],[400,1200,3000,8000],[600,2000,5000,12000]],
 ['v','🏆','Vença partidas',[5,25,100,250],[500,1500,4000,10000],[800,2500,6000,15000]]];
const total=u=>u.tot||(u.tot={j:u.games||0,k:(u.stats&&u.stats.k)||0,v:u.w||0,pago:{}});
function principais(u){const t=total(u);return PRINCIPAIS.map(([c,icone,nome,metas,ouro,xp])=>{const e=t.pago[c]||0,i=Math.min(e,metas.length-1);
  return{id:'p:'+c,icone,nome,etapa:i+1,etapas:metas.length,meta:metas[i],ouro:ouro[i],xp:xp[i],feito:Math.min(metas[i],t[c]),pago:e>=metas.length}})}
// recompensa de login: só ouro, sete dias em ciclo; faltar um dia volta ao dia 1
const LOGIN=[50,75,100,125,150,200,400];
function login(u,dia){const l=u.diario||{},pronto=!l.dia||l.dia<dia,ontem=new Date(Date.parse(dia)-864e5).toISOString().slice(0,10),
  seq=pronto?(l.dia===ontem?l.seq+1:1):l.seq;return{pronto,seq,hoje:(seq-1)%7,premios:LOGIN}}
function jogo(u,r,dia){const t=total(u);t.j++;t.k+=r.k|0;if(r.won)t.v++;const x=doDia(u,dia);for(const id of x.ids){const m=achar(id);x.p[id]=Math.min(m[3],(x.p[id]||0)+m[6](r))}}
function ver(u,dia){const x=doDia(u,dia),xp=u.xp||0;
  return{login:login(u,dia),principais:principais(u),xp,nivel:1+Math.floor(xp/500),ouro:u.gold||0,fim:Date.parse(dia)+27*36e5,
    lista:x.ids.map(id=>{const [,icone,nome,meta,ouro,pts]=achar(id);return{id,icone,nome,meta,ouro,xp:pts,feito:x.p[id]||0,pago:!!x.pago[id]}})}}
// marca como pago antes de creditar: o mesmo resgate não vale duas vezes
function resgatar(u,id,dia,coin){
  if(id==='login'){const l=login(u,dia);if(!l.pronto)return false;u.diario={dia,seq:l.seq};coin(u,l.premios[l.hoje],'login diário: dia '+(l.hoje+1));return true}
  if(id.startsWith('p:')){const c=id.slice(2),m=principais(u).find(x=>x.id===id);if(!m||m.pago||m.feito<m.meta)return false;
    total(u).pago[c]=m.etapa;u.xp=(u.xp||0)+m.xp;coin(u,m.ouro,'missão principal: '+m.nome);return true}const x=doDia(u,dia),m=achar(id);
  if(!m||!x.ids.includes(id)||x.pago[id]||(x.p[id]||0)<m[3])return false;
  x.pago[id]=1;u.xp=(u.xp||0)+m[5];coin(u,m[4],'missão: '+m[2]);return true}
globalThis.MISSOES={jogo,ver,resgatar};

const ROTA=`if (url === '/api/missions') {
      const me = who(bearer);
      if (!me) return out(401, { error: 'Entre na sua conta.' });
      const u = db[me];
      if (q.method === 'POST') {
        const parsed = await readJsonBody(q, 200);
        if (parsed.tooLarge) return;
        if (!globalThis.MISSOES.resgatar(u, String(parsed.data?.id), today(), coin)) return out(409, { error: 'Recompensa indisponível ou já resgatada.' });
        await save();
      }
      return out(200, globalThis.MISSOES.ver(u, today()));
    }

    `;
function ajustarServidor(s){
  const conta='globalThis.MISSOES.jogo(u, { k, d, won, isBot }, today());';
  const antiga='missoes(u, k, won, coin, today());',jogou='u.games = (u.games || 0) + 1;';
  // troca as 3 missões antigas do start.js, para o ouro não sair duas vezes
  s=s.includes(antiga)?s.replace(antiga,()=>conta):s.replace(jogou,()=>jogou+'\n    '+conta);
  s=s.replace('mis: verMissoes(u, today()),','');
  s=s.replace("if (url === '/api/equip') {",a=>ROTA+a);
  if(!s.includes(conta)||!s.includes('/api/missions'))console.error('ATENÇÃO: missões NÃO foram ligadas; o Server.js mudou');else console.log('missões diárias: ligado');
  return s;
}
const compilar=Module.prototype._compile;
Module.prototype._compile=function(src,file){return compilar.call(this,path.basename(file)==='Server.js'?ajustarServidor(src):src,file)};

// ---- tela (vai dentro do index.html) ----
function tela(){
  const el=(tag,pai,txt,cls)=>{const e=document.createElement(tag);if(txt!=null)e.textContent=txt;if(cls)e.className=cls;pai&&pai.appendChild(e);return e};
  el('style',document.head,'#msTela{position:fixed;inset:0;z-index:95;display:none;overflow:auto;touch-action:pan-y;padding:12px;color:#e8f0ff;font-family:system-ui;background:repeating-linear-gradient(115deg,#ffffff06 0 12px,transparent 12px 30px),#070b14f7}#msTela .cx{max-width:620px;margin:auto}#msTela .m{display:grid;grid-template-columns:38px 1fr auto;gap:10px;align-items:center;margin-top:8px;padding:8px 10px;border:1px solid #2b4a7a;border-left:4px solid #ffd21f;background:#0f1a30}#msTela .i{font-size:26px}#msTela .b{height:8px;margin-top:5px;background:#1d2943}#msTela .b i{display:block;height:100%;background:linear-gradient(90deg,#1d9bff,#ffd21f);transition:width .8s}#msTela button{border:0;border-radius:6px;padding:10px;font-weight:900;background:#ffd21f;color:#111}#msTela button:disabled{background:#2a3550;color:#8d9bbd}.msAviso{position:fixed;top:60px;left:50%;transform:translateX(-50%);z-index:130;background:#000d;color:#ffd21f;padding:9px 14px;border:1px solid #ffd21f;border-radius:8px;font:700 13px system-ui;pointer-events:none}');
  const painel=el('div',document.body);painel.id='msTela';
  const cx=el('div',painel,null,'cx');
  let dados=null,prontas=null;
  const aviso=t=>{const a=el('div',document.body,t,'msAviso');setTimeout(()=>a.remove(),4000)};
  const falta=()=>{const s=Math.max(0,(dados.fim-Date.now())/1000|0);return 'Renova em '+(s/3600|0)+'h '+(s/60%60|0)+'min'};
  function desenhar(){
    cx.textContent='';el('h3',cx,'MISSÕES DIÁRIAS');
    if(!dados)return el('p',cx,'Entre na sua conta para ver as missões.'),voltar();
    el('small',cx,'Nível '+dados.nivel+' · '+dados.xp+' XP · 🪙 '+dados.ouro+' · '+falta());
    for(const m of dados.lista){
      const d=el('div',cx,null,'m');el('span',d,m.icone,'i');
      const meio=el('div',d);el('b',meio,m.nome);el('small',meio,' '+m.feito+'/'+m.meta+' · 🪙'+m.ouro+' · '+m.xp+' XP');
      el('i',el('div',meio,null,'b')).style.width=100*m.feito/m.meta+'%';
      const b=el('button',d,m.pago?'RESGATADO':'RESGATAR');b.disabled=m.pago||m.feito<m.meta;
      b.onclick=()=>{b.disabled=true;buscar(m.id)};
    }
    voltar();
  }
  const voltar=()=>{el('button',cx,'Voltar').onclick=()=>painel.style.display='none'};
  async function buscar(id){
    const token=localStorage.getItem('arena_token');if(!token)return;
    try{
      const r=await fetch('/api/missions',{method:id?'POST':'GET',headers:{Authorization:'Bearer '+token},body:id?JSON.stringify({id}):undefined});
      if(!r.ok){if(id)aviso((await r.json()).error);return}
      dados=await r.json();
      const agora=dados.lista.filter(m=>m.feito>=m.meta).map(m=>m.id);
      if(prontas)dados.lista.filter(m=>agora.includes(m.id)&&!prontas.includes(m.id)).forEach(m=>{aviso('✅ Missão concluída: '+m.nome);window.SFX?.play('mission')});
      const nivel=+sessionStorage.getItem('arena_nivel')||0;if(nivel&&dados.nivel>nivel)window.SFX?.play('levelUp');sessionStorage.setItem('arena_nivel',dados.nivel);
      prontas=agora;if(id)aviso('Recompensa resgatada!');
      if(painel.style.display==='block')desenhar();
    }catch(e){if(id)aviso('Sem conexão. Tente de novo.')}
  }
  const botao=el('button',null,'🎯 MISSÕES');botao.id='msBotao';
  botao.onclick=()=>{painel.style.display='block';desenhar();buscar()};
  setTimeout(()=>{
    // tira o botão antigo, se o start.js o criou
    [...document.querySelectorAll('button')].forEach(b=>{if(b!==botao&&b.textContent==='🎯 MISSÕES')b.remove()});
    // o menu do jogo já tem o botão 📋 MISSÕES; aqui ficam só os avisos de missão concluída
    buscar();setInterval(buscar,15000);
  },800);
}
const ler=fs.readFile;
fs.readFile=function(p,...args){
  if(path.basename(String(p))!=='index.html')return ler.call(fs,p,...args);
  const cb=args.pop();
  return ler.call(fs,p,...args,(err,data)=>{
    if(err)return cb(err,data);
    // no <head>, para não atrapalhar onde o start.js encaixa os gráficos
    cb(null,Buffer.from(data.toString('utf8').replace('</head>',()=>"<script>addEventListener('DOMContentLoaded',"+tela+")</script>\n</head>")));
  });
};
module.exports={ajustarServidor,tela};
