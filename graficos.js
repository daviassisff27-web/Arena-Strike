// Melhorias visuais (valem nos gráficos Alto e Ultra). Cada parte é isolada: se falhar, o jogo segue.
{
const alto=()=>+cfg.q>=3, tenta=(n,f)=>{try{f()}catch(e){console.warn('graficos: '+n,e)}};
// relevo (normal map) gerado aqui mesmo, sem arquivos de imagem
let relevo;
function normal(){
  if(relevo)return relevo;const N=128,h=new Float32Array(N*N);
  for(let oct=4;oct<=32;oct*=2){const g=Array.from({length:oct*oct},Math.random);
    for(let y=0;y<N;y++)for(let x=0;x<N;x++){const u=x/N*oct,v=y/N*oct,i=u|0,j=v|0,a=u-i,b=v-j,at=(p,q)=>g[(q%oct)*oct+p%oct];
      h[y*N+x]+=((at(i,j)*(1-a)+at(i+1,j)*a)*(1-b)+(at(i,j+1)*(1-a)+at(i+1,j+1)*a)*b)*4/oct}}
  const c=document.createElement('canvas');c.width=c.height=N;const x2=c.getContext('2d'),img=x2.createImageData(N,N),H=(x,y)=>h[((y+N)%N)*N+(x+N)%N];
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){const dx=(H(x-1,y)-H(x+1,y))*3,dy=(H(x,y+1)-H(x,y-1))*3,l=Math.hypot(dx,dy,1);
    img.data.set([128+127*dx/l,128+127*dy/l,128+127/l,255],(y*N+x)*4)}
  x2.putImageData(img,0,0);relevo=new THREE.CanvasTexture(c);relevo.wrapS=relevo.wrapT=THREE.RepeatWrapping;return relevo;
}
function acabamento(){
  renderer.toneMapping=alto()?THREE.ACESFilmicToneMapping:THREE.NoToneMapping;renderer.toneMappingExposure=1.25;
  const feitos=new Map();
  if(alto()&&world)world.traverse(o=>{const m=o.material;if(!o.isMesh||!m||Array.isArray(m)||!o.geometry.attributes.uv||m.normalMap||m.transparent)return;
    if(!(m.isMeshLambertMaterial||m.isMeshPhongMaterial))return;
    let n=feitos.get(m);if(!n){n=new THREE.MeshPhongMaterial({color:m.color,map:m.map,emissive:m.emissive,emissiveMap:m.emissiveMap,vertexColors:m.vertexColors,side:m.side,
      normalMap:normal(),normalScale:new THREE.Vector2(.7,.7),shininess:12,specular:0x222222});feitos.set(m,n)}o.material=n});
  scene.traverse(o=>{const m=o.material;if(m&&!Array.isArray(m))m.needsUpdate=true});
}
tenta('mapa',()=>{const antes=loadMap;loadMap=function(...a){const r=antes(...a);setTimeout(()=>tenta('acabamento',acabamento),300);return r}});
// clarão do disparo iluminando o cenário (uma luz só, reaproveitada)
tenta('clarão',()=>{const luz=new THREE.PointLight(0xffb347,0,7,2);scene.add(luz);let fim=0;
  const antes=tracer;tracer=function(a,b,...r){antes(a,b,...r);if(alto()){luz.position.copy(a);luz.intensity=2.2;clearTimeout(fim);fim=setTimeout(()=>luz.intensity=0,55)}}});
// equipamento nos personagens: colete com bolsos, mochila e joelheiras (não muda a área de acerto)
tenta('personagens',()=>{const antes=makeAvatar,geo=new THREE.BoxGeometry(1,1,1),
  pano=new THREE.MeshPhongMaterial({color:0x2f342b,shininess:6}),couro=new THREE.MeshPhongMaterial({color:0x17181a,shininess:30});
  makeAvatar=function(...a){const g=antes(...a);tenta('peças',()=>{
    const peca=(pai,m,w,h,d,x,y,z)=>{const p=new THREE.Mesh(geo,m);p.scale.set(w,h,d);p.position.set(x,y,z);p.castShadow=true;p.raycast=()=>{};pai.add(p)};
    const u=g.userData;for(const x of[-.13,0,.13])peca(u.hips,couro,.1,.12,.07,x,.2,.19);
    peca(u.hips,pano,.32,.36,.16,0,.42,-.23);peca(u.hips,couro,.26,.1,.05,0,.34,-.33);peca(u.hips,couro,.44,.07,.3,0,.04,0);
    for(const k of u.knees||[])peca(k,couro,.15,.13,.08,0,-.02,.09)});return g}});
// reflexos do céu nas armas e materiais PBR (se o jogo já tiver um ambiente próprio, não troca)
tenta('reflexos',()=>{const ceu=new THREE.Scene(),c=document.createElement('canvas');c.width=4;c.height=128;
  const x=c.getContext('2d'),q=x.createLinearGradient(0,0,0,128);q.addColorStop(0,'#3d7fd6');q.addColorStop(.48,'#e8f4ff');q.addColorStop(.54,'#8d8272');q.addColorStop(1,'#2a251f');x.fillStyle=q;x.fillRect(0,0,4,128);
  ceu.add(new THREE.Mesh(new THREE.SphereGeometry(10,24,16),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(c),side:THREE.BackSide})));
  const sol=new THREE.Mesh(new THREE.SphereGeometry(1.1,12,8),new THREE.MeshBasicMaterial({color:0xfff1c8}));sol.position.set(4,7,3);ceu.add(sol);
  const gerador=new THREE.PMREMGenerator(renderer),mapa=gerador.fromScene(ceu,.03).texture;gerador.dispose();
  const aplica=()=>{if(!alto())return;for(const s of[scene,vmScene]){if(!s.environment)s.environment=mapa;
    s.traverse(o=>{const m=o.material;if(m&&m.isMeshStandardMaterial&&!m.userData.refl){m.userData.refl=1;m.envMapIntensity=.45;m.needsUpdate=true}})}};
  aplica();setInterval(()=>tenta('reflexos',aplica),3000)});
// fumaça curta na ponta do cano (12 sprites reaproveitados)
tenta('fumaça',()=>{const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d'),q=x.createRadialGradient(32,32,2,32,32,31);
  q.addColorStop(0,'rgba(215,215,215,.7)');q.addColorStop(1,'rgba(200,200,200,0)');x.fillStyle=q;x.fillRect(0,0,64,64);const tex=new THREE.CanvasTexture(c);
  const lista=Array.from({length:12},()=>{const s=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,transparent:true,depthWrite:false}));s.visible=false;s.raycast=()=>{};scene.add(s);return{s,t0:0}});let i=0,rodando=false;
  const anima=()=>{const agora=performance.now();rodando=false;for(const p of lista){if(!p.s.visible)continue;const k=(agora-p.t0)/450;if(k>=1){p.s.visible=false;continue}
    p.s.scale.setScalar(.1+k*.45);p.s.position.y+=.004;p.s.material.opacity=.5*(1-k);rodando=true}if(rodando)requestAnimationFrame(anima)};
  const antes=tracer;tracer=function(a,b,...r){antes(a,b,...r);if(!alto())return;const p=lista[i++%lista.length];p.s.position.copy(a).lerp(b,Math.min(.5,.6/(a.distanceTo(b)||1)));p.t0=performance.now();p.s.visible=true;if(!rodando){rodando=true;requestAnimationFrame(anima)}}});
}
