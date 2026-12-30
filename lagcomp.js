// Validação de tiros no servidor com rewind limitado.
// LAG_MODE=log (padrão) só registra o que seria recusado; LAG_MODE=on recusa de verdade.
const fs=require('fs'),path=require('path'),vm=require('vm');
const S=2.4, INTERP=100, MAX_REWIND=250, SLACK=80, KEEP=1200;
// intervalo mínimo entre tiros (ms) de cada arma
const RATE={scar:150,ump:105,deagle:420,doze:950,ak47:165};
let MAPS=[];
try{const h=fs.readFileSync(path.join(__dirname,'index.html'),'utf8'),a=h.indexOf('const HALF_MAPS = ['),b=h.indexOf('\n];',a);
  // os mapas são ampliados pela mesma função usada no jogo
  const fim=h.indexOf('// ---------- fim da expansão ----------',b),ex=h.indexOf('function expandirMapa',b);
  const expandir=ex>0&&fim>ex?vm.runInNewContext('('+h.slice(ex,fim).trim()+')'):null;
  MAPS=vm.runInNewContext(h.slice(h.indexOf('[',a),b+2)).map((m,i)=>{const half=expandir?expandir(m,i).g:m;return half.concat(half.slice(0,-1).reverse().map(r=>[...r].reverse().join('')))})}
catch(e){console.error('lagcomp: sem mapas, paredes não serão conferidas',e.message)}
const stats={ok:0,no:{}};
const now=()=>Date.now();
// ping medido pelo próprio servidor: o cliente não informa horário nenhum
function attach(c){
  c.lag={rtts:[],sent:new Map(),seq:0,hist:new Map(),next:0};
  const t=setInterval(()=>{if(c.sock.destroyed)return clearInterval(t);const id=++c.lag.seq,b=Buffer.alloc(6);b[0]=0x89;b[1]=4;b.writeUInt32BE(id,2);
    c.lag.sent.set(id,now());if(c.lag.sent.size>10)c.lag.sent.delete(c.lag.sent.keys().next().value);c.sock.write(b)},1000);
  t.unref?.();
}
function pong(c,p){if(!c.lag||p.length!==4)return;const id=p.readUInt32BE(0),at=c.lag.sent.get(id);if(at===undefined)return;
  c.lag.sent.delete(id);c.lag.rtts.push(now()-at);if(c.lag.rtts.length>8)c.lag.rtts.shift()}
const rtt=c=>{const v=[...(c.lag?.rtts||[])].sort((a,b)=>a-b);return v.length?v[v.length>>1]:100};
const rewindOf=c=>Math.min(MAX_REWIND,rtt(c)+INTERP);
function record(c,r,d,t=now()){
  if(!d||!Number.isFinite(+d.x)||!Number.isFinite(+d.z))return;
  let h=c.lag.hist.get(r);if(!h)c.lag.hist.set(r,h=[]);
  h.push({t,x:+d.x,z:+d.z,yaw:+d.yaw,tm:d.tm,hp:d.hp===undefined?100:+d.hp});
  while(h.length>1&&(h.length>90||h[1].t<t-KEEP))h.shift();
}
// posição no instante t, interpolada entre as duas amostras vizinhas
function at(h,t){
  let i=h.length-1;while(i>0&&h[i].t>t)i--;
  const a=h[i],b=h[i+1];
  if(!b||t<=a.t||b.t-a.t>400||Math.hypot(b.x-a.x,b.z-a.z)>6)return a; // parado, sem pacotes ou renasceu
  const k=(t-a.t)/(b.t-a.t);return {...a,x:a.x+(b.x-a.x)*k,z:a.z+(b.z-a.z)*k};
}
function wall(map,x,z){const c=Math.round(x/S+(map[0].length-1)/2),r=Math.round(z/S+(map.length-1)/2);return map[r]?.[c]==='#'}
function clear(map,a,b){const n=Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/.3);for(let i=1;i<n;i++)if(wall(map,a.x+(b.x-a.x)*i/n,a.z+(b.z-a.z)*i/n))return false;return true}
// devolve '' se o tiro é possível, ou o motivo da recusa
function check(shooter,target,r,d,map,t=now()){
  const hs=shooter.lag?.hist.get(r),ht=target.lag?.hist.get(r);if(!hs?.length||!ht?.length)return 'sem posição';
  const gun=String(d.gun||''),dmg=Number(d.dmg);
  if(!(dmg>0&&dmg<=(gun==='doze'?100:68)))return 'dano impossível';
  // cadência: tolera até 3 tiros chegando juntos (oscilação de ping)
  const step=(RATE[gun]||100)*.85;if(shooter.lag.next-t>step*2)return 'cadência';
  shooter.lag.next=Math.max(shooter.lag.next,t)+step;
  const me=hs[hs.length-1];
  if(me.hp<=0&&!hs.some(s=>s.hp>0&&s.t>t-MAX_REWIND))return 'atirador morto';
  const back=rewindOf(shooter);let why='alvo morto';
  for(const off of [0,-SLACK,SLACK,-SLACK/2,SLACK/2]){
    const p=at(ht,t-Math.min(MAX_REWIND,Math.max(0,back+off)));
    if(p.hp<=0)continue;
    if(me.tm!==undefined&&me.tm===p.tm){why='mesmo time';continue}
    const dx=p.x-me.x,dz=p.z-me.z,dist=Math.hypot(dx,dz);
    if(dist>(gun==='doze'?25:80)){why='longe demais';continue}
    // direção: folga grande, porque a mira chega atrasada ao servidor
    if(dist>3&&!hs.filter(s=>s.t>t-400).concat(me).some(s=>!Number.isFinite(s.yaw)||(-Math.sin(s.yaw)*dx-Math.cos(s.yaw)*dz)/dist>.5)){why='mirando para outro lado';continue}
    if(map){const px=-dz/dist*.4,pz=dx/dist*.4;
      if(![0,1,-1].some(k=>clear(map,me,{x:p.x+px*k,z:p.z+pz*k}))){why='atrás da parede';continue}}
    return '';
  }
  return why;
}
// chamado pelo servidor para cada mensagem; false = descartar
function onMessage(c,m,rooms,isOwner){
  if(!c.lag)return true;
  const r=String(m.r||'').slice(0,60),room=rooms.get(r);if(!room||!c.rooms.has(r))return true;
  if(m.t==='pres'){record(c,r,m.d);if(Number.isInteger(m.d?.mp))c.lag.mp=m.d.mp;return true}
  if(m.t!=='emit'||m.topic!=='hit'||isOwner)return true;
  const target=[...room.members].find(x=>x.id===m.d?.target);if(!target||target===c)return false;
  const why=check(c,target,r,m.d,MAPS[room.maps?.[room.cur]??c.lag.mp]);
  if(!why){stats.ok++;return true}
  stats.no[why]=(stats.no[why]||0)+1;return process.env.LAG_MODE!=='on';
}
setInterval(()=>{if(stats.ok||Object.keys(stats.no).length){console.log('lagcomp',process.env.LAG_MODE==='on'?'ativo':'só registrando',JSON.stringify(stats));stats.ok=0;stats.no={}}},60000).unref();
module.exports={attach,pong,onMessage,check,record,rewindOf,MAPS};
