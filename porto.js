// Mapa "Navio Cargueiro": convés com contêineres em alto-mar. Carregado pelo nascer.js.
const fs=require('fs'),path=require('path'),Module=require('module');
function planta(){
  // metade do mapa (25x16): [coluna, linha, largura, fundo]; a outra metade é a mesma girada
  const meia=[[3,5,1,3],[7,5,4,1],[14,5,4,1],[21,5,1,3],[2,9,4,1],[8,8,1,3],[11,7,3,1],[16,8,1,3],[19,9,4,1],[4,11,1,3],[12,10,1,3],[20,11,1,3],[7,13,4,1],[14,13,4,1],[11,15,3,1],[4,15,2,1]],blocos=[];
  for(const [c,r,w,h] of meia)for(const k of[[c,r,w,h],[25-c-w,31-r-h,w,h]])if(!blocos.some(a=>a+''===k+''))blocos.push(k);
  const g=Array.from({length:16},(_,r)=>Array.from({length:25},(_,c)=>!r||!c||c===24?'#':'.'));
  for(const [c,r,w,h] of blocos)for(let y=r;y<r+h&&y<16;y++)for(let x=c;x<c+w;x++)g[y][x]='#';
  for(const c of[4,8,12,16,20])g[1][c]='A';
  for(const [c,r] of[[5,7],[19,7],[12,5],[2,12],[22,12],[10,11],[14,11],[6,10],[18,10],[8,15],[16,15]])g[r][c]='C';
  g[10][1]='H';g[10][23]='H';
  return {grade:g.map(l=>l.join('')),blocos};
}
function cliente(P){
  const ID=HALF_MAPS.length;HALF_MAPS.push(P.grade);MAP_NAMES[ID]='Navio Cargueiro';
  for(const l of new Set(Object.values(MM_MAPS)))l.push(ID);
  window.PORTO=ID;
  const CORES=['#b83b2e','#1f649e','#2c7d52','#d27b1c','#63458f','#23898a','#8d9298'],NOMES=['ARENA','STRIKE','NEPTUNO','ATLAS','MARÉ','CARGO'];
  const R=(a,b)=>a+Math.random()*(b-a);
  function tex(w,h,fn){const c=document.createElement('canvas');c.width=w;c.height=h;fn(c.getContext('2d'));const t=new THREE.CanvasTexture(c);t.anisotropy=4;return t}
  // chapa ondulada com moldura, ferrugem e, nas pontas, portas com travas
  const chapa=(cor,nome,porta)=>tex(porta?256:512,256,g=>{const W_=g.canvas.width;g.fillStyle=cor;g.fillRect(0,0,W_,256);
    for(let x=0;x<W_;x+=24){g.fillStyle='rgba(255,255,255,.16)';g.fillRect(x,0,6,256);g.fillStyle='rgba(0,0,0,.28)';g.fillRect(x+12,0,8,256)}
    for(let i=0;i<70;i++){g.fillStyle=`rgba(90,40,10,${R(.08,.35)})`;g.fillRect(R(0,W_),i%2?R(215,250):R(5,40),R(2,9),R(4,30))}
    if(porta){g.fillStyle='rgba(0,0,0,.55)';g.fillRect(126,12,4,232);g.fillStyle='#c9ccd1';for(const x of[40,90,162,212]){g.fillRect(x,14,7,228);g.fillRect(x-6,140,24,8)}}
    else{g.fillStyle='rgba(255,255,255,.9)';g.font='900 64px system-ui';g.textAlign='center';g.fillText(nome,256,135);g.font='700 22px monospace';g.fillText('ASU '+(R(1e5,9e5)|0)+' · 40FT',400,55)}
    g.strokeStyle='#23262b';g.lineWidth=16;g.strokeRect(0,0,W_,256);g.fillStyle='#15171a';for(const x of[0,W_-22])for(const y of[0,234])g.fillRect(x,y,22,22)});
  function montar(floor){
    const w=world,LX=W*S/2,LZ=H*S/2,cubo=new THREE.BoxGeometry(1,1,1),mats={},caixas={};
    const std=(c,o)=>mats[c+JSON.stringify(o||0)]||=new THREE.MeshStandardMaterial(Object.assign({color:c,roughness:.65,metalness:.35},o));
    const poe=(m,x,y,z,sx,sy,sz,tiro,geo=cubo)=>{const o=new THREE.Mesh(geo,m);o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.castShadow=o.receiveShadow=+cfg.q>2;w.add(o);if(tiro)solids.push(o);return o};
    const faces=(i,deitado)=>caixas[i+'|'+deitado]||=(()=>{const m=map=>new THREE.MeshStandardMaterial({map,roughness:.55,metalness:.4}),
      l=m(chapa(CORES[i],NOMES[i%6])),p=m(chapa(CORES[i],'',true)),t=std(CORES[i]);return deitado?[p,p,t,t,l,l]:[l,l,t,t,p,p]})();
    scene.fog.color.set(0xa9cbe0);sky.material.color.set(0x8cc4ee);sun.color.set(0xffe6bf);
    w.children.forEach(o=>{if(o!==floor&&Math.abs(o.position.y+.08)<.001)o.visible=false}); // sem chão em volta: só mar
    // convés de aço
    const conves=tex(256,256,g=>{g.fillStyle='#596067';g.fillRect(0,0,256,256);for(let i=0;i<900;i++){g.fillStyle=i%2?'rgba(255,255,255,.08)':'rgba(0,0,0,.14)';g.fillRect(R(0,256),R(0,256),R(2,7),3)}g.strokeStyle='#33383e';g.lineWidth=5;g.strokeRect(0,0,256,256);g.fillStyle='#8a9198';for(const x of[14,242])for(const y of[14,128,242])g.fillRect(x-3,y-3,6,6)});
    conves.wrapS=conves.wrapT=THREE.RepeatWrapping;conves.repeat.set(W/2,H/2);
    floor.material=new THREE.MeshStandardMaterial({map:conves,roughness:.7,metalness:.4});
    // contêineres: cada bloco é dividido em unidades, com cores variadas e alguns empilhados
    P.blocos.forEach(([c,r,cw,ch],n)=>{
      const deitado=cw>=ch,comp=deitado?cw:ch,alto=n%3===0?2:1,a=alto*2.8,z0=wz(r)+(ch-1)*S/2;
      tops.push({c0:c,c1:c+cw-1,r0:r,r1:r+ch-1,eave:a,z:z0,top:()=>a});
      for(let u=0;u<comp;u+=2){const t=Math.min(2,comp-u),m=(u+(t-1)/2)*S,x=wx(c)+(deitado?m:0),z=wz(r)+(deitado?0:m);
        for(let k=0;k<alto;k++)poe(faces((n+u+k*3)%7,deitado),x,k*2.8+1.39,z,deitado?t*S-.05:S,2.76,deitado?S:t*S-.05,true)}
    });
    MAP.forEach((l,r)=>[...l].forEach((t,c)=>{if(t==='C'){poe(faces((c+r)%7,true),wx(c),.65,wz(r),1.6,1.3,1.5,true)}}));
    // amurada e guarda-corpo (dá para ver o mar por cima)
    const branco=std(0xe8eaec),casco=std(0x1c242e),verm=std(0x8f2a22);
    for(const s of[-1,1]){
      const bx=s*(LX-S+.15),bz=s*(LZ-S+.15),cx=(LX-S)*2,cz=(LZ-S)*2;
      poe(casco,bx,.45,0,.3,.9,cz,true);poe(casco,0,.45,bz,cx,.9,.3,true);
      for(const y of[1.25,1.6]){poe(branco,bx,y,0,.08,.08,cz);poe(branco,0,y,bz,cx,.08,.08)}
      for(let z=-cz/2;z<=cz/2;z+=2)poe(branco,bx,1.25,z,.1,.75,.1);
      for(let x=-cx/2;x<=cx/2;x+=2)poe(branco,x,1.25,bz,.1,.75,.1);
      // casco até a água
      poe(casco,s*(LX+.2),-1.7,0,.5,3.4,LZ*2+.8);poe(verm,s*(LX+.25),-3.9,0,.5,1.2,LZ*2+.8);
      poe(casco,0,-1.7,s*(LZ+.2),LX*2,3.4,.5);poe(verm,0,-3.9,s*(LZ+.25),LX*2,1.2,.5);
    }
    // proa pontuda
    const bico=new THREE.Shape();bico.moveTo(-LX,0);bico.lineTo(LX,0);bico.lineTo(0,22);
    const proa=new THREE.Mesh(new THREE.ExtrudeGeometry(bico,{depth:4.4,bevelEnabled:false}),casco);proa.rotation.x=Math.PI/2;proa.position.set(0,-.1,LZ+.4);w.add(proa);
    // torre de comando e chaminé na popa
    const pz=-LZ-6;poe(casco,0,-2.3,pz,LX*2,4.4,11);
    for(let i=0;i<4;i++){const lw=22-i*2.5,y=1.6+i*3;poe(branco,0,y,pz,lw,3,7);poe(std(0x14293b,{metalness:.8,roughness:.15}),0,y+.3,pz+3.52,lw-1,1,.06)}
    poe(std(0xc0392b),0,16.5,pz-1,3,5,3);poe(casco,0,19.3,pz-1,3.3,.8,3.3);poe(branco,7,15,pz,.25,6,.25);
    // guindastes de bordo
    const am=std(0xf2b705);
    for(const s of[-1,1])for(const f of[-.4,.4]){const x=s*(LX-S+.9),z=f*LZ*2;poe(am,x,6,z,.7,12,.7);poe(am,x-s*3.5,12,z,8,.6,.6);poe(casco,x-s*7,9.5,z,.07,5,.07)}
    // mar em todo o mapa, com ondas em movimento
    const onda=tex(256,256,g=>{g.fillStyle='#12597e';g.fillRect(0,0,256,256);for(let i=0;i<220;i++){g.strokeStyle=i%4?'rgba(110,200,230,.35)':'rgba(235,250,255,.6)';g.lineWidth=R(1,3);g.beginPath();g.arc(R(0,256),R(0,256),R(5,18),3.6,5.8);g.stroke()}});
    onda.wrapS=onda.wrapT=THREE.RepeatWrapping;onda.repeat.set(40,40);
    const mar=new THREE.Mesh(new THREE.PlaneGeometry(900,900),new THREE.MeshStandardMaterial({map:onda,roughness:.25,metalness:.45}));mar.rotation.x=-Math.PI/2;mar.position.y=-4.2;w.add(mar);
    const passo=ms=>{if(world!==w)return;onda.offset.set(ms*.000012,ms*.000025);mar.position.y=-4.2+Math.sin(ms/900)*.18;requestAnimationFrame(passo)};requestAnimationFrame(passo);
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
    const h=data.toString('utf8'),a=h.indexOf('function buildGunModel');let e=a<0?-1:h.indexOf('</script>',a);
    if(e<0){console.error('porto: NÃO ligado');return cb(null,data)}
    const limpo=h.replace('forest.frustumCulled = false; world.add(forest);',m=>m+' forest.visible = mapId !== window.PORTO;')
      .replace('const borda = c === 1 || c === W-2 || r === 1 || r === H-2;',m=>'if (mapId === window.PORTO) continue;\n    '+m);
    cb(null,Buffer.from(limpo.slice(0,e=limpo.indexOf('</script>',limpo.indexOf('function buildGunModel')))+'\n;try{('+cliente+')('+JSON.stringify(planta())+')}catch(x){console.warn("porto",x)}\n'+limpo.slice(e)));
  });
};
// libera o mapa no sorteio online (a Favela já acrescentou o 10)
const compilar=Module.prototype._compile;
Module.prototype._compile=function(s,file){
  if(path.basename(file)==='Server.js'){const a='8, 9, 10].filter';if(s.includes(a))s=s.replace(a,'8, 9, 10, 11].filter');else console.error('porto: online NÃO liberado')}
  return compilar.call(this,s,file);
};
module.exports={planta};
