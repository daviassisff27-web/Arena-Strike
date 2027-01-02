// Início do round: cada equipe (jogadores e bots) nasce junta no centro da própria base.
const fs=require('fs'),path=require('path');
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
const ler=fs.readFile;
fs.readFile=function(p,...args){
  if(path.basename(String(p))!=='index.html')return ler.call(fs,p,...args);
  const cb=args.pop();
  return ler.call(fs,p,...args,(err,data)=>{
    if(err)return cb(err,data);
    const h=data.toString('utf8');
    if(!h.includes(ALVO))console.error('ATENÇÃO nascer.js: trecho não achado');
    cb(null,Buffer.from(h.replace(ALVO,()=>'zerarAbates();'+juntar+'const c=rig.position;')));
  });
};
