// Revisão 1.12.0 no Chromium, com Supabase simulado: cada caso reproduz um problema encontrado na revisão geral.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=process.cwd(),prints=path.join(root,'test-results/navegador');fs.mkdirSync(prints,{recursive:true});
const termo=fs.readFileSync(path.join(root,'app.js'),'utf8').match(/TERMO_USO_VERSAO = '([^']+)'/)[1];
const stub=`(()=>{
 const id=(p,n)=>p+'0000000-0000-0000-0000-'+String(n).padStart(12,'0');
 const user={id:id(1,1),email:'admin@example.invalid'};window.testUser=user;
 const eq=Array.from({length:250},(_,i)=>({id:id(3,i+1),tag:'TI-'+(i+1),patrimonio:'P-'+(i+1),descricao:'Notebook Dell Latitude 5440 com carregador '+(i+1),categoria:'Informática e periféricos',marca:'Dell',modelo:'Latitude',situacao:i===0?'Em uso':'Disponível',estado:'Bom',localizacao:'Almoxarifado central',created_at:'2026-10-01T12:00:00Z'}));
 const mov=[{id:id(2,1),equipamento_id:eq[0].id,responsavel:'Pessoa Exemplo da Silva Santos',tipo:'Retirada',retirada_em:'2026-11-18T12:00:00Z',previsao_devolucao:'2026-11-19T12:00:00Z',devolucao_em:null,termo_versao:1,created_at:'2026-11-18T12:00:00Z',equipamentos:{tag:'TI-1',descricao:eq[0].descricao}}];
 window.T={calls:[],reads:{},fail:false,delay:0,orders:[],perfil:'administrador',session:null};
 const wait=()=>new Promise(r=>setTimeout(r,T.delay));
 const from=t=>{let op='select',body=null;const q={};
  for(const m of ['is','eq','limit'])q[m]=()=>q;
  q.select=()=>q;q.order=c=>{T.orders.push(t+'.'+c);return q;};
  q.insert=b=>{op='insert';body=b;return q;};q.update=b=>{op='update';body=b;return q;};q.delete=()=>{op='delete';return q;};
  const run=async()=>{const failNow=T.fail;await wait();
   if(op!=='select'){T.calls.push({t,op,body});if(op==='delete')return{data:null,error:{code:'23503',message:'violates foreign key constraint'}};return{data:{id:'x'},error:null};}
   T.reads[t]=(T.reads[t]||0)+1;if(failNow)return{data:null,error:{message:'TypeError: Failed to fetch'}};
   return{data:t==='equipamentos'?eq:t==='movimentacoes'?mov:[],error:null};};
  q.range=async(a,b)=>{const r=await run();return r.data?{...r,data:r.data.slice(a,b+1)}:r;};
  q.single=run;q.maybeSingle=async()=>{T.reads.perfil=(T.reads.perfil||0)+1;return{data:{perfil:T.perfil,termo_uso_versao:'${termo}'},error:null};};
  q.then=(a,b)=>run().then(a,b);return q;};
 const session=new URLSearchParams(location.search).has('sessao')?{user}:null;
 window.supabase={createClient:()=>({storage:{from:()=>({download:async()=>({data:null})})},
  auth:{getSession:async()=>{await new Promise(r=>setTimeout(r,20));return{data:{session}};},onAuthStateChange:cb=>{if(session)setTimeout(()=>cb('INITIAL_SESSION',session),0);},signOut:async()=>({})},
  functions:{invoke:async(_,{body})=>{T.calls.push({fn:body.action});await wait();return{data:body.action==='list'?{users:[{id:user.id,email:user.email,perfil:'administrador'},{id:id(1,2),email:'operador@example.invalid',perfil:'operador'}]}:body.action==='list_invites'?{invites:[]}:{}};}},
  from,rpc:async(n,a)=>{T.calls.push({rpc:n,a});await wait();return{data:n==='listar_retirantes'?[{usuario_id:user.id,nome:'Pessoa Exemplo'}]:[],error:null};}})};
})();`;
let casos=0;const ok=m=>{casos++;console.log('  ✓ '+m);};
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 async function abrir(width,url='http://inventario.test/',height=768){
  const ctx=await browser.newContext({viewport:{width,height},serviceWorkers:'block',locale:'pt-BR',timezoneId:'America/Belem'}),page=await ctx.newPage(),erros=[];
  page.on('pageerror',e=>erros.push(e.message));page.on('dialog',d=>d.accept());
  await page.route('**/*',async route=>{const u=route.request().url();
   if(u.includes('@supabase/'))return route.fulfill({contentType:'text/javascript',body:stub});
   if(u.includes('cdn.'))return route.fulfill({contentType:'text/javascript',body:''});
   const p=new URL(u).pathname,file=path.join(root,p==='/'?'index.html':p);
   if(!file.startsWith(root)||!fs.existsSync(file))return route.fulfill({status:404,body:''});
   const body=file.endsWith('.html')?fs.readFileSync(file,'utf8').replace(/(<script src="[^"]*@supabase\/[^"]*") integrity="[^"]*"/,'$1'):fs.readFileSync(file);
   return route.fulfill({contentType:file.endsWith('.js')?'text/javascript':file.endsWith('.css')?'text/css':file.endsWith('.png')?'image/png':file.endsWith('.woff2')?'font/woff2':'text/html',body});});
  await page.goto(url);await page.waitForTimeout(80);
  return {page,entrar:()=>page.evaluate(()=>showApp({user:testUser})),fim:async()=>{assert.deepEqual(erros,[],'erros de JavaScript');await ctx.close();}};
 }
 const texto=(page,id)=>page.locator('#'+id).innerText();
 try{
  let {page,entrar,fim}=await abrir(1366);
  assert.match(await page.locator('meta[name=robots]').getAttribute('content'),/noindex/);
  await entrar();await page.evaluate(()=>goto('equipment'));

  // Listas longas: 100 linhas por vez.
  const linhas=()=>page.locator('#equipmentBody tr:not(.more-row)').count();
  assert.equal(await linhas(),100);await page.click('[data-more=equipment]');assert.equal(await linhas(),200);await page.click('[data-more=equipment]');assert.equal(await linhas(),250);
  assert.equal(await page.locator('[data-more=equipment]').count(),0);
  await page.fill('#searchEquipment','TI-250');assert.equal(await linhas(),1);await page.fill('#searchEquipment','');assert.equal(await linhas(),100);ok('lista longa em partes, com busca em todos os itens');

  // Editar equipamento "Em uso": salva sem mexer na situação.
  await page.click('#equipmentBody [data-action=edit] >> nth=0');
  assert.equal(await page.inputValue('#situacao'),'Em uso');assert.equal(await page.isDisabled('#situacao'),true);
  await page.fill('#localizacao','Sala 9');await page.click('#equipmentForm [type=submit]');await page.waitForFunction(()=>!document.querySelector('#equipmentDialog').open);
  let salvo=await page.evaluate(()=>T.calls.find(c=>c.op==='update').body);
  assert.equal(salvo.localizacao,'Sala 9');assert.equal('situacao' in salvo,false);
  await page.waitForFunction(()=>document.querySelector('#globalMessage').textContent==='Equipamento atualizado.');ok('edita equipamento Em uso');
  await page.click('#equipmentBody [data-action=edit] >> nth=1');
  assert.equal(await page.isDisabled('#situacao'),false);assert.equal(await page.locator('#situacao option').count(),3);await page.keyboard.press('Escape');

  // "Em uso" sem retirada em aberto (cadastro inconsistente) pode ser corrigido à mão.
  await page.evaluate(()=>openEquipment({...state.equipment[1],situacao:'Em uso'}));
  assert.equal(await page.inputValue('#situacao'),'Em uso');assert.equal(await page.isDisabled('#situacao'),false);await page.keyboard.press('Escape');
  // Se a recarga falha depois de salvar, o erro não é encoberto pela mensagem de sucesso.
  await page.click('#equipmentBody [data-action=edit] >> nth=1');await page.evaluate(()=>{T.fail=true;});await page.click('#equipmentForm [type=submit]');
  await page.waitForFunction(()=>/^Erro ao carregar/.test(document.querySelector('#globalMessage').textContent));await page.waitForTimeout(50);assert.match(await texto(page,'globalMessage'),/Erro ao carregar/);
  await page.evaluate(()=>{T.fail=false;});ok('situação corrigível e erro de recarga preservado');

  // Clique duplo não duplica.
  await page.evaluate(()=>{T.delay=60;openEquipment();document.querySelector('#descricao').value='Novo';const f=document.querySelector('#equipmentForm');f.requestSubmit();f.requestSubmit();});
  await page.waitForFunction(()=>!document.querySelector('#equipmentDialog').open);
  assert.equal(await page.evaluate(()=>T.calls.filter(c=>c.op==='insert').length),1);
  await page.evaluate(()=>{T.delay=0;});ok('clique duplo em Salvar cadastra só um');

  // Excluir item com histórico: explica em português e avisa mesmo com a lista rolada.
  await page.waitForTimeout(150);await page.locator('#equipmentBody [data-action=delete]').nth(90).click();
  await page.locator('#toast:not(.hidden)').waitFor();assert.match(await texto(page,'toast'),/histórico de retiradas/);assert.doesNotMatch(await texto(page,'toast'),/foreign key/);
  await page.evaluate(()=>goto('reports'));assert.equal(await page.evaluate(()=>window.scrollY),0);assert.equal(await page.locator('#toast').isVisible(),false);ok('erro visível fora da tela e página nova no topo');

  // Datas da retirada e da devolução.
  await page.evaluate(()=>{goto('movements');openMovement();});await page.waitForFunction(()=>!document.querySelector('#movementResponsible').disabled);
  await page.selectOption('#movementEquipment',{index:1});await page.fill('#movementLocation','Sede');
  await page.fill('#movementOutAt','2090-01-01T10:00');await page.click('#movementForm [type=submit]');assert.match(await texto(page,'movementMessage'),/futuro/);
  await page.fill('#movementOutAt','2026-11-20T10:00');await page.fill('#movementDueAt','2026-11-19T10:00');await page.click('#movementForm [type=submit]');assert.match(await texto(page,'movementMessage'),/previsão/i);
  assert.equal(await page.evaluate(()=>T.calls.some(c=>c.rpc==='registrar_retirada_termo')),false);await page.keyboard.press('Escape');
  await page.click('[data-action=return]');await page.fill('#returnAt','2026-11-01T10:00');await page.click('#returnForm [type=submit]');assert.match(await texto(page,'returnMessage'),/antes da retirada/);
  await page.fill('#returnAt','2026-11-18T10:00');await page.click('#returnForm [type=submit]');await page.waitForFunction(()=>!document.querySelector('#returnDialog').open);
  await page.waitForFunction(()=>/Devolução registrada/.test(document.querySelector('#globalMessage').textContent));
  assert.doesNotMatch(await texto(page,'globalMessage'),/antiga/);ok('datas conferidas e mensagem correta após a devolução');

  // Usuários: a confirmação não é apagada pela recarga da lista.
  await page.evaluate(()=>goto('users'));await page.waitForFunction(()=>document.querySelectorAll('#usersBody tr').length===2);
  await page.click('[data-user-action=access]');await page.waitForFunction(()=>/bloqueado com sucesso/.test(document.querySelector('#usersMessage').textContent));
  await page.evaluate(()=>{T.delay=40;for(const [k,v] of [['Name','Pessoa Nova'],['Cpf','52998224725'],['Email','nova@example.invalid'],['Password','senha-ficticia-1']])document.querySelector('#newUser'+k).value=v;const f=document.querySelector('#createUserForm');f.requestSubmit();f.requestSubmit();});
  await page.waitForFunction(()=>/criado com sucesso/.test(document.querySelector('#usersMessage').textContent));
  assert.equal(await page.evaluate(()=>T.calls.filter(c=>c.fn==='create').length),1);await page.evaluate(()=>{T.delay=0;});ok('confirmações em Usuários e criação única');

  // Arquivo antigo: paginação com desempate por id.
  await page.evaluate(async()=>{T.orders=[];await fetchAllArchived('movimentacoes','x');});
  assert.deepEqual(await page.evaluate(()=>T.orders),['movimentacoes.created_at','movimentacoes.id']);ok('arquivo anterior paginado com desempate');

  // Importação: digitar a data não redesenha o campo; ano incompleto é recusado.
  await page.evaluate(()=>{$('importDialog').showModal();importHolders=[{usuario_id:testUser.id,nome:'Pessoa Exemplo'}];importLot='l';
   importRows=[{item:{linha:2,tag:'X-1',descricao:'Item',estado:'Bom',situacao:'Em uso',responsavel:'Pessoa Exemplo'},errors:[]}];$('importInUsePolicy').value='linked';renderImportPreview();});
  const campo=page.locator('[data-import-field=retirada_em]');await page.fill('[data-import-field=local_acao]','Sede');await page.selectOption('[data-import-field=avarias_retirada]','false');
  await campo.fill('0002-11-15T10:30');await campo.dispatchEvent('change');assert.match(await texto(page,'importPreviewBody'),/Data da retirada/);
  await campo.focus();await campo.fill('2026-11-15T10:30');await campo.dispatchEvent('change');
  assert.equal(await page.evaluate(()=>document.activeElement.dataset.importField),'retirada_em');assert.equal(await campo.inputValue(),'2026-11-15T10:30');
  assert.match(await texto(page,'importPreviewBody'),/Retirada vinculada/);assert.equal(await page.isEnabled('#confirmImportBtn'),true);
  assert.ok((await page.locator('.import-dialog').boundingBox()).width>1000);await page.screenshot({path:path.join(prints,'pc-janela-importacao.png')});
  await page.evaluate(()=>$('importDialog').close());ok('importação de itens Em uso');

  // Sair limpa tudo; resposta atrasada é descartada.
  await page.evaluate(async()=>{$('termsFilterBody').innerHTML='<tr><td>RESULTADO</td></tr>';T.delay=80;loadAll();await logout();});await page.waitForTimeout(300);
  assert.deepEqual(await page.evaluate(()=>[state.equipment.length,state.movements.length,$('termsFilterBody').textContent,$('equipmentBody').textContent]),[0,0,'Selecione uma data para consultar os termos.','']);
  assert.equal(await page.locator('#loginView').isVisible(),true);ok('sair limpa os dados da memória e da tela');await fim();

  // Sessão salva: carrega uma vez só.
  ({page,fim}=await abrir(1366,'http://inventario.test/?sessao=1'));await page.waitForFunction(()=>document.querySelector('#globalMessage').textContent==='Dados atualizados.');await page.waitForTimeout(150);
  assert.deepEqual(await page.evaluate(()=>[T.reads.perfil,T.reads.equipamentos,T.reads.movimentacoes]),[1,1,1]);ok('sessão salva carrega uma vez');await fim();

  // Carregando, erro e nova tentativa.
  ({page,entrar,fim}=await abrir(390,undefined,844));await page.evaluate(()=>{T.fail=true;T.delay=120;showApp({user:testUser}).then(()=>{window.pronto=true;});goto('equipment');});
  await page.waitForTimeout(60);assert.match(await texto(page,'equipmentBody'),/Carregando/);await page.waitForFunction(()=>window.pronto);
  assert.match(await texto(page,'equipmentBody'),/Não foi possível carregar/);assert.match(await texto(page,'globalMessage'),/Sem conexão/);
  await page.evaluate(()=>{T.fail=false;T.delay=0;});await page.click('#equipmentBody [data-retry]');await page.waitForFunction(()=>document.querySelectorAll('#equipmentBody tr').length>50);ok('carregando, erro e tentar de novo');
  for(const p of ['users','archives','audit','movements']){await page.evaluate(x=>goto(x),p);await page.waitForTimeout(80);assert.ok(await page.evaluate(()=>[...document.querySelectorAll('.page:not(.hidden) .table-wrap')].every(w=>w.scrollWidth<=w.clientWidth+1)),p+': tabela cabe no celular');}
  await page.evaluate(()=>goto('users'));await page.screenshot({path:path.join(prints,'celular-usuarios-cartoes.png'),fullPage:true});ok('tabelas em cartões no celular');await fim();

  // Botões de ação inteiros dentro da área visível.
  for(const w of [768,1024,1366]){
   ({page,entrar,fim}=await abrir(w));await entrar();
   for(const [pg,sel] of [['movements','[data-action=return]'],['equipment','#equipmentBody [data-action=qr] >> nth=0']]){
    await page.evaluate(x=>goto(x),pg);const b=await page.locator(sel).boundingBox(),c=await page.locator(`#${pg}Page .table-wrap >> nth=0`).boundingBox();
    assert.ok(b.x>=c.x&&b.x+b.width<=c.x+c.width+1,`${pg} em ${w}px: ação visível`);
    if(w!==1024)await page.screenshot({path:path.join(prints,`largura-${w}-${pg}.png`)});
   }
   await fim();
  }
  ok('ações visíveis em 768, 1024 e 1366px');
  console.log(`Revisão 1.12.0 (tela) aprovada: ${casos} casos.`);
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
