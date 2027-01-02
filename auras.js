// Auras novas: Esmeralda, Prateada, Solar e Nebulosa. Mesma técnica do skins.js.
const fs=require('fs'),path=require('path'),Module=require('module');
const LISTA="['esmeralda','Esmeralda','Rara',1500,0x14ff7a,0x0a6b3a,'rise'],['prata','Prateada','Épica',5000,0xcfe8ff,0xffffff,'espiral'],"
 +"['solar','Solar','Lendária',5000,0xffe34a,0xfff6c8,'subida+órbita'],['nebulosa','Nebulosa','Mítica',10000,0x9a5cff,0x2ad9c9,'fumaça+órbita'],";
const FX=",\n esmeralda:{ring:0x14ff7a,beam:0x0a9b4a,layers:[L('flame',0x0aff6a,20,rise(.6,1.2,.32,.6,.26,.5)),L('glow',0x7dffb0,28,rise(.4,2.1,.2,.7,.07,.08)),L('shard',0x14ff9a,8,(i,s,t)=>{const[x,z]=polar(i*TAU/8+t*.3,.7);return[x,.1+s*.15,z,.15,.3+s*.2,.9,(s-.5)*.6]},false)]},\n"
 +" prata:{ring:0xcfe8ff,beam:0xe6f4ff,layers:[L('glow',0xdfefff,60,helix(2,2,.28,.62,.16)),L('shard',0xbfe0ff,10,(i,s,t)=>{const[x,z]=polar(i*TAU/10+t*.4,.66);return[x,.12+s*.2,z,.12,.26+s*.18,.9,(s-.5)*.7]},false),L('star',0xffffff,16,orbit(.5,.2,2,.15,.5))]},\n"
 +" solar:{ring:0xffe34a,beam:0xfff6c8,layers:[L('glow',0xffe34a,50,helix(2,1.3,.22,.68,.17)),L('star',0xfff6c8,24,orbit(.62,.15,2.1,.22,.5)),L('flame',0xffcf3a,16,rise(.5,1.1,.38,.62,.22,.5,.7)),L('glow',0xffffff,20,rise(.4,2.3,.2,.78,.06,.07))]},\n"
 +" nebulosa:{ring:0x9a5cff,beam:0x2ad9c9,layers:[L('smoke',0x3a1a6b,16,puff(.16,1.9,.55,.85,.8)),L('smoke',0x0a8f8a,10,puff(.2,1.5,.6,.7,.6)),L('glow',0x2ad9c9,50,helix(3,2.4,.24,.7,.15)),L('star',0xd9b8ff,18,orbit(.66,.12,2.2,.18,-.35))]}";
const CLIENTE=[
 ["['cosmo','Cósmica','Mítica',10000,0x7b5cff,0x3ffcff,'orbit'],\n['fenix','Fênix Imortal'",
  "['cosmo','Cósmica','Mítica',10000,0x7b5cff,0x3ffcff,'orbit'],\n"+LISTA+"['fenix','Fênix Imortal'"],
 ["zapMove(.55,.3,.75))]}\n};","zapMove(.55,.3,.75))]}"+FX+"\n};"],
 ["cat==='au'?AURAS.slice(0,10).map(","cat==='au'?AURAS.filter(a=>a[2]!=='Suprema').map("]];
const SERVIDOR=[
 ["'au:cosmo': 10000,","'au:cosmo': 10000, 'au:esmeralda': 1500, 'au:prata': 5000, 'au:solar': 5000, 'au:nebulosa': 10000,"],
 ["Math.floor((Date.now() - 3 * 36e5) / 864e5) % 10","Math.floor((Date.now() - 3 * 36e5) / 864e5) % Object.keys(PRICE).filter((k) => k.startsWith('au:') && !EXCL.includes(k)).length"]];
function trocar(s,lista,onde){for(const [a,b] of lista){if(!s.includes(a))console.error('ATENÇÃO auras.js ('+onde+'): trecho não achado '+a);s=s.replace(a,()=>b)}return s}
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
