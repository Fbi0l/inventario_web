// Relatório e etiquetas só do que foi pesquisado (1.14.0), no Chromium com Supabase simulado.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {PDFDocument}=require('pdf-lib');
const shots=process.env.FILTRO_SHOTS||'';
const libs={'pdf-lib@1.17.1/dist/pdf-lib.min.js':'node_modules/pdf-lib/dist/pdf-lib.min.js',
 '@pdf-lib/fontkit@1.1.1/dist/fontkit.umd.min.js':'node_modules/@pdf-lib/fontkit/dist/fontkit.umd.min.js'};
// 14 notebooks, 2 roteadores e 1 projetor.
const item=(n,descricao,categoria,situacao='Disponível')=>({id:`20000000-0000-0000-0000-${String(n).padStart(12,'0')}`,tag:`TI-${n}`,patrimonio:'',descricao,categoria,situacao,created_at:'2026-10-01T12:00:00Z'});
const equipment=[...Array.from({length:14},(_,i)=>item(i+1,'Notebook Dell','Informática',i?'Disponível':'Em uso')),item(15,'Roteador TP-Link','Rede'),item(16,'Roteador Intelbras','Rede'),item(17,'Projetor','Audiovisual')];
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']}),errors=[],root=process.cwd();
 const stub=`window.testUser={id:'10000000-0000-0000-0000-000000000001',email:'admin@example.invalid'};window.testEquipment=${JSON.stringify(equipment)};
 window.supabase={createClient:()=>({storage:{from:()=>({download:async()=>({data:null})})},auth:{getSession:async()=>({data:{session:null}}),onAuthStateChange:()=>{},signOut:async()=>({})},functions:{invoke:async()=>({data:{users:[]}})},
  from:t=>{const rows=t==='equipamentos'?testEquipment:[];const q={select:()=>q,is:()=>q,eq:()=>q,order:()=>q,limit:()=>q,range:async(a,b)=>({data:rows.slice(a,b+1)}),maybeSingle:async()=>({data:{perfil:'administrador',termo_uso_versao:'2026-11-20'}}),then:r=>Promise.resolve({data:rows}).then(r)};return q;},
  rpc:async()=>({data:[]})})};`;
 const route=async route=>{
  const url=route.request().url();
  if(url.startsWith('blob:'))return route.continue();
  if(url.includes('@supabase/'))return route.fulfill({contentType:'text/javascript',body:stub});
  const lib=url.includes('qrcodejs')?'node_modules/qrcodejs/qrcode.min.js':libs[Object.keys(libs).find(k=>url.includes(k))];
  if(lib&&fs.existsSync(lib))return route.fulfill({contentType:'text/javascript',headers:{'access-control-allow-origin':'*'},body:fs.readFileSync(lib)});
  if(url.includes('cdn'))return route.fulfill({contentType:'text/javascript',headers:{'access-control-allow-origin':'*'},body:''});
  const pathname=new URL(url).pathname,file=path.join(root,pathname==='/'?'index.html':pathname);
  if(!fs.existsSync(file))return route.fulfill({status:404,body:''});
  const body=file.endsWith('.html')?fs.readFileSync(file,'utf8').replace(/(<script src="[^"]*(?:@supabase\/|qrcodejs)[^"]*") integrity="[^"]*"/g,'$1'):fs.readFileSync(file);
  const type=file.endsWith('.js')?'text/javascript':file.endsWith('.css')?'text/css':file.endsWith('.png')?'image/png':file.endsWith('.woff2')?'font/woff2':'text/html';
  return route.fulfill({contentType:type,body});
 };
 for(const viewport of [{width:1366,height:820},{width:390,height:844}]){
  const page=await browser.newPage({viewport,acceptDownloads:true});page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',route);await page.goto('http://inventario.test/');
  await page.evaluate(async()=>{await showApp({user:testUser});});
  await page.waitForFunction(()=>state.equipment.length===17);
  const go=p=>page.evaluate(p=>goto(p),p);
  const pick=async(btn,format)=>{await page.click('#'+btn);const dl=page.waitForEvent('download');await page.click(`#${btn}Options [data-format=${format}]`);const f=await dl;return {name:f.suggestedFilename(),data:fs.readFileSync(await f.path())};};
  const csvRows=f=>f.data.toString('utf8').trim().split('\r\n').slice(1);
  const labels=async(open='#printAllQrBtn')=>{await page.click(open);await page.waitForFunction(()=>/etiqueta\(s\)|Nenhum|Não foi/.test(document.getElementById('qrLabelsMessage').textContent));
   const r=await page.evaluate(async()=>{const a=document.getElementById('downloadQrLabelsPdf');return {msg:document.getElementById('qrLabelsMessage').textContent,scope:document.getElementById('qrLabelsScope').textContent,pdf:a.href?[...new Uint8Array(await new Promise((ok,no)=>{const l=document.createElement('a');fetch(a.href).then(r=>r.arrayBuffer()).then(ok,()=>ok(new ArrayBuffer(0)));}))]:null};});
   if(shots)await page.screenshot({path:`${shots}/etiquetas-${viewport.width}.png`});
   await page.click('#qrLabelsDialog .dialog-actions [data-close]');return r;};
  // Sem pesquisa: tudo, como antes.
  await go('equipment');
  let f=await pick('exportBtn','csv');assert.equal(csvRows(f).length,17);assert.match(f.name,/^inventario_cadastro-equipamentos_\d/);
  assert.equal(await page.locator('#equipmentFilterInfo').isVisible(),false);
  let l=await labels();assert.match(l.msg,/^17 etiqueta/);assert.match(l.scope,/^Todos os equipamentos/);
  // Plural acha o singular; exportação e etiquetas seguem a lista.
  await page.fill('#searchEquipment','notebooks');
  assert.match(await page.locator('#equipmentFilterInfo').innerText(),/^14 de 17/);
  f=await pick('exportBtn','csv');assert.equal(csvRows(f).length,14);assert.ok(csvRows(f).every(r=>r.includes('Notebook')));assert.match(f.name,/cadastro-equipamentos-notebooks_/);
  f=await pick('exportBtn','pdf');await PDFDocument.load(f.data);if(shots)fs.writeFileSync(`${shots}/notebooks.pdf`,f.data);
  l=await labels();assert.match(l.msg,/^14 etiqueta\(s\) em 1 folha/);assert.match(l.scope,/Pesquisa: notebooks/);
  if(shots)await page.screenshot({path:`${shots}/equipamentos-${viewport.width}.png`});
  // Situação e categoria também contam.
  await page.click('#statusChips [data-status="Em uso"]');assert.match((await labels()).msg,/^1 etiqueta/);await page.click('#statusChips [data-status=""]');
  await page.fill('#searchEquipment','');await page.selectOption('#categoryFilter','Rede');assert.match((await labels()).msg,/^2 etiqueta/);await page.selectOption('#categoryFilter','');
  // Pesquisa sem resultado: avisa e não gera tudo.
  await page.fill('#searchEquipment','impressora');l=await labels();assert.match(l.msg,/^Nenhum equipamento corresponde/);assert.equal(l.pdf,null);
  // Relatórios: herda a pesquisa de Equipamentos e pode ser trocada ou apagada.
  await page.fill('#searchEquipment','roteadores');await go('reports');
  assert.equal(await page.inputValue('#reportSearch'),'roteadores');assert.match(await page.locator('#reportSummary').innerText(),/^2 registro/);
  f=await pick('exportReportBtn','csv');assert.equal(csvRows(f).length,2);assert.match(f.name,/relatorio-equipamentos-roteadores_/);
  if(shots)await page.screenshot({path:`${shots}/relatorios-${viewport.width}.png`});
  await page.fill('#reportSearch','');assert.match(await page.locator('#reportSummary').innerText(),/^17 registro/);
  // Movimentações pelo nome do equipamento.
  await page.evaluate(()=>{state.movements=[{id:'m1',equipamento_id:testEquipment[0].id,tipo:'Retirada',responsavel:'Ana',created_at:'2026-11-05T13:00:00Z'},{id:'m2',equipamento_id:testEquipment[16].id,tipo:'Retirada',responsavel:'Ana',created_at:'2026-11-05T13:00:00Z'}];});
  await page.selectOption('#reportType','movements');await page.fill('#reportSearch','notebooks');assert.match(await page.locator('#reportSummary').innerText(),/^1 registro/);
  // Pelo Painel geral saem todas, mesmo com pesquisa guardada em Equipamentos.
  await go('dashboard');assert.match((await labels('#qaLabelsBtn')).msg,/^17 etiqueta/);
  await page.close();
 }
 assert.deepEqual(errors,[]);await browser.close();
 console.log('Filtro aprovado: lista, exportação, relatório e etiquetas usam a mesma pesquisa; sem pesquisa sai tudo.');
})().catch(e=>{console.error(e);process.exit(1)});
