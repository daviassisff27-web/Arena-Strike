// Ranqueada por modo: Dominação, Ponto Quente e Eliminação contra bots, valendo pontos.
const fs=require('fs'),path=require('path'),Module=require('module');
// pontos em triplo nas vitórias; contra bots sem limite de pontos nem de tempo (derrotas continuam iguais)
const PONTOS=[
 ['[40, 32, 25, 20, 15, 12][tier] + perf','[120, 96, 75, 60, 45, 36][tier] + perf'],
 ['Math.min(delta, allowPts, 15)','delta'],
 ['Number(E.BOT_MIN_MATCH_MS ?? 45000)','0'],
 ['Number(E.BOT_COOLDOWN_MS ?? 30000)','0']];
const compilar=Module.prototype._compile;
Module.prototype._compile=function(s,file){
  if(path.basename(file)==='Server.js')for(const [a,b] of PONTOS){if(!s.includes(a))console.error('ATENÇÃO rankmodos.js: pontos não ligados '+a);s=s.replace(a,()=>b)}
  return compilar.call(this,s,file);
};
const TROCAS=[
 ['window.domStart = kind => esperar(() => domEntrar(kind));',
  "\nwindow.domRank = kind => esperar(() => { domEntrar(kind); dom.rank = true; window.NET?.botStart?.(4); });"],
 ['function domStop() {',' dom.rank = false;'],
 // envia o placar antes do endMatch zerar os abates, e já abre a próxima partida
 ['function domEnd(a, b, now) {',' if (dom.rank && !dom.net && !dom.solo && a !== b) { window.NET?.botResult?.(a, b, me.team, me.k, me.d); window.NET?.botStart?.(4); }'],
 ['const fechar=f=>()=>{close();f()};',`
  const porModo=(i,n,k)=>[i,n,'4v4 contra bots · vale pontos',()=>{close();window.domRank(k)}];
  PAGES.porModo=['Ranqueada: escolha o modo',[['🏆','Mata-mata 4v4','Vale pontos de patente',()=>{close();mmStart(4)}],porModo('🚩','Dominação','dom'),porModo('🔥','Ponto Quente','hot'),porModo('💀','Eliminação','elim')]];
  PAGES.main[1].splice(3,0,['🏅','Ranqueada por modo','Dominação, Ponto Quente, Eliminação',()=>showModes('porModo')]);`]];
const ler=fs.readFile;
fs.readFile=function(p,...args){
  if(path.basename(String(p))!=='index.html')return ler.call(fs,p,...args);
  const cb=args.pop();
  return ler.call(fs,p,...args,(err,data)=>{
    if(err)return cb(err,data);
    let h=data.toString('utf8');
    for(const [alvo,extra] of TROCAS){if(!h.includes(alvo))console.error('ATENÇÃO rankmodos.js: trecho não achado '+alvo);h=h.replace(alvo,()=>alvo+extra)}
    cb(null,Buffer.from(h));
  });
};
