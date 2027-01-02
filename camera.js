// Câmera de morte só quando EU venço o duelo final (sou o único vivo do time e elimino o último inimigo).
const fs=require('fs'),path=require('path');
const TROCAS=[
 ['function kcMorte(by, killerPeer, via, byTeam) {',' return;'],
 ["const u = fimU; if (!u || !kc || now - u.t > 2500) return 0;"," if (u.killer !== 'me' || !me.alive || [...actors, ...peers.values()].some(o => o.team === me.team && o.alive)) return 0;"]];
const ler=fs.readFile;
fs.readFile=function(p,...args){
  if(path.basename(String(p))!=='index.html')return ler.call(fs,p,...args);
  const cb=args.pop();
  return ler.call(fs,p,...args,(err,data)=>{
    if(err)return cb(err,data);
    let h=data.toString('utf8');
    for(const [alvo,extra] of TROCAS){if(!h.includes(alvo))console.error('ATENÇÃO camera.js: trecho não achado');h=h.replace(alvo,()=>alvo+extra)}
    h=h.replace("if (killer === 'me' && kc && !kc.ativo",()=>"if (false && kc && !kc.ativo");
    cb(null,Buffer.from(h));
  });
};
