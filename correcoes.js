// Carregado com "node -r ./correcoes.js": tetos das galerias, granadas nos telhados e fundo do mar sem plantas de terra.
// divide cada teto em pedaços só sobre chão livre, recuados de onde há parede (sem atravessar casas)
function dividirTetos(tetos,g){
  const parede=(c,r)=>g[r]?.[c]==='#',novos=[];
  for(const [c0,r0,w,h] of tetos)for(let c=c0;c<c0+w;c++){
    let r=r0;while(r<r0+h){if(parede(c,r)){r++;continue}
      const esq=parede(c-1,r)?.16:0,dir=parede(c+1,r)?.16:0;let n=1;
      while(r+n<r0+h&&!parede(c,r+n)&&(parede(c-1,r+n)?.16:0)===esq&&(parede(c+1,r+n)?.16:0)===dir)n++;
      const cima=parede(c,r-1)?.16:0,baixo=parede(c,r+n)?.16:0;
      novos.push([c+esq,r+cima,1-esq-dir,n-cima-baixo]);r+=n}
  }
  return novos;
}
function cliente(){
const feitos=new WeakSet();let postes=[];
function arrumarTetos(){
  if(typeof expansao!=='function')return;
  const e=expansao(mapId);if(!feitos.has(e)){e.tetos=dividirTetos(e.tetos,e.g);feitos.add(e)}
  postes=[];for(const [c,r,w,h] of e.tetos.concat(e.tetos.map(([c,r,w,h])=>[W-c-w,H-r-h,w,h]))){
    const x=wx(c+(w-1)/2),z=wz(r+(h-1)/2);for(const a of[-1,1])for(const b of[-1,1])postes.push([x+a*(w*S/2-.12),z+b*(h*S/2-.12)])}
}
// os postes das galerias agora têm colisão
const bater=collide;
collide=function(pos,rad,y=0){const r=bater.apply(this,arguments);
  if(y<3)for(const [x,z] of postes){const dx=pos.x-x,dz=pos.z-z,d=Math.hypot(dx,dz),m=rad+.11;if(d<m&&d>1e-4){pos.x=x+dx/d*m;pos.z=z+dz/d*m}}
  return r};
// granada: confere o caminho contra a malha real (telhados, coberturas, chaminés)
const raio=new THREE.Raycaster(),dir=new THREE.Vector3(),solidosDe=()=>{const l=[];world.traverse(o=>{const m=o.material;if(o.isMesh&&m&&!m.transparent&&!o.userData.mar&&o.visible)l.push(o)});return l};
const antes=step;
step=function(dt,now){
  const velhas=typeof nades!=='undefined'?nades.map(n=>[n,n.p.clone()]):[];
  antes(dt,now);
  if(!velhas.length||!world)return;
  const alvos=solidosDe();
  for(const [n,p0] of velhas){
    dir.subVectors(n.p,p0);const d=dir.length();if(d<1e-4||!nades.includes(n))continue;dir.divideScalar(d);
    raio.set(p0,dir);raio.far=d+.12;const hit=raio.intersectObjects(alvos,false)[0];
    if(!hit||!hit.face)continue;
    const nor=hit.face.normal.clone().transformDirection(hit.object.matrixWorld);if(nor.dot(dir)>0)nor.negate();
    n.p.copy(hit.point).addScaledVector(nor,.13);
    const v=n.v.dot(nor);if(v<0)n.v.addScaledVector(nor,-1.4*v);n.v.multiplyScalar(.8);
    n.mesh.position.copy(n.p);
  }
};
// mapa 8: tira árvores, arbustos, grama e colinas verdes; põe coral, alga e rocha no lugar
const verde=(r,g,b)=>g>.1&&g>r*1.1&&g>b*1.12;
function ehVerde(o){
  const m=o.material;if(!m||Array.isArray(m)||(m.emissive&&m.emissive.getHex()))return false;
  const cor=o.geometry.attributes.color;
  if(m.vertexColors&&cor){let r=0,g=0,b=0;const passo=Math.max(1,cor.count/300|0);for(let i=0;i<cor.count;i+=passo){r+=cor.getX(i);g+=cor.getY(i);b+=cor.getZ(i)}const k=Math.ceil(cor.count/passo);return verde(r/k,g/k,b/k)}
  if(m.map&&m.map.image&&m.map.image.getContext){const im=m.map.image,d=im.getContext('2d').getImageData(0,0,im.width,im.height).data;let r=0,g=0,b=0;for(let i=0;i<d.length;i+=400){r+=d[i];g+=d[i+1];b+=d[i+2]}const k=Math.ceil(d.length/400)*255;return verde(r/k*m.color.r,g/k*m.color.g,b/k*m.color.b)}
  return !!m.color&&verde(m.color.r,m.color.g,m.color.b);
}
function deGente(o){for(;o;o=o.parent)if(o.userData.arms||o.userData.hips||o.userData.mar)return true;return false}
function fundoDoMar(){
  const w=world,R=(a,b)=>a+Math.random()*(b-a),moita=[],mtx=new THREE.Matrix4();
  scene.traverse(o=>{if(!o.isMesh||!o.visible||deGente(o)||!ehVerde(o))return;o.visible=false;
    if(o.isInstancedMesh&&o.geometry.type==='ConeGeometry')for(let i=0;i<o.count;i++){o.getMatrixAt(i,mtx);const p=new THREE.Vector3().setFromMatrixPosition(mtx);if(Math.abs(p.x)<W*S/2&&Math.abs(p.z)<H*S/2)moita.push([p.x,p.z,.45])}});
  const fora=[];for(let i=0;i<70;i++){const a=i/70*Math.PI*2,c=Math.cos(a),s=Math.sin(a),k=1/Math.max(Math.abs(c),Math.abs(s)),d=R(2.5,9);fora.push([c*k*(W*S/2+d),s*k*(H*S/2+d),R(1,2.6)])}
  const pontos=fora.concat(moita),o=new THREE.Object3D(),mat=(c)=>new THREE.MeshPhongMaterial({color:c,emissive:c,emissiveIntensity:.18,flatShading:true,shininess:25});
  const lote=(geo,m,lista)=>{if(!lista.length)return;const i=new THREE.InstancedMesh(geo,m,lista.length);lista.forEach(([x,y,z,sx,sy,sz,rx,rz],n)=>{o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.rotation.set(rx,R(0,6),rz);o.updateMatrix();i.setMatrixAt(n,o.matrix)});i.userData.mar=true;i.frustumCulled=false;w.add(i)};
  const galho=new THREE.CylinderGeometry(.04,.11,1,5);galho.translate(0,.5,0);
  [0xff5d7a,0xff9a2e,0xb45cff].forEach((c,k)=>lote(galho,mat(c),pontos.filter((p,i)=>i%3===k).flatMap(([x,z,e])=>Array.from({length:6},()=>[x+R(-.2,.2)*e,0,z+R(-.2,.2)*e,e,e*R(.6,1.3),e,R(-.7,.7),R(-.7,.7)]))));
  lote(new THREE.DodecahedronGeometry(1,1),mat(0x4a5d68),pontos.map(([x,z,e])=>[x+R(-.3,.3),.12*e,z+R(-.3,.3),e*.5,e*.28,e*.45,0,0]));
  const fita=new THREE.PlaneGeometry(.22,1,1,8);fita.translate(0,.5,0);const P=fita.attributes.position;for(let i=0;i<P.count;i++){const y=P.getY(i);P.setX(i,P.getX(i)*(1-y*.7)+Math.sin(y*7)*.09)}
  const alga=new THREE.MeshPhongMaterial({color:0x2aa876,emissive:0x0d4a36,side:THREE.DoubleSide}),U={value:0};
  alga.onBeforeCompile=s=>{s.uniforms.uT=U;s.vertexShader='uniform float uT;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed.x+=sin(uT*1.4+instanceMatrix[3].x+instanceMatrix[3].z+position.y*3.0)*.18*position.y;')};
  lote(fita,alga,fora.flatMap(([x,z,e])=>Array.from({length:4},()=>[x+R(-1,1),0,z+R(-1,1),1,e*R(1,2.4),1,0,0])));
  const u=w.children[w.children.length-1];u.onBeforeRender=()=>U.value=performance.now()/1000;
}
const construir=buildWorld;
buildWorld=function(...a){
  try{arrumarTetos()}catch(e){console.warn('tetos',e)}
  const r=construir.apply(this,a),w=world;
  if(mapId===8){const rodar=()=>{if(world===w)try{fundoDoMar()}catch(e){console.warn('fundo do mar',e)}};setTimeout(rodar,250)}
  return r};
}
const fs=require('fs'),path=require('path'),ler=fs.readFile;
fs.readFile=function(p,...args){
  if(path.basename(String(p))!=='index.html')return ler.call(fs,p,...args);
  const cb=args.pop();
  return ler.call(fs,p,...args,(err,data)=>{if(err)return cb(err,data);
    const html=data.toString('utf8'),a=html.indexOf('function buildGunModel'),e=a<0?-1:html.indexOf('</script>',a);
    if(e<0){console.error('correcoes: NÃO ligado');return cb(null,data)}
    console.log('correcoes ligado');
    cb(null,Buffer.from(html.slice(0,e)+'\n;try{'+dividirTetos+'\n('+cliente+')()}catch(x){console.warn("correcoes",x)}\n'+html.slice(e)))});
};
module.exports={dividirTetos};
