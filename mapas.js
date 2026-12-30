// 3 mapas novos. Carregado com "node -r ./mapas.js": acrescenta os mapas sem mexer nos antigos.
const NOVOS=[
 {nome:'Cidade Neon',caixas:[[9,2],[3,5],[14,5],[9,8],[2,10],[6,10],[12,10],[16,10]],
  tema:{rects:[[2,3,3,2],[7,3,2,3],[12,3,4,2],[2,7,4,2],[11,7,2,2],[15,7,2,2]],ground:'#2b2e38',fog:0x141030,sky:0x1b1446,sun:0x9a8cff,wall:'#6b6f80',tints:[0x4a4e66,0x5b3d6e,0x2f5468,0x555a66],h:[4.2,6.4],roof:'flat',roofColor:0x1d1f2a,cover:'car',edge:0x383b52,edgeH:4}},
 {nome:'Operação Deserto',caixas:[[9,3],[7,5],[11,5],[3,6],[15,6],[4,10],[9,10],[14,10]],
  tema:{rects:[[2,3,4,2],[13,3,4,2],[8,6,3,2],[2,8,2,1],[6,8,1,1],[13,8,2,1]],ground:'#c2a066',fog:0xd9bd8a,sky:0xf0d6a4,sun:0xffe2a8,wall:'#b59c70',tints:[0xa89060,0x8d8462,0xbda274],h:[3.4,4.6],roof:'arch',roofColor:0x6d6a48,cover:'sand',edge:0xa4875a,edgeH:3}},
 {nome:'Ilha Fantasma',caixas:[[5,2],[13,2],[9,5],[2,6],[16,6],[8,8],[10,8],[5,10],[13,10]],
  tema:{rects:[[3,3,2,3],[7,3,5,1],[14,3,2,3],[6,6,2,2],[11,6,2,2],[2,8,3,1],[14,8,3,1]],ground:'#2f5a46',fog:0x3f6f8a,sky:0x6fb4d8,sun:0x9fd8ff,wall:'#8fa6ae',tints:[0x6f8f98,0x9bb3b8,0x55707c],h:[3.2,4.4],roof:'pipes',roofColor:0x2e4a54,cover:'barrel',edge:0x3f5c50,edgeH:3.2}}
];
// primeira metade de cada mapa: 19 x 11 (a outra metade é espelhada pelo jogo)
function grade(m){
  const g=Array.from({length:11},(_,r)=>Array.from({length:19},(_,c)=>!r||!c||c===18?'#':'.'));
  for(const [c,r,w,h] of m.tema.rects)for(let y=r;y<r+h;y++)for(let x=c;x<c+w;x++)g[y][x]='#';
  for(const [c,r] of m.caixas)g[r][c]='C';
  for(const c of[3,5,7,11])g[1][c]='A';
  g[1][16]='H';
  return g.map(l=>l.join(''));
}
function cliente(NOVOS){
const base=HALF_MAPS.length,ids=[];
NOVOS.forEach((m,k)=>{HALF_MAPS.push(m.grade);THEMES[base+k]=m.tema;MAP_NAMES[base+k]=m.nome;ids.push(base+k)});
for(const n of[2,4])if(MM_MAPS[n])MM_MAPS[n].push(...ids);
if(MM_MAPS[1]&&MM_MAPS[1]!==MM_MAPS[2])MM_MAPS[1].push(...ids);
localStorage.removeItem('arena_bag');
const cache={},basico=(k,o)=>cache[k]||(cache[k]=new THREE.MeshBasicMaterial(o));
const brilho=(cor,op=1)=>basico('b'+cor+op,{color:cor,transparent:true,opacity:op,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,fog:false});
const solido=cor=>cache['s'+cor]||(cache['s'+cor]=new THREE.MeshPhongMaterial({color:cor,shininess:30}));
const tela=(k,w,h,fn)=>{if(!cache[k]){const c=document.createElement('canvas');c.width=w;c.height=h;fn(c.getContext('2d'));cache[k]=new THREE.CanvasTexture(c)}return cache[k]};
const placa=(txt,cor)=>basico('p'+txt,{map:tela('t'+txt,256,64,g=>{g.fillStyle='#08080f';g.fillRect(0,0,256,64);g.strokeStyle=cor;g.lineWidth=6;g.strokeRect(4,4,248,56);g.font='900 34px system-ui';g.textAlign='center';g.shadowColor=cor;g.shadowBlur=14;g.fillStyle=cor;g.fillText(txt,128,44)}),fog:false});
function enfeitar(tipo){
  const anima=[],poe=(geo,mat,x,y,z,pai=world)=>{const o=new THREE.Mesh(geo,mat);o.position.set(x,y,z);pai.add(o);return o};
  const LX=W*S/2,LZ=H*S/2,caixa=(w,h,d)=>new THREE.BoxGeometry(w,h,d);
  const particulas=(n,cor,tam,linhas,vx,vy,topo)=>{const v=linhas?2:1,p=new Float32Array(n*v*3),ponto=i=>{const x=rnd(-LX,LX),y=rnd(0,topo),z=rnd(-LZ,LZ);p.set([x,y,z],i*v*3);if(linhas)p.set([x+vx*.02,y+.55,z],i*v*3+3)};
    for(let i=0;i<n;i++)ponto(i);const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p,3));
    const o=linhas?new THREE.LineSegments(g,new THREE.LineBasicMaterial({color:cor,transparent:true,opacity:.45})):new THREE.Points(g,new THREE.PointsMaterial({color:cor,size:tam,transparent:true,opacity:.55,depthWrite:false}));
    o.frustumCulled=false;o.raycast=()=>{};world.add(o);
    anima.push((t,dt)=>{o.visible=!!+cfg.fx;if(!o.visible)return;for(let i=0;i<n*v;i++){p[i*3]+=vx*dt;p[i*3+1]+=vy*dt;if(p[i*3+1]<0)p[i*3+1]+=topo;if(p[i*3]>LX)p[i*3]-=LX*2}g.attributes.position.needsUpdate=true})};
  const poca=(cor,n)=>{for(let i=0,f=0;i<400&&f<n;i++){const x=rnd(-LX+3,LX-3),z=rnd(-LZ+3,LZ-3);if(solid(cellC(x),cellR(z)))continue;f++;
    const a=poe(new THREE.CircleGeometry(rnd(.5,1.2),20),cache['w'+cor]||(cache['w'+cor]=new THREE.MeshPhongMaterial({color:0x10141f,emissive:cor,emissiveIntensity:.18,shininess:160,specular:0xffffff,transparent:true,opacity:.75,depthWrite:false})),x,.012+f*.0004,z);a.rotation.x=-Math.PI/2}};
  if(tipo===0){ // cidade neon
    const nomes=[['BAR 24H','#ff3df0'],['HOTEL','#35e0ff'],['ARENA','#ffd21f'],['MERCADO','#3dff8a'],['NEON','#ff5a3d'],['CLUBE','#9a6bff']];
    tops.forEach((b,i)=>{const [t,cor]=nomes[i%6],x=(wx(b.c0)+wx(b.c1))/2,w=(b.c1-b.c0+1)*S;
      for(const s of[-1,1]){const z=(s<0?wz(b.r0):wz(b.r1))+s*(S/2+.03),p=poe(new THREE.PlaneGeometry(Math.min(3.4,w*.8),.85),placa(t,cor),x,2.75,z);p.rotation.y=s<0?Math.PI:0;
        poe(caixa(w,.07,.07),brilho(cor,.9),x,b.eave-.1,z);
        poe(caixa(Math.min(2.6,w*.6),1.5,.03),solido(0x0b1a2e),x,1.1,z-s*.01)}});
    poca(0x35e0ff,12);poca(0xff3df0,12);particulas(+cfg.q>=3?650:300,0x9fc4ff,0,true,1,-16,12);
    const holo=new THREE.Group();holo.position.set(0,9,0);world.add(holo);
    const corpo=poe(new THREE.IcosahedronGeometry(2,1),new THREE.MeshBasicMaterial({color:0x35e0ff,wireframe:true,transparent:true,opacity:.7,fog:false}),0,0,0,holo);
    const aneis=[2.8,3.4,4].map((r,i)=>poe(new THREE.TorusGeometry(r,.04,6,60),brilho(i%2?0xff3df0:0x35e0ff,.8),0,0,0,holo));
    poe(new THREE.CylinderGeometry(2.4,.3,7.5,24,1,true),brilho(0x35e0ff,.08),0,-4.3,0,holo);
    anima.push(t=>{corpo.rotation.y=t*.5;aneis.forEach((a,i)=>a.rotation.set(Math.PI/2+Math.sin(t+i)*.5,t*(.3+i*.2),0))});
  }else if(tipo===1){ // deserto
    const radares=[],luzes=[];
    for(const [sx,sz] of[[-1,-1],[1,-1],[-1,1],[1,1]]){const x=sx*(LX+3),z=sz*(LZ+3);
      for(const [dx,dz] of[[-1,-1],[1,-1],[-1,1],[1,1]])poe(caixa(.22,7,.22),solido(0x5c5238),x+dx,3.5,z+dz);
      poe(caixa(3,1.4,3),solido(0x7a6b45),x,7.4,z);poe(new THREE.ConeGeometry(2.5,1,4),solido(0x4f4a33),x,8.6,z).rotation.y=Math.PI/4;
      const feixe=new THREE.Group();feixe.position.set(x,7,z);world.add(feixe);const c=poe(new THREE.ConeGeometry(2.2,16,18,1,true),brilho(0xfff2b0,.1),0,0,8,feixe);c.rotation.x=-Math.PI/2;luzes.push([feixe,Math.atan2(-x,-z)])}
    for(const s of[-1,1]){const x=s*(LX+9);
      const h=poe(new THREE.CylinderGeometry(5,5,12,20,1,false,0,Math.PI),solido(0x8b8462),x,0,0);h.rotation.z=Math.PI/2;h.rotation.y=Math.PI/2;
      const r=new THREE.Group();r.position.set(s*(LX+3),5.5,0);world.add(r);poe(new THREE.CylinderGeometry(.18,.3,5.5,8),solido(0x555555),s*(LX+3),2.75,0);
      const prato=poe(new THREE.SphereGeometry(1.8,24,10,0,Math.PI*2,0,1),cache.prato||(cache.prato=new THREE.MeshPhongMaterial({color:0xd8d4c4,side:THREE.DoubleSide})),0,1.6,0,r);prato.rotation.x=-2.1;
      poe(caixa(.08,.08,1.6),solido(0x333333),0,.9,.7,r);radares.push(r)}
    particulas(+cfg.q>=3?700:350,0xf2d9a4,.09,false,6,-.25,4);
    anima.push(t=>{radares.forEach((r,i)=>r.rotation.y=t*(i?-.9:.9));luzes.forEach(([f,a],i)=>{f.rotation.set(.45,a+Math.sin(t*.5+i*1.7)*.8,0,'YXZ')})});
  }else{ // ilha fantasma
    const mar=tela('mar',128,128,g=>{g.fillStyle='#0e6a8f';g.fillRect(0,0,128,128);g.strokeStyle='rgba(190,240,255,.55)';for(let i=0;i<60;i++){g.beginPath();g.arc(Math.random()*128,Math.random()*128,3+Math.random()*12,0,2);g.stroke()}});
    mar.wrapS=mar.wrapT=THREE.RepeatWrapping;mar.repeat.set(24,24);
    const a=poe(new THREE.PlaneGeometry(260,260),cache.agua||(cache.agua=new THREE.MeshPhongMaterial({map:mar,shininess:140,specular:0xbfefff,transparent:true,opacity:.92})),0,-.04,0);
    // mar só fora do mapa: moldura em volta
    a.visible=false;for(const [w,d,x,z] of[[260,100,0,-LZ-56],[260,100,0,LZ+56],[100,LZ*2+12,-LX-56,0],[100,LZ*2+12,LX+56,0]])poe(new THREE.PlaneGeometry(w,d),a.material,x,-.03,z).rotation.x=-Math.PI/2;
    const queda=tela('queda',64,256,g=>{g.fillStyle='rgba(110,200,235,.75)';g.fillRect(0,0,64,256);for(let i=0;i<120;i++){g.fillStyle='rgba(255,255,255,'+Math.random()*.7+')';g.fillRect(Math.random()*64,Math.random()*256,2,10+Math.random()*30)}});
    queda.wrapS=queda.wrapT=THREE.RepeatWrapping;
    for(const [x,z] of[[-LX-6,-LZ*.5],[LX+6,LZ*.5],[0,-LZ-7],[0,LZ+7]]){poe(new THREE.CylinderGeometry(3.5,6,12,7),solido(0x2f4440),x,6,z);
      const q=poe(new THREE.PlaneGeometry(3.4,12),basico('q',{map:queda,transparent:true,side:THREE.DoubleSide}),x-Math.sign(x)*5.2,6,z-(x?0:Math.sign(z)*5.2));q.rotation.y=x?Math.PI/2:0}
    const n=+cfg.q>=3?56:30,tronco=new THREE.InstancedMesh(new THREE.CylinderGeometry(.14,.24,4.5,6),solido(0x5a4330),n),copa=new THREE.InstancedMesh(new THREE.ConeGeometry(2,1.1,7),solido(0x1f7a46),n),o=new THREE.Object3D();
    for(let i=0;i<n;i++){const lado=i%4,k=rnd(-1,1),f=rnd(1.5,5);o.position.set(lado<2?k*(LX+4):(lado===2?-LX-f:LX+f),2.2,lado<2?(lado?-LZ-f:LZ+f):k*(LZ+4));o.rotation.set(rnd(-.1,.1),rnd(0,6),rnd(-.1,.1));o.updateMatrix();tronco.setMatrixAt(i,o.matrix);o.position.y=4.7;o.updateMatrix();copa.setMatrixAt(i,o.matrix)}
    tronco.frustumCulled=copa.frustumCulled=false;world.add(tronco,copa);
    for(const z of[-LZ*.35,LZ*.35]){poe(caixa(W*S,.14,1.6),solido(0x56666e),0,7,z);for(let x=-LX;x<=LX;x+=2.4)for(const d of[-.8,.8])poe(caixa(.08,.9,.08),solido(0x8fa6ae),x,7.5,z+d);
      for(const d of[-.8,.8])poe(caixa(W*S,.08,.08),brilho(0x35b8ff,.9),0,7.95,z+d)}
    const cristal=poe(new THREE.OctahedronGeometry(1.6),brilho(0x35b8ff,.85),0,11,0);
    const orbita=[2.6,3.3].map(r=>poe(new THREE.TorusGeometry(r,.05,6,56),brilho(0x8fe8ff,.7),0,11,0));
    poe(new THREE.CylinderGeometry(.15,1.2,40,16,1,true),brilho(0x35b8ff,.14),0,30,0);
    particulas(220,0xa8f0ff,.12,false,.4,-.35,6);
    anima.push(t=>{cristal.rotation.y=t;cristal.position.y=11+Math.sin(t)*.4;orbita.forEach((r,i)=>r.rotation.set(t*(.5+i*.3),t*.4,0));queda.offset.y=t*.9;mar.offset.set(t*.015,t*.01)});
  }
  let antes=performance.now();const motor=poe(caixa(.01,.01,.01),solido(0),0,-1,0);motor.frustumCulled=false;
  motor.onBeforeRender=()=>{const agora=performance.now(),dt=Math.min(.05,(agora-antes)/1000);antes=agora;for(const f of anima)f(agora/1000,dt)};
}
const construir=buildWorld;
buildWorld=function(...a){const r=construir.apply(this,a);if(mapId>=base)try{enfeitar(mapId-base)}catch(e){console.warn('mapas',e)}return r};
// atalho no menu para conhecer cada mapa no treino contra bots
const menu=document.getElementById('side');
if(menu)NOVOS.forEach((m,k)=>{const b=document.createElement('button');b.textContent='🗺 '+m.nome;b.onclick=()=>{localStorage.setItem('arena_bag',JSON.stringify({bag:[base+k],last:-1}));document.getElementById('train').click()};menu.appendChild(b)});
}
const fs=require('fs'),path=require('path'),ler=fs.readFile;
const dados=NOVOS.map(m=>({nome:m.nome,tema:m.tema,grade:grade(m)}));
fs.readFile=function(p,...args){
  if(path.basename(String(p))!=='index.html')return ler.call(fs,p,...args);
  const cb=args.pop();
  return ler.call(fs,p,...args,(err,data)=>{
    if(err)return cb(err,data);
    const html=data.toString('utf8'),a=html.indexOf('function buildGunModel'),e=a<0?-1:html.indexOf('</script>',a);
    if(e<0){console.error('mapas: NÃO ligado');return cb(null,data)}
    console.log('mapas ligado');
    cb(null,Buffer.from(html.slice(0,e)+'\n;try{('+cliente+')('+JSON.stringify(dados)+')}catch(x){console.warn("mapas",x)}\n'+html.slice(e)));
  });
};
module.exports={dados};
