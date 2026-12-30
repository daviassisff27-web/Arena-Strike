// 3 mapas novos. Carregado com "node -r ./mapas.js": acrescenta os mapas sem mexer nos antigos.
const NOVOS=[
 {nome:'Cidade Neon',caixas:[[9,2],[3,5],[14,5],[9,8],[2,10],[6,10],[12,10],[16,10]],
  tema:{rects:[[2,3,3,2],[7,3,2,3],[12,3,4,2],[2,7,4,2],[11,7,2,2],[15,7,2,2]],ground:'#2b2e38',fog:0x141030,sky:0x1b1446,sun:0x9a8cff,wall:'#6b6f80',tints:[0x4a4e66,0x5b3d6e,0x2f5468,0x555a66],h:[4.2,6.4],roof:'flat',roofColor:0x1d1f2a,cover:'car',edge:0x383b52,edgeH:4}},
 {nome:'Operação Deserto',caixas:[[9,3],[7,5],[11,5],[3,6],[15,6],[4,10],[9,10],[14,10]],
  tema:{rects:[[2,3,4,2],[13,3,4,2],[8,6,3,2],[2,8,2,1],[6,8,1,1],[13,8,2,1]],ground:'#c2a066',fog:0xd9bd8a,sky:0xf0d6a4,sun:0xffe2a8,wall:'#b59c70',tints:[0xa89060,0x8d8462,0xbda274],h:[3.4,4.6],roof:'arch',roofColor:0x6d6a48,cover:'sand',edge:0xa4875a,edgeH:3}},
 {nome:'Ilha Fantasma',caixas:[[5,2],[13,2],[9,5],[2,6],[16,6],[8,8],[10,8],[5,10],[13,10]],
  tema:{rects:[[3,3,2,3],[7,3,5,1],[14,3,2,3],[6,6,2,2],[11,6,2,2],[2,8,3,1],[14,8,3,1]],ground:'#2f5a46',fog:0x3f6f8a,sky:0x6fb4d8,sun:0x9fd8ff,wall:'#8fa6ae',tints:[0x6f8f98,0x9bb3b8,0x55707c],h:[3.2,4.4],roof:'pipes',roofColor:0x2e4a54,cover:'barrel',edge:0x3f5c50,edgeH:3.2}},
 {nome:'Nevasca',caixas:[[9,6],[2,6],[16,6],[9,9],[7,10],[11,10]],
  tema:{rects:[[2,3,3,2],[8,3,3,2],[14,3,3,2],[4,7,2,2],[13,7,2,2]],ground:'#dfe9f2',fog:0xb8cde0,sky:0xa9c4e0,sun:0xe4f0ff,wall:'#9fb0c0',tints:[0x9fb0c0,0x9a8f88,0x6f7d8a],h:[3.2,4],roof:'gable',roofColor:0xf4f8ff,cover:'barrel',edge:0x9fb0c0,edgeH:3.4}},
 {nome:'Subsolo',caixas:[[9,3],[5,8],[13,8],[2,10],[9,10],[16,10]],
  tema:{rects:[[3,3,5,1],[11,3,5,1],[3,6,1,3],[15,6,1,3],[7,6,5,2]],ground:'#3a3638',fog:0x2a0c0e,sky:0x160708,sun:0xff8a80,wall:'#6e5a58',tints:[0x6e5a58,0x9a8f88,0x6f7d8a],h:[3.6,3.6],roof:'flat',roofColor:0x454a55,cover:'car',edge:0x6e5a58,edgeH:3.4}},
 {nome:'Aeroporto 09',caixas:[[4,7],[14,7],[2,8],[16,8],[6,10],[12,10]],
  tema:{rects:[[2,3,6,2],[11,3,6,2],[8,6,3,3]],ground:'#73777d',fog:0xaebfd0,sky:0x8fb6e6,sun:0xfff1d0,wall:'#b9c0c8',tints:[0xb9c0c8,0x9a8f88,0x6f7d8a],h:[4,5.6],roof:'arch',roofColor:0x454a55,cover:'car',edge:0xb9c0c8,edgeH:3.4}},
 {nome:'Tokyo Zero',caixas:[[9,6],[2,8],[16,8],[3,10],[9,10],[15,10]],
  tema:{rects:[[2,3,2,3],[6,3,3,2],[10,3,3,2],[15,3,2,3],[5,7,3,2],[11,7,3,2]],ground:'#23252e',fog:0x1d0f33,sky:0x140b2e,sun:0xff9ad5,wall:'#5a5670',tints:[0x5a5670,0x9a8f88,0x6f7d8a],h:[4.6,6.6],roof:'flat',roofColor:0x454a55,cover:'stall',edge:0x5a5670,edgeH:3.4}},
 {nome:'Fábrica 77',caixas:[[9,5],[8,8],[10,8],[2,8],[16,8],[4,10],[14,10]],
  tema:{rects:[[3,3,3,3],[8,3,3,1],[13,3,3,3],[6,7,1,2],[12,7,1,2]],ground:'#6a6258',fog:0x8a7a68,sky:0xb09a80,sun:0xffd2a0,wall:'#8c6a52',tints:[0x8c6a52,0x9a8f88,0x6f7d8a],h:[4,5],roof:'pipes',roofColor:0x454a55,cover:'barrel',edge:0x8c6a52,edgeH:3.4}},
 {nome:'Parque Sombrio',caixas:[[9,3],[4,6],[14,6],[6,10],[12,10]],
  tema:{rects:[[2,3,2,2],[6,4,2,2],[11,4,2,2],[15,3,2,2],[8,7,3,2],[3,8,2,1],[14,8,2,1]],ground:'#3c4a3a',fog:0x3a3f4f,sky:0x232838,sun:0xb7c4ff,wall:'#6b5560',tints:[0x6b5560,0x9a8f88,0x6f7d8a],h:[3.2,4.4],roof:'gable',roofColor:0x454a55,cover:'stall',edge:0x6b5560,edgeH:3.4}},
 {nome:'Arranha-céu',caixas:[[9,2],[2,7],[16,7],[5,10],[13,10]],
  tema:{rects:[[3,3,4,3],[12,3,4,3],[8,4,3,2],[2,8,2,1],[7,8,5,1],[15,8,2,1]],ground:'#8b9096',fog:0xc7d6e8,sky:0xff9e6b,sun:0xffc59a,wall:'#d7dde5',tints:[0xd7dde5,0x9a8f88,0x6f7d8a],h:[3,4.8],roof:'flat',roofColor:0x454a55,cover:'car',edge:0xd7dde5,edgeH:3.4}},
 {nome:'Templo Perdido',caixas:[[6,6],[12,6],[9,8],[3,10],[9,10],[15,10]],
  tema:{rects:[[4,3,2,2],[8,3,3,3],[13,3,2,2],[2,6,2,2],[15,6,2,2],[6,8,2,1],[11,8,2,1]],ground:'#6d7a48',fog:0xa8c8a0,sky:0x9fd4e8,sun:0xfff0c0,wall:'#a8996f',tints:[0xa8996f,0x9a8f88,0x6f7d8a],h:[3.4,5],roof:'flat',roofColor:0x454a55,cover:'sand',edge:0xa8996f,edgeH:3.4}},
 {nome:'Refinaria',caixas:[[9,5],[2,8],[16,8],[5,9],[13,9],[4,10],[9,10],[14,10]],
  tema:{rects:[[2,3,3,3],[7,3,2,2],[10,3,2,2],[14,3,3,3],[7,7,5,2]],ground:'#7d776d',fog:0xd0a58a,sky:0xf0a070,sun:0xffbf88,wall:'#9a8f84',tints:[0x9a8f84,0x9a8f88,0x6f7d8a],h:[3.6,4.6],roof:'pipes',roofColor:0x454a55,cover:'barrel',edge:0x9a8f84,edgeH:3.4}}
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
for(const lista of new Set(Object.values(MM_MAPS)))lista.push(...ids);
if(!localStorage.getItem('arena_bag12')){localStorage.setItem('arena_bag12','1');try{const s=JSON.parse(localStorage.getItem('arena_bag'));if(s){s.bag=[];localStorage.setItem('arena_bag',JSON.stringify(s))}}catch(e){}}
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
  }else if(tipo===2){ // ilha fantasma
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
  else{
    const luz=(c)=>brilho(c,.9),bx=(w,h,d,m,x,y,z,p)=>poe(caixa(w,h,d),m,x,y,z,p),cil=(a,b,h,m,x,y,z,p)=>poe(new THREE.CylinderGeometry(a,b,h,14),m,x,y,z,p);
    const grupo=(x,y,z)=>{const g=new THREE.Group();g.position.set(x,y,z);world.add(g);return g};
    const volta=(n,dist,fn)=>{for(let i=0;i<n;i++){const a=i/n*Math.PI*2,c=Math.cos(a),q=Math.sin(a),k=1/Math.max(Math.abs(c),Math.abs(q));fn(c*k*(LX+dist),q*k*(LZ+dist),i)}};
    const chuva=(cor,vy,linhas,tam)=>particulas(+cfg.q>=3?600:280,cor,tam,linhas,1.2,vy,11);
    if(tipo===3){chuva(0xffffff,-2.2,false,.13);
      volta(14,22,(x,z,i)=>{const h=14+i%4*4;poe(new THREE.ConeGeometry(12,h,7),solido(0x7d8da0),x,h/2-1,z);poe(new THREE.ConeGeometry(4.6,h*.38,7),solido(0xf4f8ff),x,h*.81-1,z)});
      const aur=[0x3dffb0,0x5ab8ff,0xb06bff].map((c,i)=>poe(new THREE.TorusGeometry(30+i*5,.7,4,80,Math.PI),brilho(c,.3),0,12+i*3,-8));
      anima.push(t=>aur.forEach((a,i)=>{a.rotation.z=Math.sin(t*.2+i)*.15;a.scale.y=1+Math.sin(t*.5+i*2)*.15}))}
    else if(tipo===4){const trem=grupo(0,0,-LZ-4);for(let k=0;k<4;k++){bx(8,3,2.6,solido(0x6b7078),k*8.6,2.6,0,trem);for(let j=-3;j<=3;j+=1.5)bx(1,.9,2.7,luz(0xffe9a0),k*8.6+j,3,0,trem)}
      for(let z=-LZ+4;z<LZ;z+=8){bx(W*S,.3,.5,solido(0x2b2527),0,7.6,z);for(let x=-LX+4;x<LX;x+=9)bx(.9,.12,.3,luz(0xff2a2a),x,7.35,z)}
      particulas(160,0xff8a80,.07,false,.2,-.2,5);anima.push(t=>trem.position.x=(t*14%110)-65)}
    else if(tipo===5){const aviao=(x,y,z,ry)=>{const a=grupo(x,y,z);a.rotation.y=ry;const f=cil(1.2,1.2,12,solido(0xe8ecf2),0,0,0,a);f.rotation.z=Math.PI/2;poe(new THREE.SphereGeometry(1.2,12,10),solido(0xe8ecf2),6,0,0,a);bx(2.6,.2,14,solido(0xc5cbd6),0,-.2,0,a);bx(1.4,2.6,.2,solido(0x2f6fd0),-5.4,1.8,0,a);bx(1.2,.15,5,solido(0xc5cbd6),-5.4,.3,0,a);return a};
      for(const s of[-1,1]){aviao(s*(LX+9),2,-LZ*.4,s>0?2:1);aviao(s*(LX+9),2,LZ*.5,s>0?4:-.8)}
      const voa=aviao(0,22,0,0);cil(1,1.6,14,solido(0xb9c0c8),0,7,-LZ-8);bx(4,2,4,luz(0x7fd8ff),0,15,-LZ-8);const farol=grupo(0,17,-LZ-8);bx(10,.2,.3,brilho(0xfff2b0,.6),0,0,0,farol);
      anima.push(t=>{voa.position.x=(t*9%160)-80;farol.rotation.y=t*2})}
    else if(tipo===6){chuva(0xaab8ff,-16,true,0);poca(0xff3df0,14);poca(0x35e0ff,10);
      const txt=[['東京','#ff3df0'],['ラーメン','#ffd21f'],['ZERO','#35e0ff'],['ホテル','#3dff8a']];
      tops.forEach((b,i)=>{const [a,c]=txt[i%4],x=wx(b.c0)-S/2-.05,z=(wz(b.r0)+wz(b.r1))/2,p=poe(new THREE.PlaneGeometry(2.6,.75),placa(a,c),x,3,z);p.rotation.y=-Math.PI/2;bx(.08,b.eave,.08,luz(i%2?0xff3df0:0x35e0ff),x,b.eave/2,wz(b.r1)+S/2)});
      for(const z of[-LZ-2,LZ+2]){for(const x of[-4,4])cil(.45,.55,9,solido(0xc62828),x,4.5,z);bx(12,.8,1,solido(0xc62828),0,9.2,z);bx(10,.4,.6,solido(0x222222),0,7.8,z)}
      const peixes=[0,1].map(i=>{const g=grupo(0,10,0),c=poe(new THREE.SphereGeometry(1,16,10),brilho(i?0xffffff:0xff6a2a,.6),0,0,0,g);c.scale.set(.6,.5,2);poe(new THREE.ConeGeometry(.8,1.4,4),brilho(0xff6a2a,.6),0,0,-2.4,g).rotation.x=Math.PI/2;return g});
      anima.push(t=>peixes.forEach((g,i)=>{const a=t*.5+i*Math.PI;g.position.set(Math.sin(a)*8,10+Math.sin(t*2+i),Math.cos(a)*8);g.rotation.y=a+Math.PI/2}))}
    else if(tipo===7){const puffs=[];volta(6,7,(x,z)=>{cil(1.2,1.6,13,solido(0x7a4a3a),x,6.5,z);for(let i=0;i<4;i++){const p=poe(new THREE.SphereGeometry(1,10,8),cache.vapor||(cache.vapor=new THREE.MeshBasicMaterial({color:0xddd6cc,transparent:true,opacity:.28,depthWrite:false})),x,13,z);puffs.push([p,i/4])}});
      const eng=[-1,1].map(s=>{const g=grupo(s*(LX+1.5),6,0);g.rotation.y=Math.PI/2;poe(new THREE.TorusGeometry(3,.45,8,32),solido(0xb0782f),0,0,0,g);for(let i=0;i<12;i++){const a=i*Math.PI/6;bx(.6,1,.6,solido(0xb0782f),Math.cos(a)*3.6,Math.sin(a)*3.6,0,g).rotation.z=a-Math.PI/2}for(let i=0;i<3;i++)bx(6,.35,.35,solido(0x8a5a24),0,0,0,g).rotation.z=i*Math.PI/3;return g});
      for(const x of[-LX*.6,0,LX*.6])cil(.35,.35,H*S,solido(0x9a5236),x,7.2,0).rotation.x=Math.PI/2;
      anima.push(t=>{eng.forEach((g,i)=>g.rotation.z=t*(i?-.5:.5));for(const [p,f] of puffs){const k=(t*.25+f)%1;p.position.y=13+k*7;p.scale.setScalar(.8+k*2.2)}})}
    else if(tipo===8){const roda=grupo(0,13,-LZ-10),cab=[];poe(new THREE.TorusGeometry(11,.25,8,64),luz(0xff4a8a),0,0,0,roda);for(let i=0;i<8;i++)bx(22,.15,.15,solido(0x55586a),0,0,0,roda).rotation.z=i*Math.PI/8;
      for(let i=0;i<10;i++){const c=bx(1.6,1.4,1.2,solido([0xc0392b,0xf1c40f,0x2980b9][i%3]),0,0,0,roda);cab.push(c)}
      for(const x of[-5,5])cil(.3,.3,15,solido(0x55586a),x,6,-LZ-10).rotation.z=x*.07;
      const lamp=[];for(const z of[-LZ*.4,LZ*.4])for(let x=-LX;x<=LX;x+=2)lamp.push(poe(new THREE.SphereGeometry(.12,8,6),luz([0xffd21f,0xff4a8a,0x4affd0][lamp.length%3]),x,6.6+Math.sin(x)*.25,z));
      particulas(180,0xc8d0ff,.16,false,.5,-.08,3);
      anima.push(t=>{roda.rotation.z=t*.15;cab.forEach((c,i)=>{const a=i*Math.PI/5;c.position.set(Math.cos(a)*11,Math.sin(a)*11,0);c.rotation.z=-roda.rotation.z});lamp.forEach((l,i)=>l.visible=Math.sin(t*4+i)>-.7)})}
    else if(tipo===9){volta(26,16,(x,z,i)=>{const h=8+i*7%19;bx(6,h,6,solido(i%2?0x4a5a74:0x63708a),x,h/2-4,z);for(let y=1;y<h-5;y+=2.4)bx(6.1,.35,6.1,brilho(0xffd9a0,.35),x,y,z)});
      const anel=poe(new THREE.RingGeometry(3.4,3.8,48),luz(0xffd21f),0,.02,0);anel.rotation.x=-Math.PI/2;for(const [w,d,x] of[[.4,3,-1],[.4,3,1],[2,.4,0]])bx(w,.02,d,luz(0xffffff),x,.02,0);
      const heli=grupo(0,14,0),corpo=poe(new THREE.SphereGeometry(1.3,14,10),solido(0x27303d),0,0,0,heli);corpo.scale.z=1.6;bx(.35,.35,3.6,solido(0x27303d),0,.2,-3,heli);const pa=bx(9,.08,.3,solido(0x111111),0,1.5,0,heli);
      anima.push(t=>{const a=t*.25;heli.position.set(Math.sin(a)*(LX+7),14,Math.cos(a)*(LZ+7));heli.rotation.y=a+Math.PI/2;pa.rotation.y=t*25})}
    else if(tipo===10){for(const z of[-LZ-12,LZ+12])for(let i=0;i<5;i++)bx(20-i*3.6,2.2,14-i*2.4,solido(i%2?0x8d7f58:0xa8996f),0,1.1+i*2.2,z);
      const agua=brilho(0x8fdcff,.5),gotas=[];for(const x of[-LX-4,LX+4]){bx(3,13,7,solido(0x55683e),x,6.5,0);bx(.2,12,3.4,agua,x-Math.sign(x)*1.7,6,0);for(let i=0;i<14;i++)gotas.push([bx(.25,.7,.25,luz(0xffffff),x-Math.sign(x)*1.85,0,rnd(-1.6,1.6)),Math.random()])}
      volta(30,4,(x,z,i)=>{cil(.2,.3,4,solido(0x5a4330),x,2,z);poe(new THREE.SphereGeometry(1.5+i%3*.4,8,6),solido(i%2?0x2e7d32:0x43913c),x,4.6,z)});
      const idolo=poe(new THREE.OctahedronGeometry(1.4),luz(0x7dff9a),0,10,0),pedras=Array.from({length:6},()=>bx(.8,.8,.8,solido(0x8d7f58),0,10,0));
      particulas(150,0xd8ff8a,.11,false,.3,-.2,5);
      anima.push(t=>{idolo.rotation.y=t;pedras.forEach((p,i)=>{const a=t*.5+i;p.position.set(Math.cos(a)*3.2,10+Math.sin(t+i),Math.sin(a)*3.2);p.rotation.set(t,a,0)});for(const [g,f] of gotas)g.position.y=12-((t*.8+f)%1)*12})}
    else{for(const s of[-1,1])for(const z of[-LZ*.55,0,LZ*.55]){cil(3.4,3.4,6,solido(0xd5d0c4),s*(LX+6),3,z);cil(3.45,3.45,.5,solido(0xc0392b),s*(LX+6),4.6,z)}
      const guindastes=[-1,1].map(s=>{cil(.5,.7,16,solido(0xe0a020),0,8,s*(LZ+6));const g=grupo(0,16,s*(LZ+6));bx(18,.6,.6,solido(0xe0a020),5,0,0,g);bx(.08,6,.08,solido(0x222222),12,-3,0,g);bx(3,1.6,1.6,solido(0x2f6fd0),12,-6.6,0,g);return g});
      cil(.35,.5,14,solido(0x666666),-LX-3,7,-LZ-3);const chama=[0xffd21f,0xff6a00].map((c,i)=>poe(new THREE.ConeGeometry(1.1-i*.4,3,10),luz(c),-LX-3,15.4,-LZ-3));
      particulas(200,0xffc08a,.06,false,1.5,-.15,5);
      anima.push(t=>{guindastes.forEach((g,i)=>g.rotation.y=Math.sin(t*.15+i*3)*.9+(i?1.57:-1.57));chama.forEach((c,i)=>c.scale.y=1+Math.sin(t*13+i*2)*.25)})}
  }
  let antes=performance.now();const motor=poe(caixa(.01,.01,.01),solido(0),0,-1,0);motor.frustumCulled=false;
  motor.onBeforeRender=()=>{const agora=performance.now(),dt=Math.min(.05,(agora-antes)/1000);antes=agora;for(const f of anima)f(agora/1000,dt)};
}
const construir=buildWorld;
buildWorld=function(...a){const r=construir.apply(this,a);if(mapId>=base)try{enfeitar(mapId-base)}catch(e){console.warn('mapas',e)}return r};
// atalho no menu para conhecer cada mapa no treino contra bots
const menu=document.getElementById('side');
if(menu){const b=document.createElement('button');b.textContent='🗺 MAPAS NOVOS';b.onclick=()=>{
  const t=document.createElement('div');t.style.cssText='position:fixed;inset:0;z-index:90;overflow:auto;touch-action:pan-y;background:#080c18f4;padding:14px;display:grid;grid-template-columns:repeat(3,1fr);gap:8px;align-content:start';
  [...NOVOS,null].forEach((m,k)=>{const x=document.createElement('button');x.textContent=m?m.nome:'✕ Voltar';x.style.cssText='min-height:48px;border:1px solid #d4af37;border-radius:8px;background:#141a2e;color:#fff;font:800 13px system-ui';
    x.onclick=()=>{t.remove();if(!m)return;localStorage.setItem('arena_bag',JSON.stringify({bag:[base+k],last:-1}));document.getElementById('train').click()};t.appendChild(x)});
  document.body.appendChild(t)};menu.appendChild(b)}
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
// servidor: libera os mapas novos nas salas online (antes só aceitava 0 a 5)
const lerSync=fs.readFileSync;
fs.readFileSync=function(p,...a){const r=lerSync.call(fs,p,...a);
  if(path.basename(String(p))!=='Server.js'||typeof r!=='string')return r;
  const alvo='[0, 1, 2, 3, 4, 5].filter';
  if(!r.includes(alvo)){console.error('mapas: online NÃO liberado');return r}
  console.log('mapas online liberados');return r.replace('maps: /^[0-5]$/.test(k)','maps: /^([0-9]|1[0-7])$/.test(k)').replace(alvo,'[...Array('+(6+NOVOS.length)+').keys()].filter')};
module.exports={dados};
