// Ajusta o Server.js e o net.js ao ligar (os arquivos no disco não mudam), liga o lagcomp.js e injeta o graficos.js.
const fs=require('fs'),path=require('path'),Module=require('module');
function aplicar(src,lista,arquivo){
  for(const [nome,re,novo] of lista){
    if(re.test(src)){src=src.replace(re,novo);console.log(nome+': ligado')}
    else console.error('ATENÇÃO: '+arquivo+' mudou; "'+nome+'" NÃO foi ligado');
  }
  return src;
}
const SERVIDOR=[
  ['código antigo de recuperação',/u\.recExp &&\s*u\.recExp > now &&\s*/,()=>''],
  ['código sem validade',/u\.recExp = Date\.now\(\) \+ RECOVER_CODE_TTL_MS;/,()=>'u.recExp = 0;'],
  ['login não troca o código',/!db\[key\]\.rec \|\| !db\[key\]\.recExp \|\| db\[key\]\.recExp <= Date\.now\(\)/,()=>'!db[key].rec'],
  ['partidas curtas contra bots',/BOT_MIN_MATCH_MS \?\? 45000/,()=>'BOT_MIN_MATCH_MS ?? 8000'],
  ['pontos por dia sem limite',/BOT_MAX_PTS_DAY \?\? 120/,()=>'BOT_MAX_PTS_DAY ?? Infinity'],
  ['10 segundos entre premiações',/BOT_COOLDOWN_MS \?\? 30000/,()=>'BOT_COOLDOWN_MS ?? 10000'],
  ['ouro por dia sem limite',/BOT_MAX_GOLD_DAY \?\? 500/,()=>'BOT_MAX_GOLD_DAY ?? Infinity'],
  ['vitória dá 150 de ouro',/u\.pts = Math\.max\(0, before \+ delta\);/,m=>'if (won) g = 150;\n    '+m],
  ['lagcomp mensagens',/if \(!c\.name\) return;/,m=>m+"\n  if (!require('./lagcomp.js').onMessage(c, m, rooms, roleOf(c.name) === 'owner')) return;"],
  ['lagcomp conexão',/const timer = setInterval\(\(\) => \{\s*if \(Date\.now\(\) - c\.seen > 30000\) sock\.destroy\(\);\s*\}, 5000\);/,m=>m+"\n  require('./lagcomp.js').attach(c);"],
  ['lagcomp ping',/if \(op === 10\) \{/,m=>m+"\n        require('./lagcomp.js').pong(c, p);"]
];
const REDE=[
  ['reconexão',/ws\.onclose=[^\n]*/,()=>"ws.onclose=()=>{box.style.display='flex';msg.textContent=why||'Reconectando...';if(!why)setTimeout(()=>connect(token),2000)};"],
  ['voltar para a sala',/if\(m\.t==='hello'\)\{/,m=>m+"rooms.forEach((R,k)=>{R.others.clear();send({t:'join',r:k});if(R.mine)send({t:'pres',r:k,d:R.mine})});"],
  ['um só ping',/setInterval\(\(\)=>send\(\{t:'ping'\}\),10000\);/,()=>"clearInterval(NET.pingar);NET.pingar=setInterval(()=>send({t:'ping'}),10000);"]
];
// AK-47 no estilo da referência: metal cinza gasto, madeira avermelhada e carregador com nervuras
const AK_EXTRA=`  const prata=new THREE.MeshStandardMaterial({color:0xdadada,metalness:.9,roughness:.22});
  for(const x of[-.0335,.0335]){
    perfil('aco',[[-.02,-.01],[.11,-.01],[.11,.001],[-.02,.001]],.003,x).userData.pbr=prata;
    perfil('aco',[[-.135,-.062],[-.125,-.067],[.012,-.016],[.004,-.008]],.0035,x);
    for(const [f,y] of[[-.135,-.063],[-.155,-.03],[-.1,-.066],[.1,-.028],[.135,-.028]]){const p=tubo('aco',.0042,f-.002,f+.002,y,x);p.rotation.set(0,0,Math.PI/2);p.userData.pbr=prata}
    perfil('preto',[[.072,-.085],[.081,-.085],[.104,-.19,.178,-.267],[.171,-.273],[.095,-.19,.072,-.085]],.0035,x*.69)}
  perfil('aco',[[.12,.008],[.172,.008],[.172,.026],[.145,.026],[.12,.014]],.036);
`;
const GRAFICOS=[
  ['AK metal cinza',/color:0x4a4f57,map:aco/,()=>'color:0x96907f,map:aco'],
  ['AK madeira',/'#8a4a22'/,()=>"'#944526'"],
  ['AK carregador',/perfil\('preto',\[\[\.035,-\.075\]/,()=>"perfil('aco',[[.035,-.075]"],
  ['AK nervura 1',/perfil\('aco',\[\[\.058,-\.085\]/,()=>"perfil('preto',[[.058,-.085]"],
  ['AK nervura 2',/perfil\('aco',\[\[\.088,-\.085\]/,()=>"perfil('preto',[[.088,-.085]"],
  ['AK empunhadura',/perfil\('madeira',\[\[-\.125,-\.076\]/,()=>"perfil('aco',[[-.125,-.076]"],
  ['AK detalhes',/velhas\.forEach\(o=>o\.visible=false\);/,m=>AK_EXTRA+'  '+m]
];
const ler=fs.readFile;
fs.readFile=function(p,...args){
  const nome=path.basename(String(p));
  if(nome!=='index.html'&&nome!=='net.js')return ler.call(fs,p,...args);
  const cb=args.pop();
  return ler.call(fs,p,...args,(err,data)=>{
    if(err)return cb(err,data);
    try{
      const texto=data.toString('utf8');
      if(nome==='net.js')return cb(null,Buffer.from(aplicar(texto,REDE,'net.js')));
      const e=texto.lastIndexOf('</script>');
      if(e<0)return cb(null,data);
      const extra=aplicar(fs.readFileSync(path.join(__dirname,'graficos.js'),'utf8'),GRAFICOS,'graficos.js');
      console.log('graficos.js ligado');
      cb(null,Buffer.from(texto.slice(0,e)+'\n'+extra+'\n'+texto.slice(e)));
    }catch(x){console.error(nome+' sem ajustes:',x.message);cb(null,data)}
  });
};
const file=path.join(__dirname,'Server.js');
const src=aplicar(fs.readFileSync(file,'utf8'),SERVIDOR,'Server.js');
const m=new Module(file,module);m.filename=file;m.paths=Module._nodeModulePaths(__dirname);m._compile(src,file);
