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
// AK-47 reconstruída (primeira pessoa). Usa os materiais base da arma, então skins continuam valendo.
tenta('ak47',()=>{const g=gunModels.ak47;if(!g)return;
  const antigas=g.children.filter(o=>o.isMesh),pele=antigas[0]&&!partMats.includes(antigas[0].material)?antigas[0].material:null;
  const velhas=antigas.filter(o=>partMats.includes(o.material)||o.material===pele||o.userData.metal);
  const textura=(madeira)=>{const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d');x.fillStyle=madeira?'#8a4a22':'#b8bcc2';x.fillRect(0,0,128,128);
    for(let i=0;i<(madeira?90:500);i++){const a=Math.random();x.fillStyle=madeira?`rgba(${a<.6?'40,16,4':'190,120,60'},${.15+a*.3})`:`rgba(${a<.5?'0,0,0':'255,255,255'},.12)`;
      x.fillRect(Math.random()*128,Math.random()*128,madeira?20+Math.random()*90:1+Math.random()*6,madeira?1+a*2:1)}
    const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(5,5);return t};
  const aco=textura(false),veio=textura(true);
  const M={aco:new THREE.MeshStandardMaterial({color:0x4a4f57,map:aco,roughnessMap:aco,metalness:.75,roughness:.55}),
    preto:new THREE.MeshStandardMaterial({color:0x202328,metalness:.55,roughness:.5}),
    madeira:new THREE.MeshStandardMaterial({color:0xffffff,map:veio,bumpMap:veio,bumpScale:.002,metalness:.05,roughness:.48})};
  const novas=[];
  const poe=(geo,tipo,x=0,y=0,z=0,rx=0)=>{const m=new THREE.Mesh(geo,pele||partMats[tipo==='madeira'?1:0]);m.position.set(x,y,z);m.rotation.x=rx;m.frustumCulled=false;m.userData.pbr=M[tipo];m.userData.base=m.material;m.userData.metal=tipo!=='madeira';g.add(m);novas.push(m);return m};
  // perfil lateral [frente, altura] com bordas chanfradas
  const perfil=(tipo,pts,larg,x=0)=>{const s=new THREE.Shape();pts.forEach((p,i)=>{if(!i)s.moveTo(p[0],p[1]);else if(p.length>2)s.quadraticCurveTo(...p);else s.lineTo(p[0],p[1])});
    const b=Math.min(.004,larg/4),geo=new THREE.ExtrudeGeometry(s,{depth:larg-2*b,bevelThickness:b,bevelSize:b,bevelOffset:-b,bevelSegments:2,curveSegments:10});
    geo.translate(0,0,-(larg-2*b)/2);geo.rotateY(Math.PI/2);return poe(geo,tipo,x)};
  const tubo=(tipo,r,f0,f1,y,x=0)=>poe(new THREE.CylinderGeometry(r,r,f1-f0,16),tipo,x,y,-(f0+f1)/2,Math.PI/2);
  // receptor, tampa e nervuras
  perfil('aco',[[-.17,-.078],[.17,-.078],[.175,-.012],[-.17,-.012]],.062);
  perfil('preto',[[-.17,-.012],[.15,-.012],[.15,.002],[.11,.012,.04,.012],[-.13,.012],[-.175,.008,-.17,-.012]],.05);
  for(let f=-.12;f<.02;f+=.028)perfil('aco',[[f,.01],[f+.01,.01],[f+.01,.0145],[f,.0145]],.038);
  // janela de ejeção, ferrolho, seletor e pinos
  perfil('preto',[[-.03,-.028],[.09,-.028],[.09,-.012],[-.03,-.012]],.004,.032);
  tubo('aco',.006,.0,.085,-.018,.031);tubo('preto',.007,.05,.064,-.018,.043);
  perfil('preto',[[-.13,-.052],[.0,-.04],[.0,-.032],[-.13,-.043]],.003,.0325);
  for(const [f,y] of [[-.14,-.062],[-.06,-.058],[.08,-.062],[.14,-.035]])for(const x of[-.031,.031]){const p=tubo('aco',.0048,f-.002,f+.002,y,x);p.rotation.set(0,0,Math.PI/2)}
  // guarda-mão de madeira, frestas, tubo de gás e anéis
  perfil('madeira',[[.175,-.072],[.33,-.062],[.335,-.028],[.175,-.028]],.066);
  perfil('madeira',[[.18,-.008],[.31,-.008],[.31,.012],[.25,.022,.18,.012]],.044);
  for(const f of[.215,.25,.285])for(const x of[-.0225,.0225])perfil('preto',[[f,-.001],[f+.022,-.001],[f+.022,.006],[f,.006]],.002,x);
  for(const f of[.172,.332])perfil('aco',[[f,-.07],[f+.012,-.07],[f+.012,.012],[f,.012]],.058);
  tubo('aco',.011,.31,.42,.002);
  // cano, haste, bloco de gás, massa de mira e freio de boca
  tubo('aco',.0125,.33,.57,-.026);tubo('preto',.0045,.33,.55,-.047);
  perfil('preto',[[.40,-.042],[.43,-.042],[.425,.012],[.405,.012]],.032);
  perfil('preto',[[.545,-.042],[.578,-.042],[.572,-.006],[.55,-.006]],.028);
  perfil('preto',[[.557,-.008],[.565,-.008],[.563,.014],[.559,.014]],.006);
  for(const x of[-.012,.012])perfil('preto',[[.551,-.008],[.571,-.008],[.566,.012],[.556,.012]],.004,x);
  tubo('preto',.017,.57,.618,-.026);for(const f of[.582,.596,.608])tubo('aco',.0182,f,f+.004,-.026);
  // carregador curvo com nervuras
  perfil('preto',[[.035,-.075],[.115,-.075],[.135,-.19,.21,-.265],[.15,-.30],[.07,-.22,.035,-.075]],.044);
  for(const x of[-.023,.023]){perfil('aco',[[.058,-.085],[.068,-.085],[.09,-.19,.165,-.275],[.157,-.282],[.08,-.19,.058,-.085]],.003,x);
    perfil('aco',[[.088,-.085],[.098,-.085],[.12,-.18,.19,-.257],[.182,-.265],[.11,-.18,.088,-.085]],.003,x)}
  perfil('aco',[[.147,-.262],[.214,-.265],[.15,-.308],[.14,-.299]],.05);
  // gatilho, guarda-mato, empunhadura e coronha
  perfil('preto',[[-.075,-.12],[.028,-.12],[.035,-.112],[-.068,-.112]],.014);
  perfil('preto',[[.028,-.12],[.036,-.12],[.036,-.076],[.028,-.076]],.014);
  perfil('aco',[[-.028,-.076],[-.016,-.076],[-.02,-.095,-.033,-.108],[-.04,-.104],[-.028,-.094,-.028,-.076]],.008);
  perfil('madeira',[[-.125,-.076],[-.062,-.076],[-.105,-.19],[-.158,-.175],[-.145,-.12,-.125,-.076]],.044);
  perfil('madeira',[[-.17,-.074],[-.17,-.012],[-.40,-.028],[-.405,-.145],[-.36,-.148],[-.27,-.085,-.17,-.074]],.048);
  perfil('preto',[[-.425,-.15],[-.402,-.15],[-.397,-.024],[-.42,-.026]],.054);
  // mira reflex: trilho, base e aro fino centrado em y=.06 (mesmo ponto óptico de antes)
  perfil('preto',[[-.075,.01],[.012,.01],[.012,.017],[-.075,.017]],.03);
  perfil('preto',[[-.052,.017],[-.008,.017],[-.018,.029],[-.042,.029]],.034);
  poe(new THREE.TorusGeometry(.0315,.0035,14,48),'preto',0,.06,.03);
  poe(new THREE.TorusGeometry(.0315,.0016,8,48),'aco',0,.06,.036);
  for(const x of[-.033,.033])tubo('aco',.0055,-.04,-.02,.05,x*.9);
  if(!antigas.some(o=>o.material.isMeshBasicMaterial&&!velhas.includes(o)))poe(new THREE.SphereGeometry(.0022,8,6),'preto',0,.06,.03).material=new THREE.MeshBasicMaterial({color:0xff2a1a});
  velhas.forEach(o=>o.visible=false);
  // PBR só enquanto a peça está sem skin
  const veste=()=>{for(const m of novas)if(m.userData.pbr&&m.material===m.userData.base&&!pele&&!m.material.map&&!+cfg.sk)m.material=m.userData.pbr};
  veste();setInterval(()=>tenta('ak47 material',veste),1000)});
// durante o lançamento não desenha braço nem armas (a camada de 1ª pessoa); a granada continua aparecendo
tenta('granada',()=>{const desenha=renderer.render;renderer.render=function(cena,cam){
  if(cena===vmScene&&typeof throwT!=='undefined'&&throwT>-1)return;return desenha.call(this,cena,cam)}});
}
