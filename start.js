// Ajusta o Server.js e o net.js ao ligar (os arquivos no disco não mudam), liga o lagcomp.js e injeta o graficos.js.
const fs=require('fs'),path=require('path'),Module=require('module');
function aplicar(src,lista,arquivo){
  for(const [nome,re,novo] of lista){
    if(re.test(src)){src=src.replace(re,novo);console.log(nome+': ligado')}
    else console.error('ATENÇÃO: '+arquivo+' mudou; "'+nome+'" NÃO foi ligado');
  }
  return src;
}
// ---- missões diárias: [campo, meta, ouro, texto] ----
const MISSOES=[['m',3,60,'Jogue 3 partidas'],['k',10,80,'Faça 10 abates'],['w',2,100,'Vença 2 partidas']];
const doDia=(u,d)=>{if(u.mis?.d!==d)u.mis={d,m:0,k:0,w:0,ok:[]};return u.mis};
function missoes(u,k,won,coin,d){const x=doDia(u,d);x.m++;x.k+=k;if(won)x.w++;
  MISSOES.forEach(([c,meta,ouro,nome],i)=>{if(x[c]>=meta&&!x.ok.includes(i)){x.ok.push(i);coin(u,ouro,'missão: '+nome)}})}
const verMissoes=(u,d)=>{const x=doDia(u,d);return MISSOES.map(([c,meta,ouro,nome],i)=>({nome,meta,ouro,feito:Math.min(meta,x[c]),ok:x.ok.includes(i)}))};
const SERVIDOR=[
  ['missões: funções',/function settle\(m, isBot = false\) \{/,m=>'const MISSOES='+JSON.stringify(MISSOES)+';\nconst doDia='+doDia+';\n'+missoes+'\nconst verMissoes='+verMissoes+';\n'+m],
  ['missões: contagem',/u\.games = \(u\.games \|\| 0\) \+ 1;/,m=>m+'\n    missoes(u, k, won, coin, today());'],
  ['missões: consulta',/gold: u\.gold \|\| 0,/,m=>m+'\n    mis: verMissoes(u, today()),'],
  ['código antigo de recuperação',/u\.recExp &&\s*u\.recExp > now &&\s*/,()=>''],
  ['código sem validade',/u\.recExp = Date\.now\(\) \+ RECOVER_CODE_TTL_MS;/,()=>'u.recExp = 0;'],
  ['login não troca o código',/!db\[key\]\.rec \|\| !db\[key\]\.recExp \|\| db\[key\]\.recExp <= Date\.now\(\)/,()=>'!db[key].rec'],
  ['partidas curtas contra bots',/BOT_MIN_MATCH_MS \?\? 45000/,()=>'BOT_MIN_MATCH_MS ?? 8000'],
  ['pontos por dia sem limite',/BOT_MAX_PTS_DAY \?\? 120/,()=>'BOT_MAX_PTS_DAY ?? Infinity'],
  ['10 segundos entre premiações',/BOT_COOLDOWN_MS \?\? 30000/,()=>'BOT_COOLDOWN_MS ?? 10000'],
  ['ouro por dia sem limite',/BOT_MAX_GOLD_DAY \?\? 500/,()=>'BOT_MAX_GOLD_DAY ?? Infinity'],
  ['vitória dá 150 de ouro',/u\.pts = Math\.max\(0, before \+ delta\);/,m=>'if (won) g = 150;\n    '+m],
  ['lagcomp mensagens',/if \(!c\.name\) return;/,m=>m+"\n  if (!require('./lagcomp.js').onMessage(c, m, rooms, roleOf(c.name) === 'owner')) return;"],
  ['lagcomp conexão',/const timer = setInterval\(\(\) => \{\s*if \(Date\.now\(\) - c\.seen > 30000\) sock\.destroy\(\);\s*\}, 5000\);/,m=>m+"\n  require('./lagcomp.js').attach(c);"],
  ['lagcomp ping',/if \(op === 10\) \{/,m=>m+"\n        require('./lagcomp.js').pong(c, p);"]
];
const REDE=[
  ['reconexão',/ws\.onclose=[^\n]*/,()=>"ws.onclose=()=>{box.style.display='flex';msg.textContent=why||'Reconectando...';if(!why)setTimeout(()=>connect(token),2000)};"],
  ['voltar para a sala',/if\(m\.t==='hello'\)\{/,m=>m+"rooms.forEach((R,k)=>{R.others.clear();send({t:'join',r:k});if(R.mine)send({t:'pres',r:k,d:R.mine})});"],
  ['um só ping',/setInterval\(\(\)=>send\(\{t:'ping'\}\),10000\);/,()=>"clearInterval(NET.pingar);NET.pingar=setInterval(()=>send({t:'ping'}),10000);"]
];
// AK-47 no estilo da referência: metal cinza gasto, madeira avermelhada e carregador com nervuras
const AK_EXTRA=`  const prata=new THREE.MeshStandardMaterial({color:0xdadada,metalness:.9,roughness:.22});
  for(const x of[-.0335,.0335]){
    perfil('aco',[[-.02,-.01],[.11,-.01],[.11,.001],[-.02,.001]],.003,x).userData.pbr=prata;
    perfil('aco',[[-.135,-.062],[-.125,-.067],[.012,-.016],[.004,-.008]],.0035,x);
    for(const [f,y] of[[-.135,-.063],[-.155,-.03],[-.1,-.066],[.1,-.028],[.135,-.028]]){const p=tubo('aco',.0042,f-.002,f+.002,y,x);p.rotation.set(0,0,Math.PI/2);p.userData.pbr=prata}
    perfil('preto',[[.072,-.085],[.081,-.085],[.104,-.19,.178,-.267],[.171,-.273],[.095,-.19,.072,-.085]],.0035,x*.69)}
  perfil('aco',[[.12,.008],[.172,.008],[.172,.026],[.145,.026],[.12,.014]],.036);
`;
const GRAFICOS=[
  ['AK metal cinza',/color:0x4a4f57,map:aco/,()=>'color:0x96907f,map:aco'],
  ['AK madeira',/'#8a4a22'/,()=>"'#944526'"],
  ['AK carregador',/perfil\('preto',\[\[\.035,-\.075\]/,()=>"perfil('aco',[[.035,-.075]"],
  ['AK nervura 1',/perfil\('aco',\[\[\.058,-\.085\]/,()=>"perfil('preto',[[.058,-.085]"],
  ['AK nervura 2',/perfil\('aco',\[\[\.088,-\.085\]/,()=>"perfil('preto',[[.088,-.085]"],
  ['AK empunhadura',/perfil\('madeira',\[\[-\.125,-\.076\]/,()=>"perfil('aco',[[-.125,-.076]"],
  ['AK detalhes',/velhas\.forEach\(o=>o\.visible=false\);/,m=>AK_EXTRA+'  '+m]
];
// granada: braço visível no arremesso, rastro e explosão maior
function granada(){
  const tenta=f=>{try{f()}catch(e){console.warn('granada',e)}};
  const liga=new THREE.SphereGeometry(.022,8,6),vermelho=new THREE.MeshBasicMaterial({color:0xff2a1a});
  const bola=new THREE.SphereGeometry(1,18,12),anel=new THREE.RingGeometry(.9,1,40),faisca=new THREE.BoxGeometry(.04,.04,.45),fumo=new THREE.SphereGeometry(.07,6,5);
  // um efeito simples: aparece, muda com o tempo e se remove sozinho
  const efeito=(obj,dur,passo)=>{scene.add(obj);const t0=performance.now();let ant=t0;const f=()=>{const agora=performance.now(),k=(agora-t0)/dur,dt=(agora-ant)/1000;ant=agora;
    if(k>=1||!inGame){scene.remove(obj);obj.material.dispose();return}passo(k,dt);requestAnimationFrame(f)};f()};
  const luz=(cor,op)=>new THREE.MeshBasicMaterial({color:cor,transparent:true,opacity:op,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide});
  tenta(()=>{const antes=spawnNade;spawnNade=function(...a){const n=antes(...a);tenta(()=>{n.mesh.scale.setScalar(2.1);
    const p=new THREE.Mesh(liga,vermelho);p.position.set(0,.15,0);let ult=0;
    p.onBeforeRender=()=>{const t=performance.now();p.scale.setScalar(1+Math.abs(Math.sin(t/70)));
      if(t-ult>45){ult=t;const s=new THREE.Mesh(fumo,new THREE.MeshBasicMaterial({color:0xdddddd,transparent:true,opacity:.5,depthWrite:false}));s.position.copy(n.mesh.position);
        setTimeout(()=>efeito(s,450,k=>{s.scale.setScalar(1+k*2);s.material.opacity=.5*(1-k)}),0)}};
    n.mesh.add(p)});return n}});
  tenta(()=>{const antes=boomFx;boomFx=function(at){antes(at);tenta(()=>{
    for(const [cor,raio,dur] of[[0xfff3c0,3,220],[0xff7a18,5.2,480],[0xd62a00,6.5,700]]){const m=new THREE.Mesh(bola,luz(cor,.9));m.position.copy(at);efeito(m,dur,k=>{m.scale.setScalar(.4+raio*(1-(1-k)*(1-k)*(1-k)));m.material.opacity=.9*(1-k)})}
    const r=new THREE.Mesh(anel,luz(0xffd9a0,1));r.rotation.x=-Math.PI/2;r.position.set(at.x,floorAt(at.x,at.z,at.y)+.12,at.z);efeito(r,650,k=>{r.scale.setScalar(.5+k*12);r.material.opacity=1-k});
    const n=+cfg.fx?36:12;
    for(let i=0;i<n;i++){const m=new THREE.Mesh(faisca,luz(0xffc23a,1)),v=V(rnd(-1,1),rnd(.1,1.4),rnd(-1,1)).normalize().multiplyScalar(rnd(8,18));m.position.copy(at);
      efeito(m,rnd(450,900),(k,dt)=>{v.y-=20*dt;m.position.addScaledVector(v,dt);m.lookAt(m.position.clone().add(v));m.material.opacity=1-k})}
    const perto=clamp(1.3-Math.hypot(at.x-rig.position.x,at.z-rig.position.z)/14,0,1.3);
    nadeLight.intensity=14;shake=Math.max(shake,perto*1.3);
    if(perto>0){const d=document.createElement('div');d.style.cssText='position:fixed;inset:0;pointer-events:none;z-index:5;background:radial-gradient(#fff8d0,#ff7a00 60%,transparent);transition:opacity .45s;opacity:'+Math.min(.85,perto);
      document.body.appendChild(d);requestAnimationFrame(()=>requestAnimationFrame(()=>d.style.opacity=0));setTimeout(()=>d.remove(),600)}
  })}});
}
const BRACO=[['granada: braço visível',/if\(cena===vmScene&&typeof throwT!=='undefined'&&throwT>-1\)return;return desenha\.call\(this,cena,cam\)/,
  ()=>"if(cena===vmScene&&typeof throwT!=='undefined'&&throwT>-1){const some=cena.children.filter(o=>o.visible&&o!==throwArm&&!o.isLight);some.forEach(o=>o.visible=false);desenha.call(this,cena,cam);some.forEach(o=>o.visible=true);return}return desenha.call(this,cena,cam)"]];
const JOGO=[['granada: dano maior',/const nadeDamage = [^\n]*/,()=>'const nadeDamage = d => d <= 3 ? 200 : d <= 5 ? 80 : d <= 8.5 ? Math.round(65 - (d-5)/3.5*50) : 0;']];
// 1v1, 2v2, 4v4 e eliminação vão até 5 (o treino continua sem limite)
const LIMITE=[['painel de habilidades',/function powers\(\)\{menu\.textContent='';(?!\s*const item=)/,
  m=>m+"const item=(t,f,on)=>{const b=btn(t,f,menu);b.style.cssText='min-height:42px;font-size:10px;padding:2px;margin:0;overflow:hidden;border:1px solid #806a20;border-radius:6px;background:'+(on?'#d4af37;color:#000':'#161616;color:#f3e9c8')};"],['partidas até 5',/const GOALS = \{[^}]*\};/,()=>'const GOALS = { 1:5, 2:5, 4:5, 5:5, 6:5, 8:5 };']];
// botão e tela de missões no lobby
function telaMissoes(){
  const el=(t,txt,css)=>{const e=document.createElement(t);if(txt)e.textContent=txt;if(css)e.style.cssText=css;return e};
  const botao=el('button','🎯 MISSÕES'),tela=el('div','','position:fixed;inset:0;z-index:90;display:none;overflow:auto;padding:16px;background:#080c18f2;color:#fff;font-family:system-ui;touch-action:pan-y');
  const amarelo='border:0;border-radius:8px;padding:10px 14px;background:#ffd21f;color:#111;font-weight:900';
  async function abrir(){
    tela.style.display='block';tela.textContent='';
    const caixa=el('div','','max-width:420px;margin:auto');tela.appendChild(caixa);caixa.appendChild(el('h3','Missões de hoje'));
    try{const t=localStorage.getItem('arena_token');if(!t)throw 0;const r=await fetch('/api/shop',{headers:{Authorization:'Bearer '+t}});if(!r.ok)throw 0;
      for(const m of (await r.json()).mis){const d=el('div','','margin:8px 0;padding:10px;border:1px solid #2b3566;border-radius:8px');
        d.appendChild(el('div',(m.ok?'✅ ':'')+m.nome+' · 🪙 '+m.ouro,'font-weight:800'));d.appendChild(el('small',m.feito+' de '+m.meta));
        const b=el('div','','height:8px;margin-top:4px;background:#222a44;border-radius:4px');b.appendChild(el('div','','height:100%;border-radius:4px;background:#ffd21f;width:'+100*m.feito/m.meta+'%'));d.appendChild(b);caixa.appendChild(d)}
      caixa.appendChild(el('p','Valem partidas ranqueadas, inclusive contra bots. O Ouro cai sozinho ao completar.','font-size:12px;opacity:.7'))}
    catch(e){caixa.appendChild(el('p','Entre na sua conta e tente de novo.'))}
    const v=el('button','Voltar',amarelo);v.onclick=()=>tela.style.display='none';caixa.appendChild(v);
  }
  botao.onclick=abrir;
  const menu=document.getElementById('side');
  if(menu)menu.appendChild(botao);else{botao.style.cssText=amarelo+';position:fixed;left:10px;bottom:10px;z-index:20';document.body.appendChild(botao);
    const lobby=document.getElementById('lobby');setInterval(()=>botao.style.display=lobby&&lobby.offsetParent===null&&getComputedStyle(lobby).display==='none'?'none':'',500)}
  document.body.appendChild(tela);
}
const TELA=[['missões: tela',/<\/body>\s*<\/html>\s*$/,m=>'<script>('+telaMissoes+')();<\/script>\n'+m]];
const ler=fs.readFile;
fs.readFile=function(p,...args){
  const nome=path.basename(String(p));
  if(nome!=='index.html'&&nome!=='net.js')return ler.call(fs,p,...args);
  const cb=args.pop();
  return ler.call(fs,p,...args,(err,data)=>{
    if(err)return cb(err,data);
    try{
      let texto=data.toString('utf8');
      if(nome==='net.js')return cb(null,Buffer.from(aplicar(texto,REDE,'net.js')));
      texto=texto.includes('nadeDamage')?aplicar(texto,JOGO,'index.html'):texto;
      texto=aplicar(texto,LIMITE,'index.html');
      const e=texto.lastIndexOf('</script>');
      if(e<0)return cb(null,data);
      const extra=aplicar(fs.readFileSync(path.join(__dirname,'graficos.js'),'utf8'),[...GRAFICOS,...BRACO],'graficos.js')+'\n;('+granada+')();';
      console.log('graficos.js ligado');
      cb(null,Buffer.from(aplicar(texto.slice(0,e)+'\n'+extra+'\n'+texto.slice(e),TELA,'index.html')));
    }catch(x){console.error(nome+' sem ajustes:',x.message);cb(null,data)}
  });
};
const file=path.join(__dirname,'Server.js');
const src=aplicar(fs.readFileSync(file,'utf8'),SERVIDOR,'Server.js');
const m=new Module(file,module);m.filename=file;m.paths=Module._nodeModulePaths(__dirname);m._compile(src,file);
