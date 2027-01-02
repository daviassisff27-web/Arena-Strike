// Mapa "Porto de Cargas": cais ao pôr do sol com contêineres. Carregado pelo nascer.js.
const fs=require('fs'),path=require('path'),Module=require('module');
function planta(){
  // metade do mapa: [coluna, linha, largura, fundo]; a outra metade é a mesma girada
  const meia=[[2,3,1,3],[5,4,3,1],[11,3,1,3],[14,5,3,1],[2,8,4,1],[8,7,1,3],[11,8,3,1],[15,7,1,3],[8,10,3,1]],blocos=[];
  for(const [c,r,w,h] of meia)for(const k of[[c,r,w,h],[19-c-w,21-r-h,w,h]])if(!blocos.some(a=>a+''===k+''))blocos.push(k);
  const g=Array.from({length:11},(_,r)=>Array.from({length:19},(_,c)=>!r||!c||c===18?'#':'.'));
  for(const [c,r,w,h] of blocos)for(let y=r;y<r+h&&y<11;y++)for(let x=c;x<c+w;x++)g[y][x]='#';
  for(const c of[5,9,13])g[1][c]='A';
  for(const [c,r] of[[4,6],[13,6],[9,5],[6,9],[16,9]])g[r][c]='C';
  g[6][1]='H';g[6][17]='H';
  return {grade:g.map(l=>l.join('')),blocos};
}
function cliente(P){
  const ID=HALF_MAPS.length;HALF_MAPS.push(P.grade);MAP_NAMES[ID]='Porto de Cargas';
  for(const l of new Set(Object.values(MM_MAPS)))l.push(ID);
  const CORES=[0xc0392b,0x1f6fb2,0x2e8b57,0xe08a1e,0x6d4c9f,0x2a9d9d];
  function montar(floor){
    const w=world,LX=W*S/2,LZ=H*S/2,cubo=new THREE.BoxGeometry(1,1,1),mats={};
    const std=(c,o)=>mats[c+JSON.stringify(o||0)]||=new THREE.MeshStandardMaterial(Object.assign({color:c,roughness:.7,metalness:.3},o));
    const luz=c=>mats['l'+c]||=new THREE.MeshBasicMaterial({color:c});
    const poe=(m,x,y,z,sx,sy,sz,tiro)=>{const o=new THREE.Mesh(cubo,m);o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.castShadow=o.receiveShadow=+cfg.q>2;w.add(o);if(tiro)solids.push(o);return o};
    scene.fog.color.set(0xe79a6b);sky.material.color.set(0xff9e6d);sun.color.set(0xffb070);
    floor.material=std(0x6b6e73,{roughness:.9,metalness:.05});
    // faixas amarelas no chão
    for(const f of[-.25,0,.25])poe(luz(0xd9a514),0,.012,f*H*S,LX*2-S*2,.01,.14);
    // contêineres
    P.blocos.forEach(([c,r,cw,ch],n)=>{
      const x=wx(c)+(cw-1)*S/2,z=wz(r)+(ch-1)*S/2,lx=cw*S,lz=ch*S,a=n%3?2.8:5.4,deitado=lx>=lz;
      tops.push({c0:c,c1:c+cw-1,r0:r,r1:r+ch-1,eave:a,z,top:()=>a});
      for(let i=0;i<(a>3?2:1);i++){
        const cor=CORES[(n+i*3)%6],y=(i+.5)*(a>3?2.7:2.8);
        poe(std(cor),x,y,z,lx,a>3?2.66:2.8,lz,true);
        // nervuras de metal e bordas
        const compr=deitado?lx:lz;
        for(let d=-compr/2+.3;d<compr/2;d+=.55)poe(std(cor,{roughness:.45}),x+(deitado?d:0),y,z+(deitado?0:d),deitado?.18:lx+.08,2.4,deitado?lz+.08:.18);
        for(const s of[-1,1])poe(std(0x2b2f36),x,y+s*1.33,z,lx+.12,.12,lz+.12);
      }
    });
    // muro do cais, caixas de madeira
    MAP.forEach((l,r)=>[...l].forEach((t,c)=>{
      if(t==='C'){poe(std(0x9a6b3f,{metalness:0}),wx(c),.65,wz(r),1.5,1.3,1.5,true);for(const y of[.1,1.2])poe(std(0x5a3d22),wx(c),y,wz(r),1.56,.16,1.56)}
      else if(t==='#'&&(!c||!r||c===W-1||r===H-1)){poe(std(0x8c8f94,{metalness:.1}),wx(c),1.6,wz(r),S,3.2,S,true);poe(std((c+r)%2?0xf2c200:0x1c1c1c),wx(c),3.3,wz(r),S,.22,S)}
    }));
    // água em volta
    const agua=std(0x14607a,{roughness:.15,metalness:.8,envMap});
    for(const s of[-1,1]){poe(agua,s*(LX+30),.02,0,60,.05,LZ*2+120);poe(agua,0,.02,s*(LZ+30),LX*2,.05,60)}
    // guindastes
    const amarelo=std(0xf2b705);
    for(const s of[-1,1])for(const t of[-.5,.5]){const x=s*(LX+6),z=t*LZ;
      for(const a of[-2,2])poe(amarelo,x,8,z+a,.6,16,.6);
      poe(amarelo,x-s*5,16,z,16,.8,4.6);poe(std(0x222222),x-s*11,12.5,z,.08,7,.08);poe(std(CORES[(s+1)+(t>0)]),x-s*11,8.4,z,4.6,1.8,2)}
    // navio cargueiro ao fundo
    const nz=LZ+18;poe(std(0x27313d),0,2,nz,LX*1.8,4,8);poe(std(0x9b2f22),0,.5,nz,LX*1.82,1,8.1);
    for(let i=0;i<14;i++)poe(std(CORES[i%6]),-LX*.6+(i%7)*LX*.2,5.3+(i/7|0)*2.6,nz,LX*.18,2.5,5);
    poe(std(0xe9e4d8),LX*.8,7,nz,4,6,6);
    // postes com luz
    for(const x of[-LX+S*1.1,LX-S*1.1])for(const f of[-.22,.22]){poe(std(0x30343a),x,3,f*H*S,.16,6,.16,true);poe(luz(0xfff0b8),x,6.1,f*H*S,.6,.25,.6)}
  }
  const antes=mapaNovo;mapaNovo=function(k,floor){if(k+6===ID)return montar(floor);return antes.apply(this,arguments)};
  const linhas=P.grade.concat(P.grade.slice(0,-1).reverse().map(l=>[...l].reverse().join(''))),mini=document.createElement('canvas');
  mini.width=linhas[0].length*4;mini.height=linhas.length*4;const g=mini.getContext('2d');
  linhas.forEach((l,r)=>[...l].forEach((t,c)=>{g.fillStyle={'#':'#3286e8',C:'#c9813a',A:'#8fd0ff'}[t]||'#55606b';g.fillRect(c*4,r*4,4,4)}));
  (window.miniMapa||={})[ID]=mini;
}
const ler=fs.readFile;
fs.readFile=function(p,...args){
  if(path.basename(String(p))!=='index.html')return ler.call(fs,p,...args);
  const cb=args.pop();
  return ler.call(fs,p,...args,(err,data)=>{
    if(err)return cb(err,data);
    const h=data.toString('utf8'),a=h.indexOf('function buildGunModel'),e=a<0?-1:h.indexOf('</script>',a);
    if(e<0){console.error('porto: NÃO ligado');return cb(null,data)}
    cb(null,Buffer.from(h.slice(0,e)+'\n;try{('+cliente+')('+JSON.stringify(planta())+')}catch(x){console.warn("porto",x)}\n'+h.slice(e)));
  });
};
// libera o mapa no sorteio online (a Favela já acrescentou o 10)
const compilar=Module.prototype._compile;
Module.prototype._compile=function(s,file){
  if(path.basename(file)==='Server.js'){const a='8, 9, 10].filter';if(s.includes(a))s=s.replace(a,'8, 9, 10, 11].filter');else console.error('porto: online NÃO liberado')}
  return compilar.call(this,s,file);
};
module.exports={planta};
