// Favela da Vila: mapa compacto, carregado com "node -r ./favela.js".
function planta(){
  const meia=[[2,3,2,2],[6,3,3,2],[11,3,3,2],[3,6,3,2],[11,6,2,2],[14,7,1,1],[6,8,1,3]],casas=[];
  for(const [c,r,w,h] of meia)for(const k of[[c,r,w,h],[17-c-w,19-r-h,w,h]])if(!casas.some(a=>a+''===k+''))casas.push(k);
  const g=Array.from({length:10},(_,r)=>Array.from({length:17},(_,c)=>!r||!c||c===16?'#':'.'));
  for(const [c,r,w,h] of casas)for(let y=r;y<r+h&&y<10;y++)for(let x=c;x<c+w;x++)g[y][x]='#';
  for(const c of[4,8,12])g[1][c]='A';
  g[1][1]='H';
  for(const [c,r] of[[7,5],[8,7],[2,9],[14,9]])g[r][c]='C';
  return {grade:g.map(l=>l.join('')),casas};
}
function cliente(P){
const ID=HALF_MAPS.length;HALF_MAPS.push(P.grade);MAP_NAMES[ID]='Favela da Vila';
for(const l of new Set(Object.values(MM_MAPS)))l.push(ID);
const CORES=['#e8577a','#2f9bd8','#f6b52e','#3dbb85','#a866d6','#f4753a','#2cc0c4','#e5d9bd'];
function tex(w,h,fn){const c=document.createElement('canvas');c.width=w;c.height=h;fn(c.getContext('2d'));return new THREE.CanvasTexture(c)}
const R=(a,b)=>a+Math.random()*(b-a);
function manchas(g,w,h,n){for(let i=0;i<n;i++){g.fillStyle=`rgba(${i%2?'0,0,0':'255,255,255'},${R(.03,.12)})`;g.fillRect(R(0,w),R(0,h),R(1,6),R(1,8))}}
function montar(floor){
  const w=world,LX=W*S/2,LZ=H*S/2,caixa=new THREE.BoxGeometry(1,1,1),cil=new THREE.CylinderGeometry(.5,.46,1,12),mats={};
  const std=(c,o)=>mats[c+JSON.stringify(o||0)]||=new THREE.MeshStandardMaterial(Object.assign({color:c,roughness:.82},o));
  const luz=c=>mats['l'+c]||=new THREE.MeshBasicMaterial({color:c});
  const poe=(m,x,y,z,sx,sy,sz,tiro,geo=caixa)=>{const o=new THREE.Mesh(geo,m);o.position.set(x,y,z);o.scale.set(sx,sy,sz);o.castShadow=o.receiveShadow=+cfg.q>2;w.add(o);if(tiro)solids.push(o);return o};
  const plano=(map,x,y,z,pw,ph,ry)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(pw,ph),new THREE.MeshBasicMaterial({map,transparent:true}));m.position.set(x,y,z);m.rotation.y=ry;w.add(m);return m};
  scene.fog.color.set(0xf2b58a);sky.material.color.set(0xffb98a);sun.color.set(0xffc27a);
  const chao=tex(256,256,g=>{g.fillStyle='#6f625c';g.fillRect(0,0,256,256);for(let y=0;y<256;y+=26)for(let x=(y/26%2)*-18;x<256;x+=36){g.fillStyle=`hsl(22,14%,${R(40,54)}%)`;g.beginPath();g.roundRect(x+2,y+2,32,22,7);g.fill()}manchas(g,256,256,900)});
  chao.wrapS=chao.wrapT=THREE.RepeatWrapping;chao.repeat.set(W/2,H/2);floor.material=std(0xffffff,{map:chao});
  const reboco=CORES.map(c=>tex(128,128,g=>{g.fillStyle=c;g.fillRect(0,0,128,128);manchas(g,128,128,420);g.fillStyle='#b5553a';for(let i=0;i<9;i++)g.fillRect(8+(i%3)*13+(i>5?6:0),92+(i/3|0)*8,11,6)}));
  const janela=acesa=>tex(64,64,g=>{g.fillStyle='#fff';g.fillRect(0,0,64,64);g.fillStyle=acesa?'#ffd978':'#27475f';g.fillRect(6,6,52,52);g.fillStyle='#fff';g.fillRect(30,6,4,52);g.fillRect(6,30,52,4)});
  const J=[janela(0),janela(1)],porta=tex(64,128,g=>{g.fillStyle='#f3eee4';g.fillRect(0,0,64,128);g.fillStyle='#7b4526';g.fillRect(6,6,52,122);g.fillStyle='#5e3219';for(const y of[16,70])g.fillRect(14,y,36,42);g.fillStyle='#ffd21f';g.fillRect(46,66,6,6)});
  const nomes=['MERCADINHO','AÇAÍ','PADARIA','BAR DA LU','OFICINA','SALÃO'];
  P.casas.forEach(([c,r,cw,ch],n)=>{const x=wx(c)+(cw-1)*S/2,z=wz(r)+(ch-1)*S/2,lx=cw*S,lz=ch*S,a=cw===1?3:n%3?5.4:3.4;
    tops.push({c0:c,c1:c+cw-1,r0:r,r1:r+ch-1,eave:a,z,top:()=>a});
    poe(std(0xffffff,{map:reboco[n%8]}),x,a/2,z,lx,a,lz,true);
    poe(std(0x8f8880),x,a,z,lx+.3,.18,lz+.3,true);
    for(const [fx,fz,lado,ry] of[[0,lz/2,lx,0],[0,-lz/2,lx,Math.PI],[lx/2,0,lz,Math.PI/2],[-lx/2,0,lz,-Math.PI/2]]){
      const nx=Math.sin(ry),nz=Math.cos(ry),vx=nz,vz=-nx,v=Math.max(1,lado/2.3|0);
      for(let j=0;j<v;j++)for(let andar=0;andar<(a>4?2:1);andar++){const d=-lado/2+(j+.5)*lado/v,px=x+fx+vx*d+nx*.03,pz=z+fz+vz*d+nz*.03;
        if(!andar&&(j+n)%2===0){plano(porta,px,1.05,pz,1,2.1,ry);continue}
        plano(J[(n+j+andar)%3?0:1],px,andar*2.6+1.65,pz,1,1,ry);
        poe(std(0x6b4a33),px+nx*.12,andar*2.6+1.08,pz+nz*.12,Math.abs(vx)*1.1+.2,.16,Math.abs(vz)*1.1+.2);
        if((n+j)%3===0)for(const q of[-.3,0,.3])poe(luz(q?0xff5d8f:0x3fae4a),px+nx*.15+vx*q,andar*2.6+1.24,pz+nz*.15+vz*q,.18,.18,.18)}
      if(n%2===0&&ry===0){const t=nomes[(n/2)%6];plano(tex(256,64,g=>{g.fillStyle=CORES[(n+3)%8];g.fillRect(0,0,256,64);g.strokeStyle='#fff';g.lineWidth=6;g.strokeRect(3,3,250,58);g.fillStyle='#fff';g.font='900 32px system-ui';g.textAlign='center';g.fillText(t,128,44)}),x,2.55,z+lz/2+.07,Math.min(lx-.3,3),.7,0);
        for(let q=0;q<6;q++)poe(std(q%2?0xffffff:0xe23d3d),x-1.25+q*.5,2.14,z+lz/2+.35,.5,.07,.7)}}
    poe(std(0x1769c9,{roughness:.35}),x+lx*.22,a+.6,z-lz*.2,1.1,1,1.1,true,cil);
    poe(std(0x2b3036),x-lx*.3,a+.9,z,.06,1.8,.06);poe(std(0xd8d8d8),x-lx*.3,a+1.8,z,.7,.45,.06);
  });
  MAP.forEach((l,r)=>[...l].forEach((t,c)=>{if(t==='C'){const m=std([0x2f9bd8,0xf6b52e,0xe8577a][(c+r)%3],{metalness:.35});poe(m,wx(c),.65,wz(r),1.5,1.3,1.5,true,cil);for(const y of[.35,.95])poe(std(0x30343a),wx(c),y,wz(r),1.56,.07,1.56,false,cil)}
    else if(t==='#'&&(!c||!r||c===W-1||r===H-1))poe(std(0xffffff,{map:reboco[(c+r>>1)%8]}),wx(c),2,wz(r),S,4,S,true)}));
  const grafite=['FAVELA VIVE','PAZ','BRASIL','NOSSA VILA'].map(t=>tex(256,128,g=>{for(let i=0;i<22;i++){g.fillStyle=CORES[i%7];g.beginPath();g.arc(R(30,226),R(30,98),R(8,28),0,7);g.fill()}g.font='italic 900 '+(t.length>6?34:58)+'px system-ui';g.textAlign='center';g.lineWidth=8;g.strokeStyle='#14141c';g.strokeText(t,128,80);g.fillStyle='#fff';g.fillText(t,128,80)}));
  grafite.forEach((m,i)=>{const s=i%2?1:-1;if(i<2)plano(m,s*(LX-S-.03),1.9,0,6,3,-s*Math.PI/2);else plano(m,0,1.9,s*(LZ-S-.03),6,3,s>0?Math.PI:0)});
  // bandeirinhas e varais de luz
  for(const r of[2,5,9,13,16]){const z=wz(r);for(let i=0;i<=40;i++){const k=i/40,x=-LX+S+k*(2*LX-2*S),y=5.9-Math.sin(k*Math.PI*4)**2*.6;
    poe(luz(CORES[i%7]),x,y-.18,z,.34,.3,.03);if(i%4===0)poe(luz(0xfff0b0),x,y+.02,z+.25,.13,.13,.13)}}
  const q=plano(tex(256,256,g=>{g.strokeStyle='#fff';g.lineWidth=7;g.beginPath();g.arc(128,128,96,0,7);g.stroke();g.beginPath();g.moveTo(0,128);g.lineTo(256,128);g.stroke();g.fillStyle='#ffd21f';g.beginPath();g.arc(128,128,20,0,7);g.fill()}),0,.02,0,7,7,0);q.rotation.x=-Math.PI/2;
  // morro ao fundo com casinhas empilhadas
  for(let i=0;i<190;i++){const a=i*2.399,f=i%5,d=1.25+f*.22,x=Math.cos(a)*LX*d*1.15,z=Math.sin(a)*LZ*d*1.15,y=f*2.8;
    if(Math.abs(x)<LX+2.5&&Math.abs(z)<LZ+2.5)continue;const s=R(2.6,4);
    poe(std(CORES[i%8]),x,y+s/2,z,s,s,s);poe(std(0x6f8f55),x,y/2-.1,z,s+1.4,Math.max(.2,y),s+1.4);poe(luz(i%3?0xffe09a:0x25384a),x-Math.sign(x)*(s/2+.03),y+s/2,z,.05,.8,.8)}
}
const novo=mapaNovo;mapaNovo=function(k,floor){if(k+6===ID)return montar(floor);return novo.apply(this,arguments)};
// sem botão no lobby: a Favela entra no sorteio (ranqueada, treino e online) e na escolha da sala privada
const mini=document.createElement('canvas'),linhas=P.grade.concat(P.grade.slice(0,-1).reverse().map(l=>[...l].reverse().join('')));
mini.width=linhas[0].length*4;mini.height=linhas.length*4;const g=mini.getContext('2d');
linhas.forEach((l,r)=>[...l].forEach((t,c)=>{g.fillStyle={'#':'#3286e8',C:'#c9813a',A:'#8fd0ff'}[t]||'#3f9a24';g.fillRect(c*4,r*4,4,4)}));
(window.miniMapa||={})[ID]=mini;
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
