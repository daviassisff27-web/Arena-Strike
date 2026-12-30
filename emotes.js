// Emotes do Arena Strike. Carregado com "node -r ./emotes.js": injeta o código abaixo no script do jogo.
function cliente(){
const S=Math.sin,A=Math.abs,SLOTS=8,DUR=6000;
// pose: d/e = braço direito/esquerdo [frente, abertura, cotovelo]; p/q = perna [frente, abertura, joelho]; c = corpo [inclina, gira, tomba]; y = altura
const L=[
 ['rir','Gargalhada','Provocação','😂',t=>({d:[.5,.3,1.8+S(t*18)*.2],e:[1.3,.1,.2],c:[-.25+S(t*18)*.08,0,0],y:A(S(t*9))*.04})],
 ['palmas','Palmas irônicas','Provocação','👏',t=>{const k=A(S(t*5));return{d:[1.2,-.25+k*.35,1],e:[1.2,-.25+k*.35,1],c:[0,0,.12]}}],
 ['apontar','Apontar','Provocação','👉',t=>({d:[1.55+S(t*10)*.1,0,0],e:[0,.5,1.9],c:[.1,-.25,0]})],
 ['deboche','Deboche','Provocação','😜',t=>({d:[.2,1.3,2.3+S(t*14)*.3],e:[.2,1.3,2.3-S(t*14)*.3],c:[0,0,S(t*7)*.18],p:[0,.12,0],q:[0,.12,0]})],
 ['bracos','Superioridade','Gestos','😎',t=>({d:[.55,-.35,1.9],e:[.65,-.35,1.9],c:[-.12,0,0],q:[0,.22,0],p:[0,.22,0]})],
 ['vitoria','Sinal de vitória','Gestos','✌️',t=>({d:[1.9,.5,1.1+S(t*6)*.15],e:[0,.25,.2],c:[0,.2,-.08]})],
 ['continencia','Continência','Gestos','🫡',t=>({d:[.7,1.1,2.4],e:[0,.05,0]})],
 ['braços_alto','Campeão','Comemoração','🙌',t=>({d:[0,2.6+S(t*8)*.2,.2],e:[0,2.6+S(t*8)*.2,.2],y:A(S(t*4))*.25,p:[A(S(t*4))*.4,.1,A(S(t*4))*.8],q:[A(S(t*4))*.4,.1,A(S(t*4))*.8]})],
 ['punho','Soco no ar','Comemoração','💪',t=>{const k=A(S(t*4));return{d:[.3,.4+k*2.4,1.8-k*1.7],e:[.3,.4,1.6],c:[0,.3,0],y:k*.08}}],
 ['passinho','Passinho','Dança','🕺',t=>{const k=S(t*7);return{d:[k*.9,.5,1.4],e:[-k*.9,.5,1.4],p:[k*.45,.05,A(k)*.7],q:[-k*.45,.05,A(k)*.2],c:[0,k*.35,0],y:A(S(t*14))*.06}}],
 ['robo','Robô','Dança','🤖',t=>{const n=Math.floor(t*4)%4;return{d:[[1.5,0,0,1.5][n],[0,1.5,1.5,0][n],1.55],e:[[0,1.5,0,1.5][n],[1.5,0,0,0][n],1.55],c:[0,[-.4,0,.4,0][n],0]}}],
 ['onda','Balanço','Dança','💃',t=>({d:[0,1.5+S(t*5)*.5,.8+S(t*5+1.5)*.8],e:[0,1.5-S(t*5)*.5,.8-S(t*5+1.5)*.8],c:[0,0,S(t*5)*.22],p:[0,.18,A(S(t*5))*.5],q:[0,.18,A(S(t*5))*.5],y:-A(S(t*5))*.07})],
 ['agacha','Agacha e levanta','Especiais','🔥',t=>{const k=A(S(t*4));return{d:[1.5,0,0],e:[1.5,0,0],p:[k*1.3,.25,k*2.1],q:[k*1.3,.25,k*2.1],y:-k*.4,c:[k*.35,0,0]}}],
 ['coroa','Rei da arena','Especiais','👑',t=>({d:[0,2.7,1.5],e:[0,2.7,1.5],c:[0,S(t*2)*.9,0]})],
 ['erguer','Bandeirão no alto','Bandeirão','🏴',t=>({d:[0,2.75,.15],e:[.4,2.5,.3],p:[0,.2,0],q:[0,.2,0]}),'alto',0],
 ['balancar','Balança o bandeirão','Bandeirão','🚩',t=>({d:[1.3,.3+S(t*3)*.6,.5],e:[1,-.35+S(t*3)*.4,1],c:[0,0,S(t*3)*.15],p:[0,.2,0],q:[0,.2,0]}),'vai',1],
 ['fincar','Fincar bandeirão','Bandeirão','⚑',t=>{const k=Math.min(1,t/1.2);return{d:[1.4-k*.5,.2,.4],e:t<1.6?[1.2-k*.4,-.3,.8]:[0,2.4,.3],p:[k*(t<1.6?.5:0),.15,k*(t<1.6?.9:0)],q:[0,.15,0],c:[t<1.6?k*.35:0,0,0]}},'finca',2],
];
const CATS=['Todos','Provocação','Dança','Comemoração','Bandeirão','Gestos','Especiais'];
const chave=()=>'arena_emotes_'+((window.NET&&NET.uid)||'local');
const carregar=()=>{try{const a=JSON.parse(localStorage.getItem(chave()));if(Array.isArray(a)&&a.length===SLOTS)return a}catch(e){}return ['erguer','balancar','apontar','passinho','rir','braços_alto','agacha','fincar']};
const salvar=a=>{try{localStorage.setItem(chave(),JSON.stringify(a))}catch(e){}};
const mat=c=>new THREE.MeshPhongMaterial({color:c,shininess:14});
const roupa=mat(0x141518),calca=mat(0x1c1d24),pele=mat(0xb07a55),tenis=mat(0xf2f2f2),ouro=mat(0xffc51b),roxo=mat(0x6a2bd9),mastro=mat(0x2a2118);
function pano(estilo){
  const c=document.createElement('canvas');c.width=384;c.height=256;const g=c.getContext('2d');
  g.fillStyle=['#0d0d0f','#a5121b','#0b3a8c'][estilo];g.fillRect(0,0,384,256);
  g.fillStyle=['#ffc51b','#fff','#35d6ff'][estilo];g.fillRect(0,0,384,14);g.fillRect(0,242,384,14);
  if(estilo===2){for(let x=-200;x<400;x+=80){g.save();g.translate(x,0);g.transform(1,0,.7,1,0,0);g.globalAlpha=.18;g.fillRect(0,14,36,228);g.restore()}}
  g.beginPath();[[132,86],[132,40],[162,62],[192,28],[222,62],[252,40],[252,86]].forEach((p,i)=>g[i?'lineTo':'moveTo'](...p));g.fill();
  g.font='italic 900 62px system-ui';g.textAlign='center';g.fillStyle='#fff';g.fillText('ARENA',192,150);g.fillStyle=estilo===0?'#ffc51b':'#ffe08a';g.fillText('STRIKE',192,214);
  return new THREE.CanvasTexture(c);
}
function boneco(estilo){
  const R=new THREE.Group(),peca=(pai,geo,m,x,y,z)=>{const o=new THREE.Mesh(geo,m);o.position.set(x,y,z);o.castShadow=true;o.frustumCulled=false;pai.add(o);return o};
  const no=(pai,x,y,z=0)=>{const g=new THREE.Group();g.position.set(x,y,z);pai.add(g);return g};
  const tubo=(pai,m,r1,r2,len)=>{peca(pai,new THREE.CylinderGeometry(r1,r2,len,10),m,0,-len/2,0);peca(pai,new THREE.SphereGeometry(r1,10,8),m,0,0,0)};
  const q=no(R,0,.93),t=no(q,0,0);
  peca(q,new THREE.BoxGeometry(.34,.14,.22),calca,0,0,0);
  peca(t,new THREE.CylinderGeometry(.21,.17,.56,12),roupa,0,.3,0).scale.z=.65;
  peca(t,new THREE.BoxGeometry(.18,.1,.02),ouro,0,.38,.135);
  peca(t,new THREE.SphereGeometry(.135,16,12),pele,0,.75,0);
  peca(t,new THREE.BoxGeometry(.2,.09,.06),roupa,0,.71,.11);
  peca(t,new THREE.SphereGeometry(.145,16,8,0,Math.PI*2,0,1.3),roupa,0,.77,0);
  peca(t,new THREE.BoxGeometry(.14,.025,.12),roupa,0,.82,.15);
  for(const x of[-.05,.05])peca(t,new THREE.SphereGeometry(.016,8,6),mastro,x,.77,.128);
  const braco=s=>{const a=no(t,s*.25,.52);tubo(a,roupa,.075,.062,.3);const b=no(a,0,-.3);tubo(b,pele,.055,.042,.28);const h=no(b,0,-.31);peca(h,new THREE.SphereGeometry(.058,10,8),pele,0,0,0);return{a,b,h,s}};
  const perna=s=>{const a=no(q,s*.11,-.02);tubo(a,calca,.095,.075,.44);peca(a,new THREE.BoxGeometry(.02,.3,.08),roxo,s*.085,-.22,0);const b=no(a,0,-.44);tubo(b,calca,.075,.055,.4);peca(b,new THREE.BoxGeometry(.13,.09,.26),tenis,0,-.43,.05);return{a,b,s}};
  const u={q,t,d:braco(-1),e:braco(1),p:perna(-1),r:perna(1)};R.userData.emote=u;
  if(estilo!==undefined){
    const f=no(R,0,0);peca(f,new THREE.CylinderGeometry(.022,.026,2.6,10),mastro,0,1.3,0);peca(f,new THREE.ConeGeometry(.05,.18,8),ouro,0,2.69,0);
    const geo=new THREE.PlaneGeometry(1.35,.9,22,12);geo.translate(.675,0,0);
    const m=peca(f,geo,new THREE.MeshPhongMaterial({map:pano(estilo),side:THREE.DoubleSide}),.02,2.12,0);
    u.f=f;u.pano=m;u.base=geo.attributes.position.array.slice();
  }
  return R;
}
const v1=new THREE.Vector3(),v2=new THREE.Vector3();
function posar(R,em,t){
  const u=R.userData.emote,p=em[4](t),k=Math.min(1,t*4);
  for(const [b,a] of[[u.d,p.d],[u.e,p.e]]){const [f,o,c]=a||[0,.1,.1];b.a.rotation.set(-f*k,0,b.s*(.1+(o-.1)*k));b.b.rotation.x=-c*k}
  for(const [b,a] of[[u.p,p.p],[u.r,p.q]]){const [f,o,j]=a||[0,.04,0];b.a.rotation.set(-f*k,0,b.s*o*k);b.b.rotation.x=j*k}
  const c=p.c||[0,0,0];u.t.rotation.set(c[0]*k,c[1]*k,c[2]*k);u.q.position.y=.93+(p.y||0)*k;
  if(!u.f)return;
  R.updateMatrixWorld(true);u.d.h.getWorldPosition(v1);R.worldToLocal(v1);
  const tipo=em[5];let vento=1;
  if(tipo==='alto'){u.f.rotation.z=S(t*2)*.08;u.f.position.set(v1.x,v1.y-1,v1.z)}
  else if(tipo==='vai'){u.f.rotation.z=S(t*3)*.55;vento=1+A(Math.cos(t*3))*1.4;u.f.position.set(v1.x+S(u.f.rotation.z)*.9,v1.y-Math.cos(u.f.rotation.z)*.9,v1.z+.05)}
  else{u.f.rotation.z=0;const j=Math.min(1,t/1.2);u.f.position.set(-.5,.45*(1-j),.35)}
  const P=u.pano.geometry.attributes.position,B=u.base;
  for(let i=0;i<P.count;i++){const x=B[i*3],y=B[i*3+1],w=x/1.35;P.array[i*3+2]=S(x*6-t*7+y*2)*.11*w*vento;P.array[i*3+1]=y-w*w*.12+S(x*4-t*5)*.025*w}
  P.needsUpdate=true;u.pano.geometry.computeVertexNormals();
}
// ---- execução, câmera e multiplayer ----
let eu=null,sala=null;const outros=new Map(),cam=new THREE.PerspectiveCamera(60,1,.1,400);
const emJogo=()=>typeof inGame!=='undefined'&&inGame&&me.alive;
const remover=x=>{if(x)scene.remove(x.R)};
const criar=(i)=>{const R=boneco(L[i][6]);scene.add(R);return{R,i,t0:performance.now(),ocultos:[]}};
const tela=document.createElement('div');tela.style.cssText='position:fixed;inset:0;z-index:55;display:none;touch-action:none;text-align:center;color:#fff;font:700 13px system-ui';
tela.innerHTML='<span style="position:absolute;left:50%;bottom:18px;transform:translateX(-50%);background:#000b;border:1px solid #d4af37;border-radius:20px;padding:8px 16px;white-space:nowrap">Toque para cancelar</span>';document.body.appendChild(tela);
function parar(){if(!eu)return;remover(eu);eu=null;tela.style.display='none';sala&&sala.emit('emote',{i:-1}).catch(()=>{})}
tela.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();parar()});
addEventListener('keydown',e=>{if(eu){e.stopImmediatePropagation();parar()}},true);
function tocar(id){
  const i=L.findIndex(x=>x[0]===id);if(i<0||!emJogo())return;parar();
  eu=criar(i);eu.pos=rig.position.clone();eu.yaw=yaw;eu.vida=me.hp;eu.R.position.copy(eu.pos);eu.R.rotation.y=yaw+Math.PI;
  if(typeof firing!=='undefined')firing=false;tela.style.display='block';sala&&sala.emit('emote',{i}).catch(()=>{});
}
function atualizar(){
  const agora=performance.now();
  if(eu){
    if(!emJogo()||agora-eu.t0>DUR||rig.position.distanceTo(eu.pos)>.4||(eu.vida!==undefined&&me.hp<eu.vida))parar();
    else{firing=false;posar(eu.R,L[eu.i],(agora-eu.t0)/1000)}
  }
  for(const [id,x] of outros){const p=peers.get(id);
    if(!p||!p.mesh||agora-x.t0>DUR||p.alive===false){remover(x);outros.delete(id);continue}
    x.R.position.copy(p.mesh.position);x.R.rotation.y=p.mesh.rotation.y;posar(x.R,L[x.i],(agora-x.t0)/1000)}
}
const desenha=renderer.render;
renderer.render=function(cena,camera0){
  if(typeof vmScene!=='undefined'&&cena===vmScene){if(eu)return;return desenha.call(this,cena,camera0)}
  if(cena!==scene)return desenha.call(this,cena,camera0);
  try{atualizar()}catch(e){console.warn('emotes',e);parar()}
  const some=[];
  const esconde=pos=>{for(const o of scene.children)if(o.visible&&!o.userData.emote&&(o.userData.arms||o.userData.hips)&&Math.hypot(o.position.x-pos.x,o.position.z-pos.z)<.6){o.visible=false;some.push(o)}};
  for(const x of outros.values())esconde(x.R.position);
  let usa=camera0;
  if(eu){
    esconde(eu.pos);const band=L[eu.i][6]!==undefined,fx=-S(eu.yaw),fz=-Math.cos(eu.yaw);let d=band?4.8:3.5;
    if(typeof collide==='function')for(let k=1;k<=16;k++){const q=v2.set(eu.pos.x+fx*d*k/16,0,eu.pos.z+fz*d*k/16),c=q.clone();collide(c,.2);if(c.distanceTo(q)>.001){d=Math.max(1.6,d*(k-1)/16);break}}
    cam.aspect=innerWidth/innerHeight;cam.fov=band?68:56;cam.updateProjectionMatrix();
    cam.position.set(eu.pos.x+fx*d,eu.pos.y+1.55,eu.pos.z+fz*d);cam.lookAt(eu.pos.x,eu.pos.y+(band?1.5:1),eu.pos.z);usa=cam;
  }
  desenha.call(this,cena,usa);for(const o of some)o.visible=true;
};
if(window.NET){const entrar=NET.join;NET.join=async(nome,...r)=>{const api=await entrar(nome,...r);
  if(api&&!nome.startsWith('mm-')){sala=api;api.on('emote',({data,peer})=>{if(!peers.has(peer))return;remover(outros.get(peer));outros.delete(peer);if(data&&L[data.i])outros.set(peer,criar(data.i))})}return api}}
// ---- interface ----
const el=(t,txt,css,pai)=>{const e=document.createElement(t);if(txt)e.textContent=txt;if(css)e.style.cssText=css;if(pai)pai.appendChild(e);return e};
const ouroCss='border:1px solid #d4af37;border-radius:10px;background:#141414;color:#f6e7b0;font:800 12px system-ui;';
const botao=el('button','🕺',ouroCss+'position:fixed;left:14px;top:46%;width:52px;height:52px;border-radius:50%;font-size:24px;z-index:20;display:none',document.body);
const painel=el('div','','position:fixed;left:8px;top:8px;bottom:8px;width:min(380px,92vw);z-index:60;display:none;overflow:auto;padding:10px;background:#0b0b0df2;border:2px solid #d4af37;border-radius:14px;color:#fff;font-family:system-ui;touch-action:pan-y',document.body);
let colecao=false,cat='Todos',slot=0,escolhido=null,prev=null;
function fechar(){painel.style.display='none';if(prev){prev.r.dispose();prev.r.forceContextLoss();prev=null}}
function desenhar(){
  if(prev){prev.r.dispose();prev.r.forceContextLoss();prev=null}
  painel.textContent='';const eq=carregar();
  const topo=el('div','','display:flex;gap:6px;align-items:center;margin-bottom:8px',painel);el('b','👑 EMOTES','flex:1;color:#ffc51b;font:italic 900 18px system-ui',topo);
  el('button',colecao?'Equipados':'Coleção',ouroCss+'padding:8px 12px',topo).onclick=()=>{colecao=!colecao;escolhido=null;desenhar()};
  el('button','✕',ouroCss+'padding:8px 12px',topo).onclick=fechar;
  const grade=el('div','','display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px',painel);
  const carta=(pai,em,marca,fn)=>{const b=el('button','',ouroCss+'padding:6px 2px;min-height:64px;'+(marca?'box-shadow:0 0 12px #ffc51b;background:#3a2f08':''),pai);el('div',em?em[3]:'＋','font-size:22px',b);el('div',em?em[1]:'Vazio','font-size:10px',b);b.onclick=fn};
  eq.forEach((id,n)=>{const em=L.find(x=>x[0]===id);carta(grade,em,colecao&&n===slot,()=>{if(colecao){slot=n;desenhar()}else if(em){if(emJogo()){fechar();tocar(id)}else{colecao=true;slot=n;escolhido=em;desenhar()}}})});
  if(!colecao)return;
  const abas=el('div','','display:flex;flex-wrap:wrap;gap:4px;margin:8px 0',painel);
  CATS.forEach(c=>{el('button',c,ouroCss+'padding:6px 8px;'+(c===cat?'background:#d4af37;color:#000':''),abas).onclick=()=>{cat=c;desenhar()}});
  if(escolhido){
    const cv=el('canvas','','display:block;margin:0 auto 6px',painel),r=new THREE.WebGLRenderer({canvas:cv,alpha:true,antialias:true});r.setSize(200,170);
    const cena=new THREE.Scene(),c=new THREE.PerspectiveCamera(50,200/170,.1,30),R=boneco(escolhido[6]);cena.add(R,new THREE.HemisphereLight(0xffffff,0x444455,1.1));
    const band=escolhido[6]!==undefined;c.position.set(0,1.5,band?4.6:3.2);c.lookAt(0,band?1.5:1,0);
    const meu=prev={r},em=escolhido,t0=performance.now(),anda=()=>{if(prev!==meu)return;posar(R,em,((performance.now()-t0)%DUR)/1000);r.render(cena,c);requestAnimationFrame(anda)};anda();
    const linha=el('div','','display:flex;gap:6px;justify-content:center;margin-bottom:8px',painel);
    el('button','Equipar no espaço '+(slot+1),ouroCss+'padding:9px;background:#d4af37;color:#000',linha).onclick=()=>{const a=carregar().map(x=>x===em[0]?null:x);a[slot]=em[0];salvar(a);desenhar()};
    if(eq.includes(em[0]))el('button','Desequipar',ouroCss+'padding:9px',linha).onclick=()=>{salvar(carregar().map(x=>x===em[0]?null:x));desenhar()};
  }
  const lista=el('div','','display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px',painel);
  L.filter(x=>cat==='Todos'||x[2]===cat).forEach(em=>carta(lista,em,escolhido===em,()=>{escolhido=em;desenhar()}));
}
const abrir=c=>{colecao=c;escolhido=null;painel.style.display='block';desenhar()};
botao.onclick=()=>abrir(false);
const menu=document.getElementById('side');if(menu)el('button','🕺 EMOTES','',menu).onclick=()=>abrir(true);
setInterval(()=>{botao.style.display=emJogo()&&!eu?'':'none';if(!emJogo()&&painel.style.display!=='none'&&!colecao)fechar()},300);
}
const fs=require('fs'),path=require('path'),ler=fs.readFile;
fs.readFile=function(p,...args){
  if(path.basename(String(p))!=='index.html')return ler.call(fs,p,...args);
  const cb=args.pop();
  return ler.call(fs,p,...args,(err,data)=>{
    if(err)return cb(err,data);
    const html=data.toString('utf8'),a=html.indexOf('function buildGunModel'),e=a<0?-1:html.indexOf('</script>',a);
    if(e<0){console.error('emotes: NÃO ligado');return cb(null,data)}
    console.log('emotes ligado');
    cb(null,Buffer.from(html.slice(0,e)+'\n;try{('+cliente+')()}catch(x){console.warn("emotes",x)}\n'+html.slice(e)));
  });
};
