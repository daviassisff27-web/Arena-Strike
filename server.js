// Arena Strike: servidor do jogo e das partidas online (um arquivo só, sem bibliotecas)
(async()=>{
const http=await import('node:http'), fs=await import('node:fs'), path=await import('node:path');
const {createHash,randomBytes}=await import('node:crypto');
const DIR=path.dirname(path.resolve(process.argv[1]));
const CLIENT="// Liga o jogo ao servidor de partidas (mesmas chamadas que ele j\u00e1 usava)\n(()=>{\n  const rooms=new Map(); let ws, myId='';\n  const out=o=>{if(ws?.readyState===1)ws.send(JSON.stringify(o))};\n  function connect(){\n    ws=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/ws');\n    ws.onopen=()=>rooms.forEach(r=>r.hello());\n    ws.onclose=()=>{rooms.forEach(r=>r.drop());setTimeout(connect,1500)};\n    ws.onmessage=e=>{const m=JSON.parse(e.data);rooms.get(m.r)?.receive(m)};\n  }\n  function make(name){\n    let mine={}, timer=0, id='me';\n    const others=new Map(), watchers=new Set(), topics={};\n    const peer=(p,presence,self)=>({peer:p,presence,sameTab:self,isMe:self,kind:'viewer',by:null,guest:false});\n    const list=()=>[peer(id,mine,true),...[...others].map(([p,v])=>peer(p,v,false))];\n    const tell=(joined=[],left=[],updated=[])=>{const peers=list();watchers.forEach(f=>f({peers,joined,left,updated}))};\n    let ready; const joined=new Promise(ok=>ready=ok);\n    const room={\n      name, joined,\n      hello(){out({t:'join',r:name});out({t:'presence',r:name,p:mine})},\n      drop(){const gone=[...others].map(([p,v])=>peer(p,v,false));others.clear();tell([],gone)},\n      receive(m){\n        if(m.t==='peers'){id=m.me;m.list.forEach(x=>others.set(x.peer,x.p||{}));ready(room);tell(list())}\n        else if(m.t==='presence'){const isNew=!others.has(m.peer);others.set(m.peer,m.p);const x=peer(m.peer,m.p,false);tell(isNew?[x]:[],[],isNew?[]:[x])}\n        else if(m.t==='left'){const v=others.get(m.peer)||{};others.delete(m.peer);tell([],[peer(m.peer,v,false)])}\n        else if(m.t==='event')(topics[m.topic]||[]).forEach(f=>f({...peer(m.peer,{},m.peer===id),topic:m.topic,data:m.data}));\n      },\n      peers:list,\n      onPeers(f){watchers.add(f);setTimeout(()=>{if(watchers.has(f))f({peers:list(),joined:list(),left:[],updated:[]})});return()=>watchers.delete(f)},\n      on(t,f){(topics[t]||=[]).push(f);return()=>{topics[t]=topics[t].filter(x=>x!==f)}},\n      emit(topic,data){out({t:'emit',r:name,topic,data});return Promise.resolve()},\n      presence(patch){\n        mine={...mine,...patch};for(const k in patch)if(patch[k]===null)delete mine[k];\n        if(!timer)timer=setTimeout(()=>{timer=0;if(rooms.get(name)===room)out({t:'presence',r:name,p:mine})},50);\n        tell([],[],[peer(id,mine,true)]);return Promise.resolve();\n      },\n      leave(){rooms.delete(name);watchers.clear();out({t:'leave',r:name});return Promise.resolve()}\n    };\n    return room;\n  }\n  function join(name){\n    let r=rooms.get(name);\n    if(!r){r=make(name);rooms.set(name,r);r.hello()}\n    return Promise.race([r.joined,new Promise((_,no)=>setTimeout(()=>no(new Error('sem conex\u00e3o')),60000))]);\n  }\n  connect();\n  window.claude={use:async n=>{if(n!=='room')return null;const lobby=await join('lobby');lobby.join=join;return lobby}};\n})();\n";
// Multiplayer: salas, presença e eventos por WebSocket, sem bibliotecas
const rooms=new Map();
const NAME=/^[a-z0-9][a-z0-9_.-]{0,47}$/;
function frame(op,data){
  const n=data.length, h=n<126?Buffer.from([128|op,n]):n<65536?Buffer.from([128|op,126,n>>8,n&255]):Buffer.from([128|op,127,0,0,0,0,n>>>24,(n>>16)&255,(n>>8)&255,n&255]);
  return Buffer.concat([h,data]);
}
function attach(server){
  server.on('upgrade',(req,sock)=>{
    const key=req.headers['sec-websocket-key'], origin=req.headers.origin;
    let ok=req.url==='/ws'&&!!key; try{if(origin&&new URL(origin).host!==req.headers.host)ok=false}catch{ok=false}
    if(!ok) return sock.destroy();
    sock.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: '+createHash('sha1').update(key+'258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64')+'\r\n\r\n');
    sock.setNoDelay(true);
    const me={id:randomBytes(8).toString('hex'),mine:new Map(),alive:true};
    let buf=Buffer.alloc(0), parts=[], size=0, count=0;
    const send=o=>{ if(sock.writableLength<1e6&&!sock.destroyed) sock.write(frame(1,Buffer.from(JSON.stringify(o)))) };
    const all=(name,o,skip)=>{for(const p of rooms.get(name)||[]) if(p!==skip) p.send(o)};
    me.send=send;
    function leave(name){
      const set=rooms.get(name); if(!set||!me.mine.delete(name)) return;
      set.delete(me); if(!set.size) rooms.delete(name); else all(name,{t:'left',r:name,peer:me.id});
    }
    function handle(m){
      const r=m.r; if(typeof r!=='string'||!NAME.test(r)) return;
      if(m.t==='join'){
        if(me.mine.has(r)||me.mine.size>=8) return;
        let set=rooms.get(r); if(!set){ if(rooms.size>=2000) return; rooms.set(r,set=new Set()) }
        if(set.size>=200) return;
        send({t:'peers',r,me:me.id,list:[...set].map(p=>({peer:p.id,p:p.mine.get(r)}))});
        set.add(me); me.mine.set(r,{}); all(r,{t:'presence',r,peer:me.id,p:{}},me);
      } else if(!me.mine.has(r)) return;
      else if(m.t==='leave') leave(r);
      else if(m.t==='presence'&&m.p&&typeof m.p==='object'&&!Array.isArray(m.p)&&JSON.stringify(m.p).length<=4096){ me.mine.set(r,m.p); all(r,{t:'presence',r,peer:me.id,p:m.p},me) }
      else if(m.t==='emit'&&typeof m.topic==='string') all(r,{t:'event',r,peer:me.id,topic:m.topic.slice(0,48),data:m.data});
    }
    const close=()=>{clearInterval(beat);clearInterval(rate);[...me.mine.keys()].forEach(leave);sock.destroy()};
    const beat=setInterval(()=>{if(!me.alive)return close();me.alive=false;sock.write(frame(9,Buffer.alloc(0)))},20000);
    const rate=setInterval(()=>count=0,1000);
    sock.on('data',d=>{
      me.alive=true; buf=Buffer.concat([buf,d]);
      while(buf.length>=2){
        const fin=buf[0]&128, op=buf[0]&15; let n=buf[1]&127, i=2;
        if(!(buf[1]&128)) return close();
        if(n===126){if(buf.length<4)return;n=buf.readUInt16BE(2);i=4} else if(n===127) return close();
        if(n>32768) return close();
        if(buf.length<i+4+n) return;
        const mask=buf.subarray(i,i+4), data=Buffer.from(buf.subarray(i+4,i+4+n)); for(let k=0;k<n;k++) data[k]^=mask[k&3];
        buf=buf.subarray(i+4+n);
        if(op===8) return close();
        if(op===9){sock.write(frame(10,data));continue}
        if(op>2) continue;
        parts.push(data); size+=n; if(size>32768) return close();
        if(!fin) continue;
        const text=Buffer.concat(parts).toString(); parts=[]; size=0;
        if(++count>150) continue;
        try{handle(JSON.parse(text))}catch{}
      }
    });
    sock.on('close',close); sock.on('error',close);
  });
}

const TYPES={'index.html':'text/html','manifest.json':'application/manifest+json','service-worker.js':'text/javascript','icon-192.png':'image/png','icon-512.png':'image/png','maskable-192.png':'image/png','maskable-512.png':'image/png'};
const server=http.createServer((req,res)=>{
  const url=req.url.split('?')[0], file=url==='/'?'index.html':url.slice(1);
  if(url==='/rt.js'){res.writeHead(200,{'Content-Type':'text/javascript; charset=utf-8','Cache-Control':'no-cache'});return res.end(CLIENT)}
  if(!Object.hasOwn(TYPES,file)){res.writeHead(404);return res.end('Não encontrado')}
  try{
    let body=fs.readFileSync(path.join(DIR,file));
    if(file==='index.html') body=body.toString().replace('<script type="module">','<script src="/rt.js"></script><script type="module">');
    res.writeHead(200,{'Content-Type':TYPES[file]+(file.endsWith('.png')?'':'; charset=utf-8'),'Cache-Control':'no-cache'});res.end(body);
  }catch{res.writeHead(404);res.end('Não encontrado')}
});
attach(server);
server.listen(process.env.PORT||3000,()=>console.log('Arena Strike no ar com online'));
})();
