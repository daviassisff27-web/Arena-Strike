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
  // M4A1 nova: [material, forma, medidas, y, z, inclinação, x]. b = caixa, c = tubo ao longo da arma
  const M4=[
   ['s','b',[.05,.06,.30],-.015,-.02],['s','b',[.046,.05,.21],-.062,.025],['s','b',[.05,.045,.085],-.085,-.055],
   ['s','c',[.036,.25],-.025,-.29],['s','c',[.03,.02],-.024,-.165],['m','b',[.024,.012,.54],.022,-.13],
   ...Array.from({length:17},(_,i)=>['m','b',[.028,.006,.012],.03,-.385+i*.031]),
   ['m','b',[.03,.045,.035],-.012,-.43],['m','c',[.011,.20],-.022,-.51],['m','c',[.017,.05],-.022,-.625],
   ['p','b',[.034,.055,.068],-.128,-.058,.08],['p','b',[.034,.055,.068],-.173,-.065,.18],['p','b',[.034,.055,.068],-.216,-.077,.3],['m','b',[.038,.012,.074],-.243,-.086,.3],
   ['p','b',[.034,.115,.05],-.135,.14,-.3],['m','b',[.012,.007,.08],-.117,.075],['m','b',[.012,.035,.008],-.102,.036],['m','b',[.008,.03,.008],-.095,.082,-.25],
   ['m','c',[.018,.16],-.022,.21],['s','b',[.044,.072,.11],-.04,.30],['p','b',[.05,.125,.025],-.058,.362],['s','b',[.03,.022,.10],-.082,.305,-.22],
   ['m','b',[.058,.012,.022],.012,.132],['m','b',[.004,.022,.07],-.012,-.02,0,.026],['m','b',[.006,.012,.012],-.048,.07,0,.026],
   // mira presa no trilho
   ['m','b',[.032,.018,.055],.039,.02],['m','t',[.022,.0048],.069,.02],['m','b',[.008,.012,.014],.052,.02]
  ];
  function novaM4(){
    const g=gunModels.m4a1;if(!g)return;
    const ruido=document.createElement('canvas');ruido.width=ruido.height=64;const x2=ruido.getContext('2d');
    for(let i=0;i<4096;i++){const v=165+Math.random()*90|0;x2.fillStyle='rgb('+v+','+v+','+v+')';x2.fillRect(i%64,i/64|0,1,1)}
    const tex=new THREE.CanvasTexture(ruido);tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
    const mat=(color,metalness,roughness)=>new THREE.MeshStandardMaterial({color,metalness,roughness,roughnessMap:tex,bumpMap:tex,bumpScale:.0012});
    const mats={s:mat(0x343943,.55,.45),m:mat(0x15171b,.65,.38),p:mat(0x23252a,.1,.8)},lotes={};
    for(const [mt,forma,d,y,z,rx=0,x=0] of M4){
      let geo=forma==='b'?new THREE.BoxGeometry(...d):forma==='c'?new THREE.CylinderGeometry(d[0],d[0],d[1],12):new THREE.TorusGeometry(d[0],d[1],8,24);
      if(forma==='c')geo.rotateX(Math.PI/2);if(rx)geo.rotateX(rx);geo.translate(x,y,z);geo=geo.toNonIndexed();
      const l=lotes[mt]=lotes[mt]||{position:[],normal:[],uv:[]};for(const n in l)for(const v of geo.attributes[n].array)l[n].push(v);geo.dispose();
    }
    // tira só a arma antiga; os braços e as animações continuam
    g.children.slice().forEach(o=>{if(o.name!=='arms')g.remove(o)});
    for(const mt in lotes){const geo=new THREE.BufferGeometry();for(const [n,t] of [['position',3],['normal',3],['uv',2]])geo.setAttribute(n,new THREE.Float32BufferAttribute(lotes[mt][n],t));
      const o=new THREE.Mesh(geo,mats[mt]);o.userData.metal=true;o.frustumCulled=false;o.castShadow=true;g.add(o)}
    const ponto=new THREE.Mesh(new THREE.SphereGeometry(.0022,8,6),new THREE.MeshBasicMaterial({color:0xff2020}));ponto.position.set(0,.069,.02);ponto.frustumCulled=false;g.add(ponto);
    g.userData.sightY=.069;
    if(typeof gunBase==='object')delete gunBase.m4a1;
  }
  let zerarAbates=()=>{},pp=null,ultimo=null,anel=null,aba='Fuzis',vaga=0,escolha=null,R=null;const fotos={};
  const css=document.createElement('style');
  css.textContent='body.prep #fireBtn,body.prep #fire2,body.prep #nadeBtn{display:none!important}#ppTopo{position:fixed;top:54px;left:50%;transform:translateX(-50%);z-index:40;text-align:center;font:italic 900 15px system-ui;color:#fff;text-shadow:0 2px 6px #000;pointer-events:none}#ppTopo b{display:block;font-size:40px;color:#ffc814}#ppBtn{position:fixed;right:10px;top:31%;z-index:41;padding:8px 12px;border:1px solid #ffc814;border-radius:8px;background:#0d0f16cc;color:#ffc814;font:900 12px system-ui}'
  +'#ppArs{position:fixed;box-sizing:border-box;left:50%;top:50%;transform:translate(-50%,-50%);width:min(640px,calc(100vw - 16px));max-height:calc(100vh - 16px);max-height:calc(100dvh - 16px);overflow:auto;touch-action:pan-y;z-index:60;background:#0e1016f5;border:2px solid #ffc814;border-radius:8px;color:#fff;font:700 12px system-ui;padding:8px}#ppArs .l{display:flex;flex-wrap:wrap;gap:4px;align-items:center;margin-bottom:6px}#ppArs h3{flex:1;margin:0;color:#ffc814;font:italic 900 20px system-ui}#ppArs button{padding:7px 9px;border:1px solid #343a4d;border-radius:4px;background:#1a1e29;color:#fff;font:800 11px system-ui}#ppArs button.s{border-color:#ffc814;background:#4a3a08}#ppArs .g{display:grid;grid-template-columns:1fr 1fr 190px;gap:6px}#ppArs .c{display:grid;grid-column:span 2;grid-template-columns:1fr 1fr;gap:6px;align-content:start}#ppArs img{width:100%;height:56px;object-fit:contain}#ppArs .bar{height:5px;background:#2a2f3e;margin:2px 0 5px}#ppArs .bar i{display:block;height:100%;background:#ffc814}';
  document.head.appendChild(css);
  const novo=(tag,pai,txt,cls)=>{const e=document.createElement(tag);if(txt)e.textContent=txt;if(cls)e.className=cls;pai.appendChild(e);return e};
  const TIPO={deagle:'Pistolas',awm:'Snipers',kar98k:'Snipers',barrett:'Snipers',doze:'Escopetas',ump:'SMGs',mp5:'SMGs',p90:'SMGs'},tipo=k=>TIPO[k]||'Fuzis';
  // miniatura tirada do próprio modelo 3D do jogo
  function foto(k){
    if(fotos[k]!==undefined)return fotos[k];
    try{R=R||new THREE.WebGLRenderer({alpha:true,antialias:true});R.setSize(240,120,false);
      const s=new THREE.Scene(),m=gunModels[k].clone(true),maos=[];m.traverse(o=>{if(['arms','armL','pumpHand'].includes(o.name))maos.push(o)});maos.forEach(o=>o.parent.remove(o));m.visible=true;m.position.set(0,0,0);m.rotation.set(0,Math.PI/2,0);
      s.add(m,new THREE.AmbientLight(0xffffff,1));const sol=new THREE.DirectionalLight(0xffffff,.9);sol.position.set(1,2,3);s.add(sol);
      const cx=new THREE.Box3().setFromObject(m),meio=cx.getCenter(new THREE.Vector3()),t=cx.getSize(new THREE.Vector3()),w=Math.max(t.x,t.y*2)*.55;
      const cam=new THREE.OrthographicCamera(-w,w,w/2,-w/2,.01,20);cam.position.set(meio.x,meio.y,meio.z+5);R.render(s,cam);
      fotos[k]=R.domElement.toDataURL()}catch(e){fotos[k]=''}
    return fotos[k];
  }
  function equipar(k){
    const L=loadout(),n=[L[0],L[1]||L[0]];if(n[1-vaga]===k)n[1-vaga]=n[vaga];n[vaga]=k;
    cfg.load=[...new Set(n)].join(',');keep();me.primary=loadout()[0];me.gun=k;me.reloadAt=0;for(const g of loadout())me.ammo[g]=GUNS[g].mag;ui();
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
    for(const k of ARSENAL.filter(k=>tipo(k)===aba)){const b=novo('button',cs,'',k===escolha?'s':''),u=foto(k);if(u)novo('img',b).src=u;novo('div',b,GUNS[k].name);b.onclick=()=>{equipar(k);escolha=k;if(vaga===0)vaga=1;arsenal()}}
    const d=novo('div',g),w=GUNS[escolha];novo('h3',d,w.name);
    for(const [n,v] of [['Dano',w.damage*(w.pellets||1)/100],['Cadência',100/w.rate],['Precisão',1-w.spread*20],['Pente',w.mag/40]]){novo('div',d,n);novo('i',novo('div',d,'','bar')).style.width=Math.max(8,Math.min(100,v*100))+'%'}
    novo('div',d,'Toque na arma para equipar na '+(vaga?'SECUNDÁRIA':'PRIMÁRIA'));
    relogio();
  }
  function relogio(){const s=pp.fim?Math.max(0,Math.ceil((pp.fim-performance.now())/1000)):10,t=document.querySelector('#ppArs .t');if(t)t.textContent='Tempo restante: '+s+'s';return s}
  function fim(){
    fechar();document.getElementById('ppTopo')?.remove();document.getElementById('ppBtn')?.remove();
    document.body.classList.remove('prep');if(anel)anel.visible=false;me.lastShot=0;pp=null;
  }
  function comecar(){
    zerarAbates();const c=rig.position;
    if(!anel){anel=new THREE.Mesh(new THREE.CylinderGeometry(4,4,1.6,28,1,true),new THREE.MeshBasicMaterial({color:0xffc814,wireframe:true,transparent:true,opacity:.3}))}
    anel.position.set(c.x,.8,c.z);anel.visible=true;scene.add(anel);
    const este=pp={x:c.x,z:c.z,fim:0,dom:dom.left,s:null};escolha=null;vaga=0;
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
    if(pp.fim&&performance.now()>=pp.fim){fim();if(!loadout().includes(me.gun))me.gun=loadout()[0];ui();feed('ROUND INICIADO!')}
  }
  try{novaM4()}catch(e){console.warn('M4A1 nova não carregou',e)}
  // ---------- pacote: nomes, abates, escadas, granadas e Abismo ----------
  const tenta=(n,f)=>{try{f()}catch(e){console.warn(n,e)}};
  tenta('nomes',()=>['Setor Neon','Forja de Cinzas','Santuário das Marés','Gruta Prisma'].forEach((n,i)=>{MAP_NAMES[6+i]=n;
    document.querySelectorAll('.maps button[data-v="'+(6+i)+'"]').forEach(b=>{const t=[...b.childNodes].find(x=>x.nodeType===3);if(t)t.nodeValue=n})}));
  // abates: a sequência só continua se o próximo vier em até 6 segundos
  tenta('abates',()=>{['KILL','DOUBLE KILL','TRIPLE KILL','QUADRA KILL'].forEach((n,i)=>STREAKS[i]=n);
    const antes=killNotice;let t=0,nome='';
    killNotice=function(n){const a=performance.now();if(n===nome&&a-t<1000)return;if(a-t>6000)streak=0;t=a;nome=n;antes(n);
      if(streak>4){const b=$('killMsg').firstChild;if(b)b.textContent=['PENTA KILL','HEXA KILL'][streak-5]||'KILL ×'+streak}};
    zerarAbates=()=>{streak=0;t=0;nome=''}});
  // escadas e passarelas que a expansão colocou nos mapas antigos (0 a 5)
  tenta('escadas',()=>{const antes=expandirMapa;expandirMapa=function(half,id){const r=antes(half,id);
    if(id<=5)r.g=r.g.map(l=>Array.isArray(l)?l.map(c=>/[udP]/.test(c)?'.':c):l.replace(/[udP]/g,'.'));return r}});
  // Setor Neon: a granada bate nos prédios, na mesma altura em que eles são desenhados
  const altura=(x,z)=>{const c=Math.round(x/S+(W-1)/2),r=Math.round(z/S+(H-1)/2);if(MAP[r]?.[c]!=='#')return 0;return(!c||!r||c===W-1||r===H-1)?9:4+(c*7+r*3)%3*1.6};
  tenta('granadas',()=>{const antes=spawnNade;spawnNade=function(...a){const n=antes(...a);
    if(mapId===6&&n?.mesh){const p=n.pos||n.mesh.position,v=n.vel||n.v||n.velocity,w=world;let q=p.clone();
      const passo=()=>{if(world!==w||!inGame||!n.mesh.parent)return;const h=altura(p.x,p.z);
        if(p.y<h){if(q.y>=h){p.y=h;if(v)v.y=Math.abs(v.y)*.4}
          else{const bx=altura(p.x,q.z)>p.y,bz=altura(q.x,p.z)>p.y,fx=bx||!bz,fz=bz||!bx;if(fx){p.x=q.x;if(v)v.x*=-.5}if(fz){p.z=q.z;if(v)v.z*=-.5}}
          n.mesh.position.copy(p)}
        q.copy(p);requestAnimationFrame(passo)};requestAnimationFrame(passo)}
    return n}});
  // Santuário das Marés: vidro no lugar das paredes brancas, tubarões, cardumes e luz
  tenta('abismo',()=>{const antes=mapaNovo;mapaNovo=function(k,floor){antes(k,floor);if(k===2)tenta('oceano',oceano)}});
  function oceano(){
    const w=world,alta=+cfg.q>2,anim=[],R=(a,b)=>a+Math.random()*(b-a),lx=W*S/2,lz=H*S/2,o=new THREE.Object3D();
    const std=p=>new THREE.MeshStandardMaterial(p),brilho=(color,opacity,map)=>new THREE.MeshBasicMaterial({color,opacity,map:map||null,transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending});
    const vidro=std({color:0x7fd6ff,transparent:true,opacity:.14,metalness:.9,roughness:.04,envMap,depthWrite:false});
    w.children.slice().forEach(m=>{
      if(m.isGroup&&m.children.length===2&&m.children[0].geometry?.type==='SphereGeometry')w.remove(m); // peixes antigos
      else if(m.isInstancedMesh&&m.material.map&&Math.abs(m.material.metalness-.45)<.01)m.material=vidro;
    });
    // molduras para o vidro continuar visível como parede
    const muros=[];MAP.forEach((l,r)=>[...l].forEach((t,c)=>{if(t==='#'&&c&&r&&c<W-1&&r<H-1)muros.push([wx(c),wz(r)])}));
    const lote=(geo,mat,lista)=>{const m=new THREE.InstancedMesh(geo,mat,lista.length);lista.forEach(([x,y,z,sx,sy,sz],i)=>{o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.rotation.set(0,0,0);o.updateMatrix();m.setMatrixAt(i,o.matrix)});m.frustumCulled=false;w.add(m);return m};
    lote(new THREE.BoxGeometry(1,1,1),std({color:0x14303f,metalness:.8,roughness:.3}),muros.flatMap(([x,z])=>[[x,3.4,z,S+.02,.12,S+.02],[x,.08,z,S+.02,.16,S+.02],
      ...[-1,1].flatMap(a=>[-1,1].map(b=>[x+a*S/2,1.7,z+b*S/2,.09,3.4,.09]))]));
    // tubarão: corpo torneado com dorso escuro e barriga clara
    const corpo=new THREE.LatheGeometry([[0,-2.6],[.12,-2.2],[.3,-1.5],[.55,-.5],[.62,.4],[.5,1.3],[.3,1.9],[0,2.4]].map(([r,y])=>new THREE.Vector2(r,y)),alta?20:12);
    corpo.rotateZ(-Math.PI/2);corpo.scale(1,1,.8);
    const P=corpo.attributes.position,cor=[];for(let i=0;i<P.count;i++){const y=P.getY(i),s=.9+Math.random()*.1,c=y>-.08?[.22*s,.32*s,.4*s]:[.82*s,.86*s,.88*s];cor.push(...c)}
    corpo.setAttribute('color',new THREE.Float32BufferAttribute(cor,3));
    const pele=std({vertexColors:true,metalness:.25,roughness:.45}),nada=std({color:0x35495a,metalness:.25,roughness:.5,side:THREE.DoubleSide}),preto=std({color:0x05080a,roughness:.2}),dente=std({color:0xf4f1e6});
    const barbatana=pts=>{const s=new THREE.Shape();pts.forEach(([x,y],i)=>s[i?'lineTo':'moveTo'](x,y));return new THREE.ShapeGeometry(s)};
    const dorsal=barbatana([[.5,.45],[-.35,1.35],[-.3,.45]]),peito=barbatana([[.5,0],[-.6,-1.25],[-.25,0]]),cauda=barbatana([[.2,0],[-.9,1.15],[-.5,0],[-.7,-.7]]);
    function tubarao(esc){
      const g=new THREE.Group(),mais=(geo,mat,x,y,z,pai=g)=>{const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);pai.add(m);return m};
      mais(corpo,pele,0,0,0);mais(dorsal,nada,0,0,0);
      for(const l of[-1,1]){mais(peito,nada,.5,-.25,l*.35).rotation.x=-l*1.1;mais(new THREE.SphereGeometry(.06,8,6),preto,1.75,.08,l*.3);
        for(let i=0;i<4;i++)mais(new THREE.BoxGeometry(.025,.36,.02),preto,.95-i*.13,-.02,l*.455).rotation.z=-.2;
        for(let i=0;i<5;i++)mais(new THREE.ConeGeometry(.028,.1,4),dente,2.05-i*.11,-.24,l*(.08+i*.035)).rotation.x=Math.PI}
      const rabo=new THREE.Group();rabo.position.x=-2.45;g.add(rabo);mais(cauda,nada,0,0,0,rabo);
      g.scale.setScalar(esc);w.add(g);return [g,rabo];
    }
    for(let i=0;i<(alta?7:4);i++){const [g,rabo]=tubarao(R(1,2)),teto=i%3===2,rx=teto?lx*.6:lx+R(5,12),rz=teto?lz*.6:lz+R(5,12),y=teto?R(10,13):R(2,7),v=R(.08,.16)*(i%2?1:-1),f=i*1.7;
      anim.push(s=>{const a=s*v+f;g.position.set(Math.cos(a)*rx,y+Math.sin(s*.6+f)*.6,Math.sin(a)*rz);g.rotation.y=Math.atan2(-Math.cos(a)*rz*v,-Math.sin(a)*rx*v);rabo.rotation.y=Math.sin(s*3.5+f)*.4;g.rotation.z=Math.sin(s*.9+f)*.05})}
    // três espécies em cardumes
    const peixe=new THREE.SphereGeometry(.22,8,6);peixe.scale(1.7,.8,.35);
    [0xffb43a,0x5ff0e0,0xd9e6ff].forEach((c,e)=>{const n=alta?60:28,m=new THREE.InstancedMesh(peixe,std({color:c,emissive:c,emissiveIntensity:.25,metalness:.5,roughness:.35}),n),d=Array.from({length:n},()=>[R(-3,3),R(-1.2,1.2),R(-2,2),R(0,6)]);
      m.frustumCulled=false;w.add(m);const v=(.14+e*.05)*(e%2?-1:1);
      anim.push(s=>{d.forEach(([dx,dy,dz,f],i)=>{const a=s*v+e*2.1+dx*.04;o.position.set(Math.cos(a)*(lx+3.5+dz),3+e*2+dy+Math.sin(s*2+f)*.2,Math.sin(a)*(lz+3.5+dz));o.rotation.set(0,Math.atan2(-Math.cos(a)*v,-Math.sin(a)*v)+Math.sin(s*8+f)*.15,0);o.scale.setScalar(1);o.updateMatrix();m.setMatrixAt(i,o.matrix)});m.instanceMatrix.needsUpdate=true})});
    // cáusticas no chão, superfície da água e raios de luz
    const agua=canvasTex(128,128,g=>{g.clearRect(0,0,128,128);g.strokeStyle='rgba(190,240,255,.8)';g.lineWidth=2;for(let i=0;i<26;i++){g.beginPath();g.arc(R(0,128),R(0,128),R(8,22),0,R(2,6));g.stroke()}});
    agua.wrapS=agua.wrapT=THREE.RepeatWrapping;agua.repeat.set(7,6);
    for(const [y,op] of[[.02,.12],[17,.35]]){const p=new THREE.Mesh(new THREE.PlaneGeometry(lx*(y>1?4:2),lz*(y>1?4:2)),brilho(0x6fd8ff,op,agua));p.rotation.x=-Math.PI/2;p.position.y=y;w.add(p)}
    anim.push(s=>agua.offset.set(s*.03,Math.sin(s*.4)*.08));
    for(let i=0;i<(alta?9:5);i++){const m=new THREE.Mesh(new THREE.ConeGeometry(R(2,3.5),18,10,1,true),brilho(0x58c8ff,.05));m.position.set((i%2?1:-1)*(lx+R(2,8)),8,R(-lz,lz));m.rotation.z=.25;w.add(m);anim.push(s=>m.material.opacity=.04+Math.sin(s*.7+i)*.02)}
    const passo=ms=>{if(world!==w)return;anim.forEach(f=>f(ms/1000));requestAnimationFrame(passo)};requestAnimationFrame(passo);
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
