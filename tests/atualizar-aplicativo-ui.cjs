// Botão "Atualizar aplicativo" e aviso de versão nova (1.15.0), no Chromium, em localhost e com o service worker de verdade.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const root=process.cwd(),shots=process.env.ATUALIZAR_SHOTS||'';
const termo=fs.readFileSync('app.js','utf8').match(/TERMO_USO_VERSAO = '([^']+)'/)[1];
const atual=fs.readFileSync('index.html','utf8').match(/instalar\.js\?v=([\d.]+)/)[1],nova='99.0.0';
const stub=`window.testUser={id:'10000000-0000-0000-0000-000000000001',email:'admin@example.invalid'};
window.supabase={createClient:()=>({auth:{getSession:async()=>({data:{session:{user:testUser}}}),onAuthStateChange:()=>{},signOut:async()=>({})},functions:{invoke:async()=>({data:{}})},
 from:()=>{const q={select:()=>q,is:()=>q,eq:()=>q,order:()=>q,limit:()=>q,range:async()=>({data:[]}),maybeSingle:async()=>({data:{perfil:'administrador',termo_uso_versao:'${termo}'}}),then:r=>Promise.resolve({data:[]}).then(r)};return q;},rpc:async()=>({data:[]})})};`;
let publicada=atual,fora=false;
const tipos={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.woff2':'font/woff2','.webmanifest':'application/manifest+json'};
const servidor=http.createServer((req,res)=>{
 if(fora)return req.socket.destroy();
 const p=new URL(req.url,'http://localhost').pathname,file=path.join(root,p==='/'?'index.html':p);
 if(p==='/stub.js'){res.setHeader('content-type','text/javascript');return res.end(stub);}
 if(!file.startsWith(root)||!fs.existsSync(file)){res.statusCode=404;return res.end();}
 let body=fs.readFileSync(file);
 // Igual ao GitHub Pages: o navegador guarda a página por 10 minutos.
 res.setHeader('cache-control','max-age=600');res.setHeader('content-type',tipos[path.extname(file)]||'application/octet-stream');
 if(file.endsWith('.html'))body=String(body).replaceAll(atual,publicada).replace(/<script src="https:\/\/[^>]*@supabase[^>]*><\/script>/,'<script src="stub.js"></script>').replace(/<script src="https:\/\/[^>]*><\/script>/g,'');
 res.end(body);
});
(async()=>{
 await new Promise(r=>servidor.listen(0,r));const url=`http://localhost:${servidor.address().port}/`;
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']}),erros=[];
 try{for(const viewport of [{width:1366,height:820},{width:390,height:844}]){
  publicada=atual;fora=false;
  const ctx=await browser.newContext({viewport}),page=await ctx.newPage();page.on('pageerror',e=>erros.push(e.message));
  await page.goto(url);await page.locator('#appView').waitFor({state:'visible'});
  await page.evaluate(()=>navigator.serviceWorker.ready);await page.reload();await page.locator('#appView').waitFor({state:'visible'});
  assert.ok(await page.evaluate(()=>!!navigator.serviceWorker.controller),'service worker ativo');
  const menu=async()=>{if(await page.locator('#navMoreBtn').isVisible())await page.click('#navMoreBtn');},banner=page.locator('#updateBanner');
  const pedir=async()=>{await menu();await page.click('#updateAppBtn');};
  const espera=re=>page.waitForFunction(s=>new RegExp(s).test(document.getElementById('globalMessage').textContent),re);
  // Em dia: responde sem recarregar e sem aviso.
  await page.evaluate(()=>{window.semRecarga=1;});await pedir();await espera('já está com a versão mais nova');
  assert.equal(await banner.isVisible(),false);assert.equal(await page.evaluate(()=>window.semRecarga),1);
  // Sem internet: não diz que está em dia.
  fora=true;await pedir();await espera('Não foi possível verificar');fora=false;
  // Versão nova publicada: o aviso aparece ao usar o Atualizar do topo, sem recarregar sozinho.
  publicada=nova;await page.click('#refreshBtn');await banner.waitFor({state:'visible'});
  assert.match(await banner.innerText(),/99\.0\.0/);assert.equal(await page.evaluate(()=>window.semRecarga),1);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'sem rolagem lateral');
  if(shots){await page.screenshot({path:`${shots}/aviso-${viewport.width}.png`});await menu();await page.screenshot({path:`${shots}/menu-${viewport.width}.png`});await page.evaluate(()=>setNavMore(false));}
  // Sem internet na hora de atualizar: avisa e o botão volta.
  fora=true;await page.click('#updateNowBtn');await espera('Não foi possível atualizar');assert.equal(await page.locator('#updateNowBtn').isEnabled(),true);fora=false;
  // Atualiza de verdade, apesar da cópia de 10 minutos, e continua conectado.
  await page.click('#updateNowBtn');await page.waitForFunction(()=>window.semRecarga===undefined&&/Versão 99\.0\.0/.test(document.body.textContent));
  await page.locator('#appView').waitFor({state:'visible'});await page.waitForTimeout(300);assert.equal(await banner.isVisible(),false,'aviso some depois de atualizar');
  // Pelo botão do menu, a atualização é direta.
  publicada='99.0.1';await page.evaluate(()=>{window.semRecarga=1;});await pedir();await page.waitForFunction(()=>window.semRecarga===undefined&&/Versão 99\.0\.1/.test(document.body.textContent));
  // Servidor ainda entregando uma versão mais antiga: não oferece voltar.
  publicada=atual;await page.locator('#appView').waitFor({state:'visible'});await pedir();await espera('já está com a versão mais nova');
  await ctx.close();
 }}finally{await browser.close();servidor.close();}
 assert.deepEqual(erros,[]);console.log('Atualização do aplicativo aprovada: aviso, botão do menu, sem internet, cópia antiga ignorada e sem recarregar sozinho (computador e celular).');
})().catch(e=>{console.error(e);process.exit(1)});
