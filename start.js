// Liga o lagcomp.js no Server.js (se os trechos existirem) e injeta o graficos.js no index.html.
const fs=require('fs'),path=require('path'),Module=require('module');
const file=path.join(__dirname,'Server.js');let src=fs.readFileSync(file,'utf8');
const EDITS=[
  ["if(!c.name)return;\n","if(!c.name)return;\n  if(!require('./lagcomp.js').onMessage(c,m,rooms,roleOf(c.name)==='owner'))return;\n"],
  ["const timer=setInterval(()=>{if(Date.now()-c.seen>30000)sock.destroy()},5000);","const timer=setInterval(()=>{if(Date.now()-c.seen>30000)sock.destroy()},5000);require('./lagcomp.js').attach(c);"],
  ["if(op===8)return sock.destroy();","if(op===10)require('./lagcomp.js').pong(c,p);if(op===8)return sock.destroy();"]
];
if(EDITS.every(([a])=>src.includes(a))){for(const [a,b] of EDITS)src=src.replace(a,()=>b);console.log('lagcomp ligado')}
else console.error('ATENÇÃO: Server.js mudou; lagcomp NÃO foi ligado');
// graficos.js entra no fim do script do jogo, sem depender do texto do Server.js
const ler=fs.readFile;
fs.readFile=function(p,...args){
  if(path.basename(String(p))!=='index.html')return ler.call(fs,p,...args);
  const cb=args.pop();
  return ler.call(fs,p,...args,(err,data)=>{
    if(err)return cb(err,data);
    try{
      const html=data.toString('utf8'),e=html.lastIndexOf('</script>');
      const extra=fs.readFileSync(path.join(__dirname,'graficos.js'),'utf8');
      if(e<0)return cb(null,data);
      console.log('graficos.js ligado');
      cb(null,Buffer.from(html.slice(0,e)+'\n'+extra+'\n'+html.slice(e)));
    }catch(x){console.error('graficos.js NÃO ligado:',x.message);cb(null,data)}
  });
};
const m=new Module(file,module);m.filename=file;m.paths=Module._nodeModulePaths(__dirname);m._compile(src,file);
