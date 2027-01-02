// Início do round: cada equipe (jogadores e bots) nasce junta no centro da própria base.
const fs=require('fs'),path=require('path');
require('./porto.js'); // mapa Navio Cargueiro
require('./skins.js'); // skins novas
const ALVO='zerarAbates();const c=rig.position;';
const juntar=`
    {const centro=t=>{const L=spawns[t];if(!L.length)return null;
      const mc=L.reduce((s,p)=>s+p[0],0)/L.length,mr=L.reduce((s,p)=>s+p[1],0)/L.length;
      // casa de nascimento mais perto do meio da base (nunca dentro de parede)
      return L.reduce((a,p)=>Math.hypot(p[0]-mc,p[1]-mr)<Math.hypot(a[0]-mc,a[1]-mr)?p:a)};
    const por=(v,c,ang,d)=>{v.x=wx(c[0])+Math.cos(ang)*d;v.z=wz(c[1])+Math.sin(ang)*d;collide(v,.34)};
    const meu=centro(me.team);if(meu)por(rig.position,meu,Math.random()*6.28,.7);
    const n=[0,0];actors.forEach(b=>{const c=centro(b.team);if(c){por(b.pos,c,n[b.team]++*1.8,1.6);b.mesh.position.copy(b.pos)}});
    }
    `;
// bases limpas: sem carros, barracas, caixas, kits, postes nem arbustos nas 4 fileiras de cada base
const MAPA='MAP = half.concat(mirror); H = MAP.length; W = MAP[0].length;';
const LIMPAR="\n  MAP = MAP.map((l,r) => (r >= 1 && r <= 4) || (r >= H-5 && r <= H-2) ? l.replace(/[CH]/g,'.') : l);";
const ENFEITE='const borda = c === 1 || c === W-2 || r === 1 || r === H-2;';
const SEM_ENFEITE='if (r <= 4 || r >= H-5) continue;\n    ';
const ler=fs.readFile;
fs.readFile=function(p,...args){
  if(path.basename(String(p))!=='index.html')return ler.call(fs,p,...args);
  const cb=args.pop();
  return ler.call(fs,p,...args,(err,data)=>{
    if(err)return cb(err,data);
    let h=data.toString('utf8');
    // ALVO é criado pelo partida.js, que roda antes deste trecho
    for(const a of [ALVO,MAPA,ENFEITE])if(!h.includes(a))console.error('ATENÇÃO nascer.js: trecho não achado '+a);
    h=h.replace(ALVO,()=>'zerarAbates();'+juntar+'const c=rig.position;')
      .replace(MAPA,()=>MAPA+LIMPAR).replace(ENFEITE,()=>SEM_ENFEITE+ENFEITE);
    cb(null,Buffer.from(h));
  });
};
