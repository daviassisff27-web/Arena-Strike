// Câmera de morte só na eliminação que fecha a rodada (de qualquer jogador ou bot).
const fs=require('fs'),path=require('path');
const TROCAS=[
 ['function kcMorte(by, killerPeer, via, byTeam) {',' return;']];
// botão "Jogar novamente": o jogo fecha a partida sozinho depois de 4s, então guarda o modo antes
const BOTAO="btn('Jogar novamente', () => { if (!inGame && !window.inRoom?.()) $('quick').click(); });";
const NOVO=`const fila = matched?.n;
  btn('Jogar novamente', () => {
    if (window.inRoom?.()) { if (inGame && solo) $('quit').click(); return; } // sala privada: volta para a sala
    if (fila) { if (inGame) $('quit').click(); setTimeout(() => mmStart(fila), 500); } // fila: procura outra partida
    else if (solo) { if (inGame) $('quit').click(); setTimeout(() => $('quick').click(), 500); }
    else if (!inGame) $('quick').click(); // se ainda está na partida, a próxima já começa
  });`;
const ler=fs.readFile;
fs.readFile=function(p,...args){
  if(path.basename(String(p))!=='index.html')return ler.call(fs,p,...args);
  const cb=args.pop();
  return ler.call(fs,p,...args,(err,data)=>{
    if(err)return cb(err,data);
    let h=data.toString('utf8');
    for(const [alvo,extra] of TROCAS){if(!h.includes(alvo))console.error('ATENÇÃO camera.js: trecho não achado');h=h.replace(alvo,()=>alvo+extra)}
    h=h.replace("if (killer === 'me' && kc && !kc.ativo",()=>"if (false && kc && !kc.ativo");
    if(!h.includes(BOTAO))console.error('ATENÇÃO camera.js: botão Jogar novamente não achado');
    h=h.replace(BOTAO,()=>NOVO);
    cb(null,Buffer.from(h));
  });
};
