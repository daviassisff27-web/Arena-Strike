// FAVELA 2.0. Carregado com "node -r ./favela.js": acrescenta o mapa sem mexer nos outros.
function planta(){
  let s=20261231;const rnd=()=>(s=(s*48271)%2147483647)/2147483647,W=79,HM=40,H=81;
  const g=Array.from({length:HM},(_,r)=>Array.from({length:W},(_,c)=>!r||!c||c===W-1?'#':'.'));
  const casas=[],escadas=[],quadras=[],ruas=[2];
  // colunas de quarteirões, com avenida larga no meio
  const colunas=[[3,7],[10,14],[17,20],[23,27],[30,35],[43,48],[51,55],[58,61],[64,68],[71,75]];
  for(const [,c1] of colunas)ruas.push(c1+1);
  const linhas=[[3,5],[7,9],[12,15],[17,19],[22,24],[26,28],[31,33],[35,37]];
  linhas.forEach(([r0,r1],li)=>colunas.forEach(([c0,c1],ci)=>{
    if((li===2&&ci===1)||(li===6&&ci===7)){quadras.push([(c0+c1)/2,(r0+r1)/2]);return} // quadras de futebol
    const morro=Math.abs((c0+c1)/2-39)/39;   // nas laterais o morro sobe
    let c=c0;while(c<=c1){const sobra=c1-c+1,w=sobra<=3?sobra:2,baixa=rnd()<.3;
      const h=baixa?3:[3,5.4,5.4,7.8][rnd()*3|0]+(morro>.55&&rnd()<.6?2.6:0);
      casas.push({c,r:r0,w,h:r1-r0+1,alt:h,cor:rnd()*12|0,tij:rnd()<.38,loja:rnd()<.16?rnd()*6|0:-1});
      c+=w;if(c<c1-1&&rnd()<.3)c++} // beco
  }));
  for(const o of casas)for(let y=o.r;y<o.r+o.h;y++)for(let x=o.c;x<o.c+o.w;x++)g[y][x]='#';
  // escadarias nas ruas de duas faixas, para subir nas lajes
  for(const o of casas)if(o.alt===3&&o.w>=2&&[12,22,31].includes(o.r))escadas.push({c:o.c,r:o.r-1,dir:1});
  // caixas d'água no chão só em espaço aberto, para não fechar passagem
  const aberto=(c,r)=>[-1,0,1].every(a=>[-1,0,1].every(b=>g[r+a]?.[c+b]==='.'));
  for(let n=0,t=0;n<70&&t<4000;t++){const c=2+rnd()*(W-4)|0,r=2+rnd()*(HM-4)|0;if(aberto(c,r)&&!escadas.some(e=>Math.abs(e.r-r)<2&&c>e.c-2&&c<e.c+3)){g[r][c]='C';n++}}
  for(const c of[9,22,37,41,57,70])g[1][c]='A';
  g[1][76]='H';g[20][1]='H';g[20][39]='H';
  const meio=Array.from({length:W},(_,c)=>!c||c===W-1?'#':'.');for(const c of[5,16,29,39,50,62,73])meio[c]='C';
  g.push(meio);
  return {W,H,grade:g.map(l=>l.join('')),casas,escadas,quadras,ruas};
}
function cliente(P){
const ID=HALF_MAPS.length;HALF_MAPS.push(P.grade);MAP_NAMES[ID]='Favela 2.0';
for(const l of new Set(Object.values(MM_MAPS)))l.push(ID);
const S2=S,todas=P.casas.concat(P.casas.map(o=>({...o,c:P.W-o.c-o.w,r:P.H-o.r-o.h,cor:(o.cor+5)%12})));
const escadas=P.escadas.concat(P.escadas.map(e=>({c:P.W-2-e.c,r:P.H-1-e.r,dir:-1})));
const degrau=(x,z)=>{const c=cellC(x),r=cellR(z);for(const e of escadas)if(e.r===r&&(c===e.c||c===e.c+1)){const k=clamp((x-(wx(e.c)-S2/2))/(S2*2),0,1);return 3*(e.dir>0?k:1-k)}return -1};
const chao=floorAt;floorAt=function(x,z,y){if(mapId===ID){const h=degrau(x,z);if(h>=0)return y>=h-.45?h:0}return chao.apply(this,arguments)};
const bate=collide;collide=function(pos,rad,y=0){const r=bate.apply(this,arguments);
  if(mapId===ID){const c0=cellC(pos.x),r0=cellR(pos.z);for(const e of escadas){if(Math.abs(e.r-r0)>1||c0<e.c-1||c0>e.c+2)continue;
    const h=degrau(clamp(pos.x,wx(e.c)-S2/2+.01,wx(e.c+1)+S2/2-.01),wz(e.r));if(y>=h-.45)continue;
    const cx=wx(e.c)+S2/2,dx=pos.x-cx,dz=pos.z-wz(e.r),ox=S2+rad-Math.abs(dx),oz=S2/2+rad-Math.abs(dz);if(ox>0&&oz>0){if(ox<oz)pos.x+=Math.sign(dx||1)*ox;else pos.z+=Math.sign(dz||1)*oz}}}
  return r};
const cache={};
function tex(k,w,h,fn,rx=1,ry=1){if(!cache[k]){const c=document.createElement('canvas');c.width=w;c.height=h;fn(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rx,ry);cache[k]=t}return cache[k]}
const R=(a,b)=>a+Math.random()*(b-a);
const sujeira=(g,w,h,n)=>{for(let i=0;i<n;i++){g.fillStyle=`rgba(${Math.random()<.5?'0,0,0':'255,255,255'},${R(.03,.14)})`;g.fillRect(R(0,w),R(0,h),R(1,5),R(1,9))}};
const CORES=[0xe8486a,0x2f8fd8,0xf2b01e,0x36b37e,0xa14fd0,0xf06a2a,0x23b8c4,0xe9e2d0,0xd93a3a,0x7ac043,0xf58fb0,0x5a6fd6];
function montar(floor){
  const w=world,o=new THREE.Object3D(),cor=new THREE.Color(),alta=+cfg.q>2,LX=W*S/2,LZ=H*S/2;
  scene.fog.color.set(0xbfd3e6);sky.material.color.set(0x8fc4f2);sun.color.set(0xffd9a0);
  floor.material=new THREE.MeshStandardMaterial({roughness:.82,metalness:.05,map:tex('chao',256,256,(g,a,b)=>{g.fillStyle='#77736c';g.fillRect(0,0,a,b);sujeira(g,a,b,2600);g.strokeStyle='#4d4a46';g.lineWidth=2;for(let i=0;i<8;i++){let x=R(0,a),y=R(0,b);g.beginPath();g.moveTo(x,y);for(let j=0;j<5;j++)g.lineTo(x+=R(-25,25),y+=R(-25,25));g.stroke()}},W/2,H/2)});
  const reboco=tex('reboco',128,128,(g,a,b)=>{g.fillStyle='#e9e6e0';g.fillRect(0,0,a,b);sujeira(g,a,b,700);const q=g.createLinearGradient(0,90,0,128);q.addColorStop(0,'rgba(60,45,30,0)');q.addColorStop(1,'rgba(60,45,30,.4)');g.fillStyle=q;g.fillRect(0,0,a,b)});
  const tijolo=tex('tijolo',128,128,(g,a,b)=>{g.fillStyle='#b9ad9c';g.fillRect(0,0,a,b);for(let y=0;y<b;y+=14)for(let x=(y/14%2)*-14;x<a;x+=28){g.fillStyle=`hsl(${R(12,22)},${R(55,70)}%,${R(40,52)}%)`;g.fillRect(x+1,y+1,26,12)}sujeira(g,a,b,250)},2,2);
  const std=(p)=>new THREE.MeshStandardMaterial(Object.assign({roughness:.85},p)),basic=p=>new THREE.MeshBasicMaterial(p);
  const M={reboco:std({map:reboco}),tijolo:std({map:tijolo}),concreto:std({color:0x9b968d,map:reboco}),janela:std({color:0x2a4a66,metalness:.8,roughness:.15}),madeira:std({color:0x7a4a28}),
    moldura:std({color:0xf2efe8}),telha:std({color:0x9aa3ab,metalness:.7,roughness:.35}),caixa:std({color:0x1763c6,metalness:.2,roughness:.3}),ferro:std({color:0x30343a,metalness:.7}),verde:std({color:0x2f8a3a,flatShading:true}),roupa:std({side:THREE.DoubleSide}),luz:basic({color:0xffe6a8})};
  const cubo=new THREE.BoxGeometry(1,1,1),cil=new THREE.CylinderGeometry(.5,.45,1,12),bola=new THREE.IcosahedronGeometry(.5,1);
  // lotes por setor: o que está fora da câmera não é desenhado, e os detalhes distantes são escondidos (LOD)
  const lotes=new Map(),detalhes=[];
  const poe=(mat,x,y,z,sx,sy,sz,{geo=cubo,cor:c=0xffffff,tiro=false,longe=false,ry=0,rz=0}={})=>{const sx0=Math.floor((x+208)/32),sz0=Math.floor((z+208)/32),k=mat+'|'+geo.uuid+'|'+sx0+'|'+sz0+'|'+tiro+longe;
    let l=lotes.get(k);if(!l)lotes.set(k,l={mat,geo,tiro,longe,sx:sx0*32-192,sz:sz0*32-192,i:[]});l.i.push([x,y,z,sx,sy,sz,c,ry,rz])};
  const placas=['MERCADINHO','OFICINA','AÇAÍ DO ZÉ','PADARIA','BAR DA LU','LAN HOUSE'];
  const plano=(mapa,x,y,z,pw,ph,ry,extra)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(pw,ph),basic(Object.assign({map:mapa},extra)));m.position.set(x,y,z);m.rotation.y=ry;w.add(m);return m};
  todas.forEach((h,n)=>{const cw=h.w*S,cd=h.h*S,x=wx(h.c)+(cw-S)/2,z=wz(h.r)+(cd-S)/2,a=h.alt;
    tops.push({c0:h.c,c1:h.c+h.w-1,r0:h.r,r1:h.r+h.h-1,eave:a,z,top:()=>a});
    poe(h.tij?'tijolo':'reboco',x,a/2,z,cw,a,cd,{cor:h.tij?0xffffff:CORES[h.cor],tiro:true});
    poe('concreto',x,a-.06,z,cw+.14,.14,cd+.14,{tiro:true});
    const faces=[[0,cd/2,cw,0],[0,-cd/2,cw,Math.PI],[cw/2,0,cd,Math.PI/2],[-cw/2,0,cd,-Math.PI/2]];
    faces.forEach(([fx,fz,lado,ry],f)=>{const nx=Math.sin(ry),nz=Math.cos(ry),vx=Math.cos(ry),vz=-Math.sin(ry),vaos=Math.max(1,lado/2.4|0);
      for(let andar=0;andar*2.6+2.6<=a+.1;andar++)for(let j=0;j<vaos;j++){const d=-lado/2+(j+.5)*lado/vaos,px=x+fx+vx*d,pz=z+fz+vz*d,y=andar*2.6+1.55,v=(n*7+f*3+andar*5+j)%9;
        if(!andar&&v<3){poe(v===2?'ferro':'madeira',px+nx*.03,1.05,pz+nz*.03,.95,2.1,.06,{ry,longe:true});continue}
        if(v===8)continue;
        poe('moldura',px+nx*.02,y,pz+nz*.02,1.02,1.02,.06,{ry,longe:true});poe('janela',px+nx*.05,y,pz+nz*.05,.86,.86,.05,{ry,longe:true});poe(v%2?'ferro':'moldura',px+nx*.09,y,pz+nz*.09,.05,.88,.02,{ry,longe:true});
        if(andar&&v===4)poe('concreto',px+nx*.3,y-.62,pz+nz*.3,1.4,.1,.6,{ry,longe:true});
        if(andar&&v===5){poe('ferro',px+nx*.35,y+.1,pz+nz*.35,1.6,.03,.03,{ry,longe:true});for(let q=0;q<3;q++)poe('roupa',px+nx*.36+vx*(q-1)*.45,y-.2,pz+nz*.36+vz*(q-1)*.45,.34,.55,.02,{ry,cor:CORES[(n+q*4)%12],longe:true})}}
    });
    if(h.loja>=0){const t=placas[h.loja];plano(tex('loja'+h.loja,256,64,g=>{g.fillStyle='#'+CORES[h.loja*2].toString(16).padStart(6,'0');g.fillRect(0,0,256,64);g.fillStyle='#fff';g.font='900 30px system-ui';g.textAlign='center';g.fillText(t,128,43)}),x,2.35,z+cd/2+.14,Math.min(cw-.3,3.4),.75,0);
      poe('telha',x,2.82,z+cd/2+.45,Math.min(cw,3.6),.07,.9,{longe:true})}
    if(n%9===3){const t=['PAZ NA QUEBRADA','FAVELA VIVE','BRASIL','É NÓIS'][n%4];plano(tex('graf'+n%4,256,128,g=>{for(let i=0;i<26;i++){g.fillStyle=`hsla(${R(0,360)},85%,55%,.75)`;g.beginPath();g.arc(R(20,236),R(20,108),R(8,30),0,7);g.fill()}g.font='italic 900 '+(t.length>8?26:52)+'px system-ui';g.textAlign='center';g.lineWidth=7;g.strokeStyle='#111';g.strokeText(t,128,78);g.fillStyle='#fff';g.fillText(t,128,78)}),x,1.25,z-cd/2-.08,Math.min(cw-.2,4),1.9,Math.PI,{transparent:true})}
    if(a>3){ // lajes altas: telha ondulada ou caixa d'água
      if(n%3===0){for(let q=-cw/2+.25;q<cw/2;q+=.5)poe('telha',x+q,a+.55,z,.3,.06,cd+.5,{longe:true,rz:.06});poe('ferro',x,a+.25,z,cw*.9,.5,.1,{longe:true})}
      if(n%3!==0){poe('caixa',x+R(-.6,.6),a+.6,z+R(-.6,.6),1.2,1,1.2,{geo:cil,tiro:true});poe('ferro',x,a+.9,z-cd*.3,.05,1.8,.05,{longe:true});poe('moldura',x,a+1.8,z-cd*.3,.7,.7,.1,{geo:cil,longe:true,rz:.9})}}
    else{poe('caixa',x+cw*.28,a+.4,z-cd*.3,.8,.7,.8,{geo:cil,tiro:true});for(let q=0;q<3;q++){poe('madeira',x-cw*.35+q*.4,a+.14,z-cd*.38,.24,.26,.24,{geo:cil,longe:true});poe('verde',x-cw*.35+q*.4,a+.44,z-cd*.38,.4,.45,.4,{geo:bola,longe:true})}}
  });
  // escadarias coloridas de concreto
  for(const e of escadas)for(let i=0;i<14;i++){const k=(i+.5)/14,alt=3*(e.dir>0?k:1-k),px=wx(e.c)-S/2+k*S*2;poe('reboco',px,alt/2,wz(e.r),S*2/14+.01,alt,S,{cor:CORES[i%12],tiro:true})}
  MAP.forEach((l,r)=>[...l].forEach((t,c)=>{if(t==='C'){poe('caixa',wx(c),.62,wz(r),1.55,1.25,1.55,{geo:cil,cor:(c+r)%2?0xffffff:0xffc080,tiro:true});poe('ferro',wx(c),1.27,wz(r),1,.05,1,{geo:cil})}
    else if(t==='#'&&(!c||!r||c===W-1||r===H-1))poe('tijolo',wx(c),2.3,wz(r),S,4.6,S,{tiro:true})}));
  // postes, fiação e bandeiras
  const fios=[];for(const c of P.ruas)for(let r=3;r<H-2;r+=6){const x=wx(c)+1,z=wz(r)+1;poe('concreto',x,3.3,z,.18,6.6,.18,{geo:cil,tiro:true});poe('ferro',x,6.3,z,1.1,.07,.07);poe('luz',x+.45,6.15,z,.3,.14,.2,{longe:true});
    if(r+6<H-2)for(const d of[-.45,0,.45]){let px=x+d,py=6.35,pz=z;for(let k=1;k<=6;k++){const nz=z+k*6*S/6,ny=6.35-Math.sin(k/6*Math.PI)*(.6+Math.abs(d));fios.push(px,py,pz,x+d,ny,nz);py=ny;pz=nz}}}
  const gf=new THREE.BufferGeometry();gf.setAttribute('position',new THREE.Float32BufferAttribute(fios,3));const lf=new THREE.LineSegments(gf,new THREE.LineBasicMaterial({color:0x15181c}));w.add(lf);
  const flag=tex('brasil',256,180,g=>{g.fillStyle='#0a9b45';g.fillRect(0,0,256,180);g.fillStyle='#ffd21f';g.beginPath();g.moveTo(20,90);g.lineTo(128,18);g.lineTo(236,90);g.lineTo(128,162);g.fill();g.fillStyle='#15317e';g.beginPath();g.arc(128,90,42,0,7);g.fill();g.strokeStyle='#fff';g.lineWidth=7;g.beginPath();g.arc(128,150,72,-2.15,-.98);g.stroke()});
  for(const [x,z,ry] of[[-LX+S+.06,0,Math.PI/2],[LX-S-.06,0,-Math.PI/2],[0,-LZ+S+.06,0]])plano(flag,x,3,z,4.6,3.2,ry);
  // quadras de futebol
  for(const [qc,qr,s] of P.quadras.flatMap(([c,r])=>[[c,r,1],[c,r,-1]])){const x=wx(qc),z=wz(qr),px=s>0?x:-x,pz=s>0?z:-z,q=plano(tex('quadra',320,256,g=>{g.fillStyle='#2f7a4a';g.fillRect(0,0,320,256);g.fillStyle='#c8892e';g.fillRect(0,0,70,256);g.fillRect(250,0,70,256);g.strokeStyle='#fff';g.lineWidth=5;g.strokeRect(8,8,304,240);g.beginPath();g.moveTo(160,8);g.lineTo(160,248);g.arc(160,128,42,Math.PI/2,Math.PI*2.5);g.stroke();g.strokeRect(8,68,52,120);g.strokeRect(260,68,52,120);sujeira(g,320,256,900)}),px,.015,pz,5*S,4*S,0);q.rotation.set(-Math.PI/2,0,0);
    for(const l of[-1,1]){const gx=px+l*(2.5*S-.25);for(const d of[-1.5,1.5])poe('moldura',gx,1.05,pz+d,.1,2.1,.1,{tiro:true});poe('moldura',gx,2.1,pz,.1,.1,3.1,{tiro:true})}}
  // palmeiras e canteiros junto ao muro
  for(let r=4;r<H-3;r+=5)for(const c of[1,W-2]){const x=wx(c)+(c===1?-.85:.85),z=wz(r);poe('madeira',x,2.6,z,.24,5.2,.24,{geo:cil,tiro:true});for(let k=0;k<6;k++){const a=k*1.05;poe('verde',x+Math.cos(a)*.9,5.1,z+Math.sin(a)*.9,1.9,.12,.45,{ry:-a,rz:-.25})}poe('verde',x,.3,z+1,.8,.7,.8,{geo:bola})}
  // o morro em volta: centenas de casas ao fundo e montanhas
  const base=Math.max(LX,LZ),n=alta?900:500;for(let i=0;i<n;i++){const a=i*2.399,d=base*1.18+(i%9)*4.2+R(0,3),x=Math.cos(a)*d*(LX/base+.08),z=Math.sin(a)*d*(LZ/base+.08),y=(i%9)*2.6,hh=R(2.4,5);
    if(Math.abs(x)<LX+3&&Math.abs(z)<LZ+3)continue;poe(i%3?'reboco':'tijolo',x,y+hh/2-1,z,R(2.4,4.5),hh,R(2.4,4.5),{cor:i%3?CORES[i%12]:0xffffff,ry:R(0,.6)});poe('concreto',x,(y-1)/2,z,4.6,Math.max(.2,y),4.6);if(i%4===0)poe('caixa',x,y+hh-.6,z,1,.8,1,{geo:cil,longe:true})}
  for(let i=0;i<9;i++){const a=i/9*6.28,m=new THREE.Mesh(new THREE.ConeGeometry(base*R(.6,1),base*R(.6,1.1),9),std({color:0x3c6b46,flatShading:true}));m.position.set(Math.cos(a)*base*2.6,10,Math.sin(a)*base*2.6);w.add(m)}
  for(const l of lotes.values()){const m=new THREE.InstancedMesh(l.geo.clone(),M[l.mat],l.i.length);l.i.forEach(([x,y,z,sx,sy,sz,c,ry,rz],i)=>{o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.rotation.set(0,ry,rz);o.updateMatrix();m.setMatrixAt(i,o.matrix);m.setColorAt(i,cor.set(c))});
    // caixa envolvente do setor, para o culling funcionar com instâncias
    let raio=0;for(const [x,y,z,sx,sy,sz] of l.i)raio=Math.max(raio,Math.hypot(x-l.sx,y,z-l.sz)+Math.hypot(sx,sy,sz));
    m.geometry.boundingSphere=new THREE.Sphere(new THREE.Vector3(l.sx,0,l.sz),raio);
    const intern=m.raycast;m.raycast=function(rc,out){const s=this.geometry.boundingSphere;this.geometry.boundingSphere=null;intern.call(this,rc,out);this.geometry.boundingSphere=s};
     m.frustumCulled=true;m.matrixWorld.identity();m.castShadow=m.receiveShadow=alta;w.add(m);if(l.tiro)solids.push(m);if(l.longe)detalhes.push([m,l.sx,l.sz])}
  let sx=1e9,sz=1e9;const longe=alta?62:42,lod=()=>{if(world!==w)return;const p=rig.position;if(alta&&Math.hypot(p.x-sx,p.z-sz)>10){sx=p.x;sz=p.z;sun.position.set(sx+8,17,sz+10);sun.target.position.set(sx,0,sz);sun.target.updateMatrixWorld();renderer.shadowMap.needsUpdate=true}for(const [m,x,z] of detalhes)m.visible=Math.hypot(x-rig.position.x,z-rig.position.z)<longe;setTimeout(lod,300)};lod();
}
const novo=mapaNovo;mapaNovo=function(k,floor){if(k+6===ID)return montar(floor);return novo.apply(this,arguments)};
const construir=buildWorld;buildWorld=function(...a){sun.target.position.set(0,0,0);sun.target.updateMatrixWorld();const r=construir.apply(this,a);
  // degraus marcados depois de montar: os bots desviam e o jogador sobe
  if(mapId===ID){const m=MAP.map(l=>[...l]);for(const e of escadas){m[e.r][e.c]='u';m[e.r][e.c+1]='u'}MAP=m.map(l=>l.join(''))}return r};
const lista=document.querySelector('.seg.maps');
const menu=document.getElementById('side')||document.querySelector('nav.right');
if(menu){const b=document.createElement('button');b.className='big red';b.textContent='FAVELA 2.0';b.onclick=()=>{localStorage.setItem('arena_bag',JSON.stringify({bag:[ID],last:-1}));document.getElementById('train').click()};menu.prepend(b)}
}
const fs=require('fs'),path=require('path'),ler=fs.readFile,lerSync=fs.readFileSync;
fs.readFile=function(p,...args){
  if(path.basename(String(p))!=='index.html')return ler.call(fs,p,...args);
  const cb=args.pop();
  return ler.call(fs,p,...args,(err,data)=>{if(err)return cb(err,data);
    const html=data.toString('utf8'),a=html.indexOf('function buildGunModel'),e=a<0?-1:html.indexOf('</script>',a);
    if(e<0){console.error('favela: NÃO ligada');return cb(null,data)}
    console.log('favela ligada');
    cb(null,Buffer.from(html.slice(0,e)+'\n;try{('+cliente+')('+JSON.stringify(planta())+')}catch(x){console.warn("favela",x)}\n'+html.slice(e)))});
};
fs.readFileSync=function(p,...a){const r=lerSync.call(fs,p,...a);
  if(path.basename(String(p))!=='Server.js'||typeof r!=='string')return r;
  const alvo='[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].filter';if(!r.includes(alvo)){console.error('favela: online NÃO liberado');return r}
  return r.replace(alvo,'[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].filter')};
module.exports={planta};
