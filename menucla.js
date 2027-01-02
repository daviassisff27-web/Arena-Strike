// Sobe o botão CLÃ para o topo do menu lateral (no fim ele ficava fora da tela).
const fs=require('fs'),path=require('path');
const ler=fs.readFile;
const js="<script>addEventListener('load',()=>{const m=document.getElementById('side'),b=m&&[...m.children].find(x=>x.textContent==='🛡️ CLÃ');if(b)m.insertBefore(b,m.children[1])})</script>\n</head>";
fs.readFile=function(p,...args){
  if(path.basename(String(p))!=='index.html')return ler.call(fs,p,...args);
  const cb=args.pop();
  return ler.call(fs,p,...args,(err,data)=>err?cb(err,data):cb(null,Buffer.from(data.toString('utf8').replace('</head>',()=>js))));
};
