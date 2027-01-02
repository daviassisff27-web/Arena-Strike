// Início do round: eu e minha equipe nascemos no centro da nossa base, dentro da mesma parede invisível.
const fs=require('fs'),path=require('path');
const ALVO='zerarAbates();const c=rig.position;';
const juntar=`
    {const L=spawns[me.team];if(L.length){
      const mc=L.reduce((s,p)=>s+p[0],0)/L.length,mr=L.reduce((s,p)=>s+p[1],0)/L.length;
      // casa de nascimento mais perto do meio da base (nunca dentro de parede)
      const [bc,br]=L.reduce((a,p)=>Math.hypot(p[0]-mc,p[1]-mr)<Math.hypot(a[0]-mc,a[1]-mr)?p:a);
      const por=(v,ang,d)=>{v.x=wx(bc)+Math.cos(ang)*d;v.z=wz(br)+Math.sin(ang)*d;collide(v,.34)};
      por(rig.position,Math.random()*6.28,.7);
      actors.filter(b=>b.team===me.team).forEach((b,i)=>{por(b.pos,i*1.8,1.6);b.mesh.position.copy(b.pos)});
    }}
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
