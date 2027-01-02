// Skins novas (ids 8 a 17). Carregado pelo nascer.js.
const fs=require('fs'),path=require('path'),Module=require('module');
const LISTA="{ name:'Oceano', rar:'Rara', color:0x1fb6c9 }, { name:'Toxina', rar:'Épica', color:0x7dff2a },"
 +" { name:'Sakura', rar:'Épica', color:0xff9ec4 }, { name:'Galáxia', rar:'Lendária', color:0x7a5cff },"
 +" { name:'Magma', rar:'Mítica', color:0xff5a00 }, { name:'Aurora', rar:'Suprema', color:0x2affd0 },"
 +" { name:'Ônix', rar:'Incomum', color:0x2a2e38 }, { name:'Coral', rar:'Rara', color:0xff8a5c },"
 +" { name:'Tempestade', rar:'Épica', color:0x3a3a7a }, { name:'Prisma', rar:'Suprema', color:0xff4fa3 }";
const ARTE=`  if (i === 8) { bg('#032b4a','#0a6c8f','#19b7c4'); for (let k=0;k<26;k++) { g.strokeStyle = k%3 ? 'rgba(150,235,255,.5)' : '#eaffff'; g.lineWidth = 2+R(4); g.beginPath(); const y = k*10; g.moveTo(0,y); for (let x=0;x<=256;x+=16) g.lineTo(x, y+Math.sin(x/20+k)*9); g.stroke(); } }
  if (i === 9) { bg('#0b1206','#16240a'); blob('#2f4d0f',25,28,6); veins('#7dff2a',10,4); veins('#e6ff5c',4,2); [g,e].forEach(c => { c.fillStyle = '#9dff3a'; for (let k=0;k<30;k++) { c.beginPath(); c.arc(R(256),R(256),2+R(6),0,7); c.fill(); } }); }
  if (i === 10) { bg('#ffe3ee','#ffb3cf','#fff4f8'); veins('#6b3a2a',5,4); blob('#ff6fa5',45,11,5); blob('#ffffff',30,7,5); }
  if (i === 11) { bg('#05031a','#2a0f5e','#07224d'); blob('rgba(255,80,200,.22)',14,45,8); blob('rgba(60,170,255,.22)',14,40,8); [g,e].forEach(c => { for (let k=0;k<160;k++) { c.fillStyle = k%5 ? '#ffffff' : '#ffd86b'; const s = k%11 ? 1.5 : 4; c.fillRect(R(256),R(256),s,s); } }); }
  if (i === 12) { bg('#140604','#2b0c05'); blob('#3d1a10',40,26,6); veins('#ff4a00',14,7); veins('#ffb300',10,3); veins('#fff1a8',4,1.5); }
  if (i === 13) { bg('#020b1c','#06203a'); [g,e].forEach(c => ['#2affd0','#43a8ff','#b45cff','#7dff8a'].forEach((cor,j) => { c.strokeStyle = cor; c.lineWidth = 16; c.shadowColor = cor; c.shadowBlur = 20; c.beginPath(); for (let x=0;x<=256;x+=8) c.lineTo(x, 34+j*62+Math.sin(x/40+j*2)*22); c.stroke(); c.shadowBlur = 0; })); }
  if (i === 14) { bg('#060608','#17171d','#05050a'); blob('#000000',26,26,5); veins('#dfe3ea',10,3); veins('#8f97a8',5,2); }
  if (i === 15) { bg('#ff8a5c','#ffb37a','#2ad9c9'); blob('#ff5f3a',22,24,6); blob('#2ad9c9',14,18,6); veins('#ffffff',8,2); }
  if (i === 16) { bg('#0a0e2a','#1c1440','#05061a'); blob('rgba(60,40,120,.5)',20,30,5); veins('#dfe8ff',9,3); veins('#8fd6ff',5,2); }
  if (i === 17) { bg('#05020a','#140620'); ['#ff4fa3','#ffd24a','#4fffb0','#4fa3ff','#c14fff'].forEach((cor,j) => blob(cor,6,30-j*2,5)); veins('#ffffff',8,2); }
`;
const CLIENTE=[
 ['color:0xd01828, glow:0x70080c }];','color:0xd01828, glow:0x70080c }, '+LISTA+'];'],
 ['  // acabamento de todas as skins:',ARTE+'  // acabamento de todas as skins:'],
 ['[1,2,3,7].forEach(i => { const m = skinCache[i]','[1,2,3,7,9,11,12,13,16,17].forEach(i => { const m = skinCache[i]']];
const SERVIDOR=[
 ["'Comum', 'Incomum', 'Rara', 'Mítica']","'Comum', 'Incomum', 'Rara', 'Mítica', 'Rara', 'Épica', 'Épica', 'Lendária', 'Mítica', 'Suprema', 'Incomum', 'Rara', 'Épica', 'Suprema']"],
 ["'sk:7': 10000,","'sk:7': 10000, 'sk:8': 1000, 'sk:9': 2500, 'sk:10': 2500, 'sk:11': 5000, 'sk:12': 10000, 'sk:13': 20000, 'sk:14': 800, 'sk:15': 1000, 'sk:16': 2500, 'sk:17': 20000,"]];
function trocar(s,lista,onde){for(const [a,b] of lista){if(!s.includes(a))console.error('ATENÇÃO skins.js ('+onde+'): trecho não achado '+a);s=s.replace(a,()=>b)}return s}
const ler=fs.readFile;
fs.readFile=function(p,...args){
  if(path.basename(String(p))!=='index.html')return ler.call(fs,p,...args);
  const cb=args.pop();
  return ler.call(fs,p,...args,(err,data)=>{if(err)return cb(err,data);cb(null,Buffer.from(trocar(data.toString('utf8'),CLIENTE,'jogo')))});
};
const compilar=Module.prototype._compile;
Module.prototype._compile=function(s,file){
  if(path.basename(file)==='Server.js')s=trocar(s,SERVIDOR,'servidor');
  return compilar.call(this,s,file);
};
