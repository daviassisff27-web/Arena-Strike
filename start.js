// Liga o lagcomp.js no Server.js sem alterar o arquivo. Se algum trecho mudar, o jogo sobe sem a validação.
const fs=require('fs'),path=require('path'),Module=require('module');
const file=path.join(__dirname,'Server.js');let src=fs.readFileSync(file,'utf8');
const EDITS=[
  ["if(!c.name)return;\n","if(!c.name)return;\n  if(!require('./lagcomp.js').onMessage(c,m,rooms,roleOf(c.name)==='owner'))return;\n"],
  ["const timer=setInterval(()=>{if(Date.now()-c.seen>30000)sock.destroy()},5000);","const timer=setInterval(()=>{if(Date.now()-c.seen>30000)sock.destroy()},5000);require('./lagcomp.js').attach(c);"],
  ["  return html}\nfunction handle(c,m){","  {const e=html.lastIndexOf('</script>');html=html.slice(0,e)+'\\n'+fs.readFileSync(path.join(__dirname,'graficos.js'),'utf8')+'\\n'+html.slice(e)}\n  return html}\nfunction handle(c,m){"],
  ["if(op===8)return sock.destroy();","if(op===10)require('./lagcomp.js').pong(c,p);if(op===8)return sock.destroy();"]
];
if(EDITS.every(([a])=>src.includes(a))){for(const [a,b] of EDITS)src=src.replace(a,()=>b);console.log('lagcomp ligado')}
else console.error('ATENÇÃO: Server.js mudou; lagcomp NÃO foi ligado');
const m=new Module(file,module);m.filename=file;m.paths=Module._nodeModulePaths(__dirname);m._compile(src,file);
