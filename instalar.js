// Garante que a página aponte para o manifest, o ícone e o service worker (necessários para instalar como app).
const fs=require('fs'),path=require('path');
const pagina=path.join(__dirname,'index.html');
const ler=fs.readFile;
function ajustar(html){
  let extra='';
  if(!/rel\s*=\s*["']?manifest\b/i.test(html))extra+='<link rel="manifest" href="./manifest.json">';
  if(!/rel\s*=\s*["']?(shortcut )?icon\b/i.test(html))extra+='<link rel="icon" sizes="192x192" href="./icon-192.png">';
  if(!/serviceWorker\s*\.\s*register/.test(html))extra+="<script>if('serviceWorker' in navigator)navigator.serviceWorker.register('./service-worker.js').catch(e=>console.warn(e));</script>";
  if(!extra)return html;
  console.log('instalar.js: itens de instalação adicionados');
  return html.replace(/<meta\b|<title\b|<\/head>/i,m=>extra+m);
}
fs.readFile=function(p,...args){
  if(path.resolve(String(p))!==pagina)return ler.call(fs,p,...args);
  const cb=args.pop();
  return ler.call(fs,p,...args,(err,data)=>{
    if(err)return cb(err,data);
    cb(null,Buffer.from(ajustar(data.toString('utf8'))));
  });
};
