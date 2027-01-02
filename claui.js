// Novo visual do clã. Usa as mesmas rotas e dados do clan.js.
const fs=require('fs'),path=require('path'),Module=require('module');
const C=require('./clan.js'),antigo=C.rotas;
C.rotas=(q,out,ctx)=>antigo(q,(cod,j)=>{
  if(cod===200&&j.meu){const t={v:0,k:0,j:0,xp:0};
    for(const m of j.meu.membros){const u=ctx.db[m.n];m.nivel=1+Math.floor((u.xp||0)/500);m.online=!!ctx.online?.(m.n);
      t.v+=u.w||0;t.k+=u.stats?.k||0;t.j+=u.games||0;t.xp+=u.xp||0}
    j.meu.total=t;const i=j.ranking.findIndex(c=>c.tag===j.meu.tag);j.meu.pos=i<0?null:i+1}
  return out(cod,j)},ctx);
const compilar=Module.prototype._compile;
Module.prototype._compile=function(src,file){
  if(path.basename(file)==='Server.js')src=src.replace("require('./clan.js').rotas(q, out, {",m=>m+' online: x => clients.has(x),');
  return compilar.call(this,src,file)};

function tela(){
  const nav=[...(document.getElementById('side')?.children||[])].find(b=>b.textContent.includes('CLÃ'));if(!nav)return;
  const el=(tag,pai,txt,cls)=>{const e=document.createElement(tag);if(txt!=null)e.textContent=txt;if(cls)e.className=cls;pai.appendChild(e);return e};
  el('style',document.head,`#cl{position:fixed;inset:0;z-index:92;display:none;overflow:auto;touch-action:pan-y;color:#eee;font-family:system-ui;background:radial-gradient(ellipse at 50% 0,#4b1290,#140526 45%,#05020a)}
#cl .w{max-width:900px;margin:auto;padding:12px;animation:clin .35s}@keyframes clin{from{opacity:0;transform:translateY(16px)}}
#cl button{border:1px solid #8b3dff;border-radius:8px;padding:10px 14px;margin:3px;background:#160a2b;color:#fff;font-weight:800;transition:transform .12s}#cl button:active{transform:scale(.94)}#cl button.on{background:linear-gradient(90deg,#7b1fff,#b14bff);box-shadow:0 0 14px #a040ff}
#cl .g{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px}#cl .p,#cl .l{border:1px solid #6a2fc9;border-radius:10px;background:#0e0619e6;padding:10px;box-shadow:inset 0 0 18px #7b1fff33}
#cl .p{text-align:center}#cl .p b{display:block;font-size:22px;color:#ffd45a}#cl .l{display:flex;align-items:center;gap:10px;margin-top:7px}#cl .l span{flex:1;overflow-wrap:anywhere}#cl .lider{border-color:#ffd45a;box-shadow:0 0 14px #ffb30066}
#cl .av{flex:none;width:52px;height:52px;border-radius:8px;display:grid;place-items:center;font:900 24px system-ui;background:linear-gradient(135deg,#7b1fff,#222);border:2px solid #cfd3e6}
#cl svg{display:block;margin:auto;width:170px;animation:clbr 2.4s ease-in-out infinite}@keyframes clbr{50%{filter:drop-shadow(0 0 22px #b14bff)}}
#cl h2{text-align:center;margin:4px;font:italic 900 30px system-ui}#cl .bar{height:10px;background:#251340;border-radius:5px;margin:6px 0 12px}#cl .bar i{display:block;height:100%;border-radius:5px;background:linear-gradient(90deg,#ff9d00,#ffe27a)}
#cl input{width:100%;box-sizing:border-box;padding:11px;margin:4px 0;background:#0a0414;color:#fff;border:1px solid #6a2fc9;border-radius:8px}`);
  const raiz=el('div',document.body);raiz.id='cl';
  let aba='Início',j=null,erro='';
  async function pedir(dados){
    const r=await fetch('/api/clan',{method:dados?'POST':'GET',headers:{Authorization:'Bearer '+localStorage.getItem('arena_token')},body:dados&&JSON.stringify(dados)}),x=await r.json();
    if(!r.ok)throw Error(x.error);return x}
  async function abrir(dados){
    raiz.style.display='block';erro='';
    try{j=await pedir(dados)}catch(e){erro=e.message;try{j=await pedir()}catch(x){j=null}}
    desenhar()}
  const brasao=(pai,tag)=>el('div',pai).innerHTML='<svg viewBox="0 0 100 112"><path d="M22 22L18 2l16 11L50 0l16 13L82 2l-4 20z" fill="#a855f7" stroke="#ffd45a"/><path d="M50 18L92 32Q90 86 50 110Q10 86 8 32z" fill="#12081f" stroke="#cfd3e6" stroke-width="5"/><path d="M50 27L83 38Q81 79 50 99Q19 79 17 38z" fill="none" stroke="#8b3dff" stroke-width="2"/><text x="50" y="72" text-anchor="middle" font-size="'+(tag.length>2?22:32)+'" font-weight="900" font-style="italic" fill="#fff">'+tag+'</text></svg>';
  function membro(pai,m){
    const l=el('div',pai,null,'l'+(m.dono?' lider':''));el('div',l,m.n[0].toUpperCase(),'av');
    const s=el('span',l);el('b',s,(m.online?'🟢 ':'⚫ ')+m.n+(m.eu?' (você)':''));
    el('div',s,(m.dono?'👑 Líder':'🛡️ Membro')+' · NV. '+m.nivel+' · '+m.pts+' pts').style.color=m.dono?'#ffd45a':'#b98cff';
    if(j.meu.dono&&!m.eu)el('button',l,'Remover').onclick=()=>{if(confirm('Remover '+m.n+' do clã?'))abrir({acao:'expulsar',nome:m.n})};
  }
  function ranking(pai){
    if(!j.ranking.length)el('p',pai,'Nenhum clã ainda. Crie o primeiro!');
    j.ranking.forEach((c,i)=>{const l=el('div',pai,null,'l'+(i?'':' lider'));el('div',l,['🥇','🥈','🥉'][i]||i+1+'º','av');el('span',l,'['+c.tag+'] '+c.nome+' · '+c.membros+' membro(s)');el('b',l,c.pts+' pts')})}
  function desenhar(){
    raiz.textContent='';const w=el('div',raiz,null,'w'),m=j&&j.meu;
    el('button',w,'✕ Fechar').onclick=()=>raiz.style.display='none';
    for(const n of m?['Início','Membros','Ranking']:[])el('button',w,n,n===aba?'on':'').onclick=()=>{aba=n;abrir()};
    if(erro)el('p',w,erro).style.color='#ff7b7b';
    if(!j)return;
    if(!m){
      el('h2',w,'CLÃS');
      const campo=(dica,max)=>{const i=el('input',w);i.placeholder=dica;i.maxLength=max;i.onkeydown=i.onkeyup=e=>e.stopPropagation();return i};
      const nome=campo('Nome do clã',20),tag=campo('Tag (2 a 4 letras)',4);
      el('button',w,'Criar clã','on').onclick=()=>abrir({acao:'criar',nome:nome.value,tag:tag.value});
      const alvo=campo('Entrar: tag do clã',4);
      el('button',w,'Entrar no clã','on').onclick=()=>abrir({acao:'entrar',tag:alvo.value});
      el('h3',w,'🏆 Ranking de clãs');ranking(w);return}
    if(aba==='Ranking'){el('h3',w,'🏆 Ranking de clãs');ranking(w);return}
    if(aba==='Membros'){el('h3',w,'Membros '+m.membros.length+'/'+j.max);[...m.membros].sort((a,b)=>b.dono-a.dono||b.pts-a.pts).forEach(x=>membro(w,x));return}
    const t=m.total;brasao(w,m.tag);el('h2',w,m.nome+' ['+m.tag+']');
    el('div',w,'NV. '+(1+Math.floor(t.xp/5000))+' · '+t.xp%5000+' / 5000 XP');el('i',el('div',w,null,'bar')).style.width=t.xp%5000/50+'%';
    const g=el('div',w,null,'g');
    for(const [n,v] of [['Membros',m.membros.length+'/'+j.max],['Ranking',m.pos?m.pos+'º':'fora do top 20'],['Vitórias',t.v],['Abates',t.k],['Partidas dos membros',t.j],['Online',m.membros.filter(x=>x.online).length]]){const p=el('div',g,n,'p');el('b',p,v)}
    el('h3',w,'👑 Destaques');[...m.membros].sort((a,b)=>b.dono-a.dono||b.pts-a.pts).slice(0,3).forEach(x=>membro(w,x));
    el('button',w,'Sair do clã').onclick=()=>{if(confirm('Sair do clã?'))abrir({acao:'sair'})};
  }
  nav.onclick=()=>{aba='Início';abrir()};
}
const ler=fs.readFile;
fs.readFile=function(p,...args){
  if(path.basename(String(p))!=='index.html')return ler.call(fs,p,...args);
  const cb=args.pop();
  return ler.call(fs,p,...args,(err,data)=>err?cb(err,data):cb(null,Buffer.from(data.toString('utf8').replace('</head>',()=>"<script>addEventListener('load',"+tela+")</script>\n</head>"))));
};
