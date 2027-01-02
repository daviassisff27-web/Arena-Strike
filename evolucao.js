// Evolução: semanais, prêmio por nível, títulos e XP extra no fim de semana. Carregar depois de missoes.js.
const fs=require('fs'),path=require('path');
const base=globalThis.MISSOES;
const SEM=[['j','Jogue 15 partidas',15,300,500],['k','Faça 80 abates',80,400,600],['v','Vença 8 partidas',8,500,700]];
const TIT=[['Recruta','j',1],['Veterano','j',200],['Caçador','k',100],['Exterminador','k',1000],['Campeão','v',50],['Lenda','v',250]];
const ms=d=>Date.parse(d);
const fds=d=>[0,6].includes(new Date(ms(d)).getUTCDay());
const segunda=d=>new Date(ms(d)-(new Date(ms(d)).getUTCDay()+6)%7*864e5).toISOString().slice(0,10);
const nivel=u=>1+Math.floor((u.xp||0)/500);
function semana(u,dia){const s=segunda(dia);if(u.sem?.s!==s)u.sem={s,j:0,k:0,v:0,pago:{}};return u.sem}
// prêmio de nível: 100 de ouro por nível, 500 nos múltiplos de 5
function pendente(u){let ouro=0;for(let n=(u.nivelPago||1)+1;n<=nivel(u);n++)ouro+=n%5?100:500;return ouro}
function ver(u,dia){const s=semana(u,dia),t=u.tot||{},d=new Date(ms(dia)).getUTCDay();
  // o dia do jogo vira à meia-noite de Brasília (03:00 UTC)
  const alvo=fds(dia)?(d===6?2:1):6-d;
  return{...base.ver(u,dia),evo:{nivelOuro:pendente(u),fds:fds(dia),evento:ms(dia)+alvo*864e5+3*36e5,
    semanais:SEM.map(([c,nome,meta,ouro,xp])=>({id:'s:'+c,nome,meta,ouro,xp,feito:Math.min(meta,s[c]),pago:!!s.pago[c]})),
    titulos:TIT.map(([nome,c,meta])=>({nome,ok:(t[c]||0)>=meta,feito:Math.min(meta,t[c]||0),meta}))}}}
function jogo(u,r,dia){base.jogo(u,r,dia);const s=semana(u,dia);s.j++;s.k+=r.k|0;if(r.won)s.v++;if(fds(dia))u.xp=(u.xp||0)+50}
function resgatar(u,id,dia,coin){
  if(id==='nivel'){const v=pendente(u);if(!v)return false;u.nivelPago=nivel(u);coin(u,v,'prêmio de nível '+u.nivelPago);return true}
  if(!id.startsWith('s:'))return base.resgatar(u,id,dia,coin);
  const s=semana(u,dia),m=SEM.find(x=>'s:'+x[0]===id);
  if(!m||s.pago[m[0]]||s[m[0]]<m[2])return false;
  s.pago[m[0]]=1;u.xp=(u.xp||0)+m[4];coin(u,m[3],'semanal: '+m[1]);return true}
globalThis.MISSOES={jogo,ver,resgatar};

function tela(){
  const el=(tag,pai,txt)=>{const e=document.createElement(tag);if(txt!=null)e.textContent=txt;pai.appendChild(e);return e};
  el('style',document.head,'#evo{position:fixed;inset:0;z-index:96;display:none;overflow:auto;touch-action:pan-y;padding:14px;background:#070b14f7;color:#e8f0ff;font-family:system-ui}#evo div{max-width:620px;margin:auto}#evo p{margin:6px auto;padding:8px 10px;border-left:4px solid #ffd21f;background:#0f1a30}#evo button{margin:4px;border:0;border-radius:6px;padding:10px 14px;font-weight:900;background:#ffd21f;color:#111}#evo button:disabled{background:#2a3550;color:#8d9bbd}');
  const tl=el('div',document.body);tl.id='evo';
  async function abrir(id){
    tl.style.display='block';const cx=document.createElement('div');let d=null,erro='Sem conexão. Tente de novo.';
    try{const t=localStorage.getItem('arena_token');const r=await fetch('/api/missions',{method:id?'POST':'GET',headers:{Authorization:'Bearer '+t},body:id?JSON.stringify({id}):undefined});
      const j=await r.json();if(r.ok)d=j;else erro=j.error}catch(e){}
    const botao=(pai,txt,ok,acao)=>{const b=el('button',pai,txt);b.disabled=!ok;b.onclick=()=>{b.disabled=true;acao()}};
    el('h3',cx,'⭐ EVOLUÇÃO');
    if(!d)el('p',cx,erro);else{const e=d.evo,h=Math.max(0,(e.evento-Date.now())/36e5|0);
      el('p',cx,(e.fds?'🔥 Fim de semana: +50 XP por partida ranqueada. Acaba em ':'Próximo evento de XP extra em ')+h+'h');
      el('p',cx,'Nível '+d.nivel+' · '+d.xp%500+'/500 XP · 🪙 '+d.ouro);
      botao(cx,e.nivelOuro?'Resgatar prêmio de nível: 🪙'+e.nivelOuro:'Suba de nível para ganhar ouro',e.nivelOuro,()=>abrir('nivel'));
      el('h4',cx,'Missões da semana');
      for(const m of e.semanais){const p=el('p',cx,m.nome+' · '+m.feito+'/'+m.meta+' · 🪙'+m.ouro+' · '+m.xp+' XP ');botao(p,m.pago?'Resgatado':'Resgatar',!m.pago&&m.feito>=m.meta,()=>abrir(m.id))}
      el('h4',cx,'Títulos');
      for(const t of e.titulos)el('p',cx,(t.ok?'🏅 ':'🔒 ')+t.nome+' · '+t.feito+'/'+t.meta)}
    botao(cx,'Voltar',true,()=>tl.style.display='none');tl.replaceChildren(cx);
  }
  window.abrirEvo=()=>abrir();
}
const ler=fs.readFile;
fs.readFile=function(p,...args){
  if(path.basename(String(p))!=='index.html')return ler.call(fs,p,...args);
  const cb=args.pop();
  return ler.call(fs,p,...args,(err,data)=>{
    if(err)return cb(err,data);
    const h=data.toString('utf8').replace("['📋 MISSÕES',()=>openMis()],",m=>m+"['⭐ EVOLUÇÃO',()=>window.abrirEvo()],");
    cb(null,Buffer.from(h.replace('</head>',()=>"<script>addEventListener('DOMContentLoaded',"+tela+")</script>\n</head>")));
  });
};
