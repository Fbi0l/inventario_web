// Lista atualizada ao voltar para a aba (1.13.0), no Chromium com Supabase simulado.
const {chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=process.cwd();
const termo=fs.readFileSync(path.join(root,'app.js'),'utf8').match(/TERMO_USO_VERSAO = '([^']+)'/)[1];
const stub=`(()=>{
 const id=(p,n)=>p+'0000000-0000-0000-0000-'+String(n).padStart(12,'0');
 const user={id:id(1,1),email:'admin@example.invalid'};window.testUser=user;
 const eq=Array.from({length:250},(_,i)=>({id:id(3,i+1),tag:'TI-'+(i+1),patrimonio:'P-'+(i+1),descricao:'Notebook Dell Latitude 5440 com carregador '+(i+1),categoria:'Informática e periféricos',marca:'Dell',modelo:'Latitude',situacao:i===0?'Em uso':'Disponível',estado:'Bom',localizacao:'Almoxarifado central',created_at:'2026-10-01T12:00:00Z'}));
 const mov=[{id:id(2,1),equipamento_id:eq[0].id,responsavel:'Pessoa Exemplo da Silva Santos',tipo:'Retirada',retirada_em:'2026-11-18T12:00:00Z',previsao_devolucao:'2026-11-19T12:00:00Z',devolucao_em:null,termo_versao:1,created_at:'2026-11-18T12:00:00Z',equipamentos:{tag:'TI-1',descricao:eq[0].descricao}}];
 window.T={calls:[],reads:{},fail:false,delay:0,orders:[],perfil:'administrador',session:null};
 T.eq=eq;T.mov=mov;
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
  const {page,entrar,fim}=await abrir(1366);await entrar();await page.evaluate(()=>goto('equipment'));
  const leituras=()=>page.evaluate(()=>T.reads.equipamentos);
  const voltar=(ms=61000)=>page.evaluate(async ms=>{lastLoadAt=Date.now()-ms;document.dispatchEvent(new Event('visibilitychange'));await new Promise(r=>setTimeout(r,80));},ms);
  // A cópia evita que a simulação altere por referência o que a tela já carregou.
  await page.evaluate(()=>{state.equipment=structuredClone(state.equipment);state.movements=structuredClone(state.movements);});
  const situacao=()=>page.locator('#equipmentBody tr').nth(1).innerText();

  let antes=await leituras();await voltar(5000);assert.equal(await leituras(),antes);ok('menos de 1 minuto: não busca');

  await page.evaluate(()=>{message('globalMessage');document.querySelector('#equipmentBody tr').dataset.marca='1';});
  await voltar();assert.equal(await leituras(),antes+1);assert.equal(await page.locator('#equipmentBody tr[data-marca]').count(),1);assert.equal(await texto(page,'globalMessage'),'');ok('nada mudou: não redesenha nem avisa');

  await page.fill('#searchEquipment','TI-2');const filtradas=await page.locator('#equipmentBody tr').count();
  await page.evaluate(()=>{T.eq[1].situacao='Em uso';});await voltar();
  assert.equal(await page.inputValue('#searchEquipment'),'TI-2');assert.equal(await page.locator('#equipmentBody tr').count(),filtradas);
  assert.match(await page.locator('#equipmentBody tr').first().innerText(),/Em uso/);assert.match(await texto(page,'globalMessage'),/enquanto você estava fora/);
  assert.equal(await page.locator('#movementEquipment option',{hasText:/^TI-2 /}).count(),0);await page.fill('#searchEquipment','');ok('item retirado por outra pessoa aparece, e a busca é mantida');

  await page.evaluate(()=>{state.equipment=structuredClone(state.equipment);T.eq[2].situacao='Manutenção';openEquipment();$('descricao').value='Digitando';});
  antes=await leituras();await voltar();assert.equal(await leituras(),antes);assert.equal(await page.inputValue('#descricao'),'Digitando');ok('janela aberta: não interrompe');
  await page.evaluate(()=>$('equipmentDialog').close());

  await page.evaluate(()=>{T.delay=120;lastLoadAt=0;document.dispatchEvent(new Event('visibilitychange'));openMovement();});await page.waitForTimeout(350);
  assert.equal(await page.evaluate(()=>state.equipment[2].situacao),'Disponível');await page.evaluate(()=>{$('movementDialog').close();T.delay=0;});ok('janela aberta no meio da busca: resposta descartada');

  await page.evaluate(()=>{T.fail=true;message('globalMessage');});await voltar();
  assert.equal(await page.evaluate(()=>state.equipment.length),250);assert.equal(await texto(page,'globalMessage'),'');await page.evaluate(()=>{T.fail=false;});
  await voltar();assert.equal(await page.evaluate(()=>state.equipment[2].situacao),'Manutenção');ok('sem internet mantém a lista e tenta na volta seguinte');

  await page.evaluate(async()=>{T.delay=80;lastLoadAt=0;document.dispatchEvent(new Event('visibilitychange'));await logout();});await page.waitForTimeout(250);
  assert.equal(await page.evaluate(()=>state.equipment.length),0);antes=await leituras();await voltar();assert.equal(await leituras(),antes);ok('depois de sair: descarta e não busca');
  await fim();console.log(`Atualização ao voltar aprovada: ${casos} casos.`);
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
