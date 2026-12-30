// Carregado com "node -r ./aquario.js": tira as escadas na origem e põe vida marinha dentro das paredes de vidro do mapa 8.
function semEscada(g){return g.map(l=>Array.isArray(l)?l.map(c=>/[udP]/.test(c)?'.':c):l.replace(/[udP]/g,'.'))}
function cliente(){
const R=(a,b)=>a+Math.random()*(b-a),U={t:{value:0}};
// textura de cada espécie vista de lado: escamas, listras, brilho e olho
function textura(cor,barriga,marcas){
  const c=document.createElement('canvas');c.width=256;c.height=160;const g=c.getContext('2d');
  const q=g.createLinearGradient(0,30,0,130);q.addColorStop(0,cor);q.addColorStop(1,barriga);g.fillStyle=q;g.fillRect(0,0,256,160);
  if(marcas)marcas(g);
  g.lineWidth=1.2;for(let y=20;y<150;y+=7)for(let x=10;x<200;x+=9){g.strokeStyle='rgba(255,255,255,.22)';g.beginPath();g.arc(x+(y%14?4:0),y,5,-1.2,1.2);g.stroke();g.strokeStyle='rgba(0,0,0,.18)';g.beginPath();g.arc(x+(y%14?4:0)+1.5,y,5,-1.2,1.2);g.stroke()}
  g.strokeStyle='rgba(0,0,0,.35)';g.beginPath();g.arc(182,80,30,-1.1,1.1);g.stroke();
  for(let x=0;x<52;x+=5){g.beginPath();g.moveTo(x,80);g.lineTo(0,40+x*1.5);g.stroke()}
  for(const [r,f] of[[9,'#e8d67a'],[6,'#05070a'],[2,'#fff']]){g.fillStyle=f;g.beginPath();g.arc(r===2?218:215,r===2?69:72,r,0,7);g.fill()}
  return new THREE.CanvasTexture(c);
}
// corpo torneado + nadadeiras numa geometria só; a cabeça aponta para +x
function geometria(alto,grosso,nadadeira){
  const corpo=new THREE.LatheGeometry([[0,-.8],[.09,-.66],[.22,-.38],[.34,.05],[.32,.45],[.2,.78],[0,1]].map(([r,y])=>new THREE.Vector2(r,y)),10);
  corpo.rotateZ(-Math.PI/2);corpo.scale(1,alto,grosso);
  const aleta=p=>{const s=new THREE.Shape();p.forEach(([x,y],i)=>s[i?'lineTo':'moveTo'](x,y));return new THREE.ShapeGeometry(s)};
  const h=.3*alto,n=nadadeira;
  const partes=[corpo,aleta([[-.72,0],[-1.28,.42*n],[-1.08,0],[-1.28,-.42*n]]),aleta([[.35,h],[-.2,h+.34*n],[-.45,h*.6]]),aleta([[.15,-h],[-.3,-h-.24*n],[-.4,-h*.6]]),aleta([[.3,-.08],[-.08,-.3],[.02,-.04]])];
  const pos=[],nor=[],uv=[];
  partes.forEach((geo,i)=>{const g=geo.index?geo.toNonIndexed():geo,P=g.attributes.position,N=g.attributes.normal;
    for(let k=0;k<P.count;k++){const x=P.getX(k),y=P.getY(k),z=i===4?grosso*.36:P.getZ(k);pos.push(x,y,z);nor.push(N.getX(k),N.getY(k),N.getZ(k));uv.push((x+1.3)/2.35,(y+.8)/1.6)}});
  const r=new THREE.BufferGeometry();r.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));r.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));r.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));return r;
}
// nado: a cauda ondula na placa de vídeo, e faixas de luz passam pelo corpo
function material(map,batida){
  const m=new THREE.MeshPhongMaterial({map,side:THREE.DoubleSide,shininess:90,specular:0x88bbcc,emissive:0x223344});
  m.onBeforeCompile=s=>{s.uniforms.uT=U.t;
    s.vertexShader='uniform float uT;varying vec3 vL;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nfloat fase=instanceMatrix[3].x*3.1+instanceMatrix[3].z*1.7;float cauda=clamp((1.0-position.x)/2.2,0.0,1.0);transformed.z+=sin(uT*'+batida.toFixed(1)+'+position.x*3.0+fase)*.22*cauda*cauda;vL=(instanceMatrix*vec4(transformed,1.0)).xyz;');
    s.fragmentShader='uniform float uT;varying vec3 vL;\n'+s.fragmentShader.replace('#include <dithering_fragment>','#include <dithering_fragment>\nfloat luz=pow(max(0.0,sin(vL.x*7.0+uT*1.6)*sin(vL.z*6.0-uT*1.2+vL.y*4.0)),3.0);gl_FragColor.rgb+=vec3(.25,.45,.5)*luz;')};
  m.customProgramCacheKey=()=>'peixe'+batida;return m;
}
const listras=(cor,xs,l)=>g=>{g.fillStyle=cor;for(const x of xs)g.fillRect(x,0,l,160)};
let especies,tubarao;
function preparar(){
  if(especies)return;
  especies=[ // geometria, material, tamanho, velocidade, altura, quantos por célula
    {g:geometria(1,.45,1),m:material(textura('#ff7a12','#ffab3d',g=>{listras('#111',[66,126,172],18)(g);listras('#fff',[70,130,176],10)(g)}),9),e:.2,v:.55,y:[.55,1.3],n:1},
    {g:geometria(1.55,.32,.9),m:material(textura('#1438c8','#2f7ae8',g=>{g.fillStyle='#08102e';g.beginPath();g.ellipse(120,62,70,22,.15,0,7);g.fill();g.fillStyle='#ffd21f';g.fillRect(0,0,56,160)}),7),e:.27,v:.4,y:[1.2,2.3],n:1},
    {g:geometria(1.9,.22,1.5),m:material(textura('#e9eef2','#c9d4dc',listras('#1a222b',[84,142,198],14)),4),e:.3,v:.22,y:[1.7,2.7],n:.5},
    {g:geometria(.6,.45,.7),m:material(textura('#1fd8ff','#e62a3a',g=>{g.fillStyle='#7ff6ff';g.fillRect(40,66,200,12)}),13),e:.1,v:.7,y:[2.2,3],n:5,cardume:true}
  ];
  tubarao={g:geometria(.62,.55,1.15),m:material(textura('#4d6474','#e6edf0'),3)};
}
function montar(){
  preparar();const w=world,alta=+cfg.q>2,o=new THREE.Object3D(),celulas=[],grupos=[],anim=[];
  MAP.forEach((l,r)=>[...l].forEach((t,c)=>{if(t==='#'&&c&&r&&c<W-1&&r<H-1)celulas.push([wx(c),wz(r),c,r])}));
  if(!celulas.length)return;
  const lote=(geo,mat,n)=>{const m=new THREE.InstancedMesh(geo,mat,n);m.frustumCulled=false;w.add(m);return m};
  const por=(m,i,x,y,z,sx,sy=sx,sz=sx,ry=0,rz=0)=>{o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.rotation.set(0,ry,rz);o.updateMatrix();m.setMatrixAt(i,o.matrix)};
  const passo4=alta?1:2;
  especies.forEach((s,k)=>{const lista=[];celulas.forEach((c,i)=>{if((i+k)%passo4&&!s.cardume)return;if(s.cardume&&(i%(alta?3:5)))return;if(s.n<1&&i%2)return;
      for(let j=0;j<Math.max(1,s.n);j++)lista.push({x:c[0],z:c[1],y:R(...s.y),a:s.cardume?i+j*.22:R(0,6),rx:s.cardume?.6:R(.35,.75),rz:s.cardume?.45:R(.3,.65),v:s.v*(i%2?1:-1)*(s.cardume?1:R(.8,1.2)),f:R(0,6),dy:s.cardume?R(-.2,.2):0})});
    grupos.push({m:lote(s.g,s.m,lista.length),lista,s})});
  // um tubarão de recife em cada corredor de vidro com 4 células ou mais
  const corredores=[];const cheio=new Set(celulas.map(c=>c[2]+','+c[3]));
  for(const c of celulas)if(!cheio.has((c[2]-1)+','+c[3])){let n=1;while(cheio.has((c[2]+n)+','+c[3]))n++;if(n>=4)corredores.push([c[0],c[1],(n-1)*S])}
  const tubs=lote(tubarao.g,tubarao.m,corredores.length||1);tubs.visible=!!corredores.length;
  // fundo: areia, pedras, corais e algas
  const fosco=(color,extra)=>new THREE.MeshPhongMaterial(Object.assign({color,shininess:8},extra));
  const areia=lote(new THREE.BoxGeometry(1,1,1),fosco(0xcdb98a),celulas.length),pedra=lote(new THREE.DodecahedronGeometry(1,0),fosco(0x56646b,{flatShading:true}),celulas.length),
    coral=[0xff5d7a,0xff9a2e,0xb45cff].map(c=>lote(new THREE.ConeGeometry(.5,1,5),fosco(c,{emissive:c,emissiveIntensity:.2}),celulas.length*2)),alga=lote(new THREE.ConeGeometry(.07,1,4),fosco(0x1f9a5a,{emissive:0x0b3a22}),celulas.length*4),
    agua=lote(new THREE.BoxGeometry(1,1,1),new THREE.MeshBasicMaterial({color:0x0b6fb0,transparent:true,opacity:.13,depthWrite:false}),celulas.length),
    feixe=lote(new THREE.CylinderGeometry(.12,.5,1,8,1,true),new THREE.MeshBasicMaterial({color:0x9fe8ff,transparent:true,opacity:.07,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide}),celulas.length);
  const algas=[];let nc=[0,0,0];
  celulas.forEach(([x,z],i)=>{por(areia,i,x,.22,z,S*.97,.14,S*.97);por(pedra,i,x+R(-.6,.6),.36,z+R(-.6,.6),R(.2,.45),R(.15,.35),R(.2,.4),R(0,6));
    for(let j=0;j<2;j++){const k=(i+j)%3;por(coral[k],nc[k]++,x+R(-.85,.85),.55,z+R(-.85,.85),R(.25,.5),R(.3,.7),R(.25,.5),R(0,6))}
    for(let j=0;j<4;j++)algas.push([x+R(-.9,.9),z+R(-.9,.9),R(.5,1.5),R(0,6)]);
    por(agua,i,x,1.75,z,S*.95,3.1,S*.95);por(feixe,i,x+R(-.5,.5),1.8,z+R(-.5,.5),1,3,1,0,.18)});
  coral.forEach((m,k)=>m.count=nc[k]);
  const nb=celulas.length*(alta?7:3),pb=new Float32Array(nb*3);for(let i=0;i<nb;i++){const c=celulas[i%celulas.length];pb.set([c[0]+R(-.9,.9),R(.3,3.2),c[1]+R(-.9,.9)],i*3)}
  const gb=new THREE.BufferGeometry();gb.setAttribute('position',new THREE.BufferAttribute(pb,3));
  const bolhas=new THREE.Points(gb,new THREE.PointsMaterial({color:0xd8f6ff,size:.055,transparent:true,opacity:.8,depthWrite:false}));bolhas.frustumCulled=false;w.add(bolhas);
  let antes=0;
  const passo=ms=>{if(world!==w)return;const t=ms/1000,dt=Math.min(.05,t-antes);antes=t;U.t.value=t;
    for(const {m,lista,s} of grupos){for(let i=0;i<lista.length;i++){const p=lista[i],a=p.a+t*p.v,vx=-Math.sin(a)*p.rx*p.v,vz=Math.cos(a)*p.rz*p.v;
        por(m,i,p.x+Math.cos(a)*p.rx,p.y+p.dy+Math.sin(t*.9+p.f)*.09,p.z+Math.sin(a)*p.rz,s.e,s.e,s.e,Math.atan2(-vz,vx),Math.sin(t*.9+p.f)*.08)}m.instanceMatrix.needsUpdate=true}
    corredores.forEach(([x,z,len],i)=>{const a=t*1.1/len+i*2,u=(1-Math.cos(a))/2,dir=Math.sin(a),vira=Math.max(-1,Math.min(1,dir*5));
      por(tubs,i,x+u*len,1.5+Math.sin(t*.5+i)*.4,z+Math.cos(a)*.35,.6,.6,.6,(1-vira)*Math.PI/2)});tubs.instanceMatrix.needsUpdate=true;
    for(let i=0;i<nb;i++){let y=pb[i*3+1]+dt*(.35+(i%5)*.07);if(y>3.25)y=.3;pb[i*3+1]=y}gb.attributes.position.needsUpdate=true;
    algas.forEach(([x,z,h,f],i)=>por(alga,i,x,.28+h/2,z,1,h,1,f,Math.sin(t*1.3+f)*.16));alga.instanceMatrix.needsUpdate=true;
    requestAnimationFrame(passo)};
  passo(performance.now());
}
const construir=buildWorld;
buildWorld=function(...a){const r=construir.apply(this,a);if(mapId===8)try{montar()}catch(e){console.warn('aquario',e)}return r};
}
const fs=require('fs'),path=require('path'),ler=fs.readFile;
const alvo='function expandirMapa(half, id) {';
function mudar(html){
  if(html.includes(alvo))html=html.replace(alvo,()=>semEscada+'\nfunction expandirMapa(half, id) { const r = expandirComEscada(half, id); r.g = semEscada(r.g); return r; }\nfunction expandirComEscada(half, id) {');
  else console.error('aquario: ESCADAS NÃO removidas');
  const a=html.indexOf('function buildGunModel'),e=a<0?-1:html.indexOf('</script>',a);
  if(e<0){console.error('aquario: peixes NÃO ligados');return html}
  return html.slice(0,e)+'\n;try{('+cliente+')()}catch(x){console.warn("aquario",x)}\n'+html.slice(e);
}
fs.readFile=function(p,...args){
  if(path.basename(String(p))!=='index.html')return ler.call(fs,p,...args);
  const cb=args.pop();
  return ler.call(fs,p,...args,(err,data)=>{if(err)return cb(err,data);console.log('aquario ligado');cb(null,Buffer.from(mudar(data.toString('utf8'))))});
};
module.exports={mudar};
