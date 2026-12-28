/* Inventário Web — frontend Supabase. Configure SUPABASE_URL e SUPABASE_ANON_KEY. */
const SUPABASE_URL = 'https://meqpwvdisjuoacepkljs.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1lcXB3dmRpc2p1b2FjZXBrbGpzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTIwMjAwODAsImV4cCI6MjEwNzU5NjA4MH0.m187ScvAV4phg4cLm6blScU-TWnNUWW9LuryfnWHZ7k';
const configured = /^https:\/\/[^/]+\.supabase\.co$/.test(SUPABASE_URL) && SUPABASE_ANON_KEY.length > 20 && !SUPABASE_ANON_KEY.includes('COLE_AQUI');
const db = configured ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null;
const $ = id => document.getElementById(id);
/* Termo de uso do sistema (1.11.0). Mudou o texto em #termsUseView? Suba a data: todos aceitam de novo. */
const TERMO_USO_VERSAO = '2026-11-20';
/* Aviso de privacidade: texto único em #privacyNoticeTpl, copiado para entrada, cadastro, termo e página Privacidade. */
function fillPrivacyNotices(){const tpl=$('privacyNoticeTpl');if(!tpl)return;document.querySelectorAll('[data-privacy-notice]').forEach(el=>{if(!el.childElementCount)el.append(tpl.content.cloneNode(true));});}
const state = { equipmentStatus: '', equipment: [], movements: [], users: [], retirantes: [], archives: [], archiveEquipment: [], archiveMovements: [], selectedArchive: null, audit: [], invites: [], lastInviteId: null, page: 'dashboard', user: null, perfil: null, visibleTermIds: new Set(), dataStatus: 'idle' };
/* Listas longas (1.12.0): desenha 100 linhas por vez; "Mostrar mais" acrescenta outras 100. */
const PAGE_ROWS=100;
const rowLimit={equipment:PAGE_ROWS,movements:PAGE_ROWS,report:PAGE_ROWS};
const moreRow=(list,total,cols)=>total>rowLimit[list]?`<tr class="more-row"><td colspan="${cols}"><button class="secondary" type="button" data-more="${list}">Mostrar mais (${(total-rowLimit[list]).toLocaleString('pt-BR')} restantes)</button></td></tr>`:'';
/* Lista vazia: diz se ainda está carregando, se falhou ou se realmente não há registros. */
const emptyText=text=>state.dataStatus==='loading'?'Carregando…':state.dataStatus==='error'?'Não foi possível carregar os dados. <button class="secondary" type="button" data-retry>Tentar de novo</button>':esc(text);
const fields = ['tag','patrimonio','descricao','categoria','marca','modelo','numeroSerie','pertencimento','responsavel','localizacao','estado','situacao','valor','observacoes','codigoOrigem','dataAquisicao'];
const dbField = {tag:'tag',patrimonio:'patrimonio',descricao:'descricao',categoria:'categoria',marca:'marca',modelo:'modelo',numeroSerie:'numero_serie',pertencimento:'pertencimento',responsavel:'responsavel',localizacao:'localizacao',estado:'estado',situacao:'situacao',valor:'valor',observacoes:'observacoes',codigoOrigem:'codigo_origem',dataAquisicao:'data_aquisicao'};
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const localDateTime = d => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth()+1).padStart(2,'0')}-${String(x.getDate()).padStart(2,'0')}T${String(x.getHours()).padStart(2,'0')}:${String(x.getMinutes()).padStart(2,'0')}`; };
const fmt = d => d ? new Date(d).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'}) : '—';
const pill = s => `<span class="pill ${s==='Disponível'?'available':s==='Em uso'?'use':s==='Manutenção'?'maintenance':s==='Baixado'?'retired':s==='Retirada'?'out':s==='Devolução'?'in':''}">${esc(s||'—')}</span>`;
const icon = n => `<svg class="i" aria-hidden="true" focusable="false"><use href="#i-${n}"></use></svg>`;
/* Retirada em aberto cuja previsão de devolução já passou (1.7.0). */
const isOverdue = m => m.tipo==='Retirada' && !m.devolucao_em && !!m.previsao_devolucao && new Date(m.previsao_devolucao) < new Date();
/* Erros do banco e do login em português simples (1.12.0). O texto original vai para o console. */
function friendlyError(err){
  const text=String(err?.message||err||'Erro desconhecido'),code=err?.code;
  const known=[
    [/failed to fetch|networkerror|load failed|failed to send a request/i,'Sem conexão com o servidor. Confira a internet e tente de novo.'],
    [/invalid login credentials/i,'E-mail ou senha incorretos.'],
    [/user is banned/i,'Este acesso está bloqueado. Fale com o administrador.'],
    [/rate limit|too many requests/i,'Muitas tentativas seguidas. Aguarde alguns minutos.'],
    [/jwt (expired|invalid)|invalid jwt/i,'Sua sessão venceu. Saia e entre de novo.'],
    [/equipamentos_tag/i,'Já existe um equipamento com esta TAG.'],
    [/row-level security|permission denied/i,'Seu perfil não permite esta ação.']];
  const hit=known.find(([re])=>re.test(text))?.[1]
    ||(code==='23503'?'Existem registros ligados a este item, e ele não pode ser excluído.':code==='PGRST116'?'Registro não encontrado. Atualize a lista.':null);
  if(hit)console.warn('Detalhe do erro:',code||'',text);
  const shown=hit||text;
  return /[.!?…]$/.test(shown)?shown:shown+'.';
}
/* Mensagem fora da área visível também aparece em um aviso flutuante (1.12.0). A leitura por voz usa a mensagem original. */
let toastTimer=null;
function hideToast(){clearTimeout(toastTimer);$('toast').classList.add('hidden');}
function showToast(text,good){const el=$('toast');el.textContent=text;el.classList.toggle('toast-error',!good);el.classList.remove('hidden');clearTimeout(toastTimer);toastTimer=setTimeout(hideToast,good?5000:10000);}
function message(id, text='', good=false){
  const el=$(id);el.textContent=text;el.style.color=good?'#18794e':'#b42318';
  // Avisos de rotina (carregando, contagens) não precisam do flutuante.
  if(!text||/…$/.test(text)||/^(Dados atualizados|\d+ )/.test(text)||!el.closest('.main'))return;
  const box=el.getBoundingClientRect();
  if(box.bottom<0||box.top>window.innerHeight)showToast(text,good);
}
/* Ao sair, nada do usuário anterior fica na memória nem na tela (1.12.0). */
function clearSessionData(){
  Object.assign(state,{equipment:[],movements:[],users:[],retirantes:[],archives:[],archiveEquipment:[],archiveMovements:[],selectedArchive:null,audit:[],invites:[],lastInviteId:null,visibleTermIds:new Set(),equipmentStatus:'',dataStatus:'idle'});
  ['equipmentBody','movementBody','recentBody','reportBody','archivesBody','archiveEquipmentBody','archiveMovementsBody','auditBody','termsFilterBody'].forEach(id=>{$(id).innerHTML='';});
  $('termsFilterBody').innerHTML='<tr><td colspan="5" class="empty">Selecione uma data para consultar os termos.</td></tr>';
  ['searchEquipment','searchMovement','globalSearch','searchAudit','termsDate','reportSearch'].forEach(id=>{$(id).value='';});
  ['globalMessage','usersMessage','inviteMessage','auditMessage','archivesMessage','termsFilterMessage','reportMessage'].forEach(id=>message(id));
  ['statTotal','statAvailable','statInUse','statMaintenance'].forEach(id=>{$(id).textContent='—';});
  $('overdueCard').classList.add('hidden');$('overdueText').textContent='';
  $('archiveDetails').classList.add('hidden');$('reportSummary').textContent='';
  $('equipmentForm').reset();$('movementForm').reset();$('returnForm').reset();$('returnEquipmentName').textContent='';
  resetRowLimits();hideToast();
}
function resetRowLimits(){Object.keys(rowLimit).forEach(k=>{rowLimit[k]=PAGE_ROWS;});}
function showLogin(){
  clearSessionData();
  $('borrowerForm').reset();$('createUserForm').reset();$('usersBody').innerHTML='';$('invitesBody').innerHTML='';$('invitationLink').value='';$('invitationResult').classList.add('hidden');
  document.querySelectorAll('dialog[open]').forEach(d=>d.close());
  const token=new URLSearchParams(window.location.search).get('cadastro');
  const register=!!token && /^[a-zA-Z0-9_-]{43}$/.test(token);
  $('registerView').classList.toggle('hidden',!register);
  $('loginView').classList.toggle('hidden',register);
  $('termsUseView').classList.add('hidden');
  $('appView').classList.add('hidden');
}
async function showApp(session){
  state.user=session.user;
  state.perfil=null;state.dataStatus='loading';
  $('userEmail').textContent=session.user.email||'';
  $('userAvatar').textContent=(session.user.email||'?').replace(/@.*/,'').split(/[._-]+/).filter(Boolean).slice(0,2).map(p=>p[0].toUpperCase()).join('')||'?';
  $('userProfile').textContent='Verificando acesso…';
  $('loginView').classList.add('hidden');
  $('registerView').classList.add('hidden');
  $('appView').classList.remove('hidden');
  applyPermissions();
  const {data,error}=await db.from('perfis_usuarios').select('perfil,termo_uso_versao').eq('usuario_id',session.user.id).maybeSingle();
  if(state.user?.id!==session.user.id)return;
  if(error){
    state.dataStatus='error';$('userProfile').textContent='Acesso não verificado';renderLists();
    message('globalMessage','Não foi possível verificar seu acesso: '+friendlyError(error));
    return;
  }
  if(!data?.perfil){
    state.dataStatus='idle';$('userProfile').textContent='Sem perfil';renderLists();
    message('globalMessage','Acesso sem perfil definido. Peça ao administrador para atribuir um perfil ou confira se a atualização SQL foi aplicada.');
    return;
  }
  // Termo de uso: primeiro acesso ou versão nova → aceite antes de abrir o sistema.
  if(data.termo_uso_versao!==TERMO_USO_VERSAO){showTermsUse(session);return;}
  $('termsUseView').classList.add('hidden');
  state.perfil=data.perfil;
  $('userProfile').textContent=roleLabel(data.perfil);
  applyPermissions();
  await loadAll();
}
async function login(e){e.preventDefault(); if(!db){message('loginMessage','Configure a URL e a chave do Supabase no arquivo app.js.');return;} message('loginMessage','Entrando…',true); const {error}=await db.auth.signInWithPassword({email:$('email').value.trim(),password:$('password').value}); if(error)message('loginMessage',friendlyError(error)); else message('loginMessage','',true);}
function showTermsUse(session){
  state.termsSession=session;
  $('appView').classList.add('hidden');$('termsUseView').classList.remove('hidden');
  $('termsUseVersion').textContent=TERMO_USO_VERSAO;$('termsUseAccept').checked=false;message('termsUseMessage','');
}
async function acceptTermsUse(e){
  e.preventDefault();
  if(!$('termsUseAccept').checked){message('termsUseMessage','Para usar o sistema, marque que leu e aceita o termo.');$('termsUseAccept').focus();return;}
  const button=$('termsUseForm').querySelector('button[type="submit"]');button.disabled=true;message('termsUseMessage','Registrando…',true);
  const {data,error}=await db.rpc('aceitar_termo_uso',{p_versao:TERMO_USO_VERSAO});
  button.disabled=false;
  if(error||data!==true){message('termsUseMessage','Não foi possível registrar o aceite'+(error?': '+friendlyError(error):'.')+' Tente de novo.');return;}
  message('termsUseMessage','');const session=state.termsSession;state.termsSession=null;
  if(session)await showApp(session);
}
async function logout(){if(db)await db.auth.signOut();state.user=null;state.perfil=null;showLogin();}
async function fetchActiveEquipment(){
  const rows=[];
  try{
    for(let offset=0;offset<100000;offset+=500){
      const {data,error}=await db.from('equipamentos').select('*').is('ciclo_arquivado_id',null).order('created_at',{ascending:false}).order('id',{ascending:true}).range(offset,offset+499);
      if(error)throw error;rows.push(...(data||[]));if(!data||data.length<500)return {data:rows,error:null};
    }
    throw new Error('O inventário excede o limite de carregamento.');
  }catch(error){return {data:null,error};}
}
async function fetchActiveMovements(){
  const rows=[];
  try{
    for(let offset=0;offset<100000;offset+=500){
      const {data,error}=await db.from('movimentacoes')
        .select('*, equipamentos(tag, patrimonio, descricao)')
        .is('ciclo_arquivado_id',null)
        .order('created_at',{ascending:false})
        .order('id',{ascending:true})
        .range(offset,offset+499);
      if(error)throw error;
      rows.push(...(data||[]));
      if(!data||data.length<500)return {data:rows,error:null};
    }
    throw new Error('O histórico excede o limite de carregamento.');
  }catch(error){return {data:null,error};}
}
/* Devolve true quando tudo carregou sem aviso: só então quem chamou pode trocar a mensagem por uma de sucesso. */
async function loadAll(){
  if(!db||!state.perfil)return;
  const userId=state.user?.id;
  loadSeq++;
  message('globalMessage','Carregando dados…',true);
  const [e,m]=await Promise.all([fetchActiveEquipment(),fetchActiveMovements()]);
  // Saiu ou trocou de conta enquanto carregava: descarta a resposta.
  if(state.user?.id!==userId)return;
  if(e.error||m.error){
    if(state.dataStatus!=='ready'){state.dataStatus='error';renderLists();}
    message('globalMessage','Erro ao carregar: '+friendlyError(e.error||m.error));return;
  }
  state.equipment=e.data||[];state.movements=m.data||[];state.dataStatus='ready';lastLoadAt=Date.now();
  const erroTermos=await loadVisibleTermIds();
  if(state.user?.id!==userId)return;
  renderAll();
  if(erroTermos)message('globalMessage','Dados carregados, mas não foi possível verificar permissões dos termos: '+friendlyError(erroTermos));
  else message('globalMessage','Dados atualizados.',true);
  return !erroTermos;
}
/* Ao voltar para a aba, busca o que os outros mudaram (1.13.0). É silencioso: não roda com janela aberta,
   respeita 1 minuto entre buscas e só redesenha se algo mudou. Se falhar, mantém a lista e tenta na próxima volta. */
const REFRESH_AFTER_MS=60000;
let loadSeq=0,lastLoadAt=0,quietLoading=false;
async function refreshOnReturn(){
  const blocked=()=>document.visibilityState!=='visible'||!state.perfil||state.dataStatus!=='ready'||!!document.querySelector('dialog[open]');
  if(quietLoading||blocked()||Date.now()-lastLoadAt<REFRESH_AFTER_MS)return;
  const userId=state.user?.id,seq=loadSeq;
  quietLoading=true;
  try{
    const [e,m]=await Promise.all([fetchActiveEquipment(),fetchActiveMovements()]);
    // Descarta se a pessoa saiu, abriu uma janela ou fez outra ação que já recarregou os dados.
    if(e.error||m.error||state.user?.id!==userId||loadSeq!==seq||blocked())return;
    lastLoadAt=Date.now();
    const equipment=e.data||[],movements=m.data||[];
    if(JSON.stringify([equipment,movements])===JSON.stringify([state.equipment,state.movements]))return;
    state.equipment=equipment;state.movements=movements;
    await loadVisibleTermIds();
    if(state.user?.id!==userId||loadSeq!==seq)return;
    if(document.querySelector('dialog[open]'))renderLists();else renderAll();
    if(/^$|^Dados atualizados/.test($('globalMessage').textContent))message('globalMessage','Dados atualizados: houve mudanças enquanto você estava fora.',true);
  }catch(err){console.warn('Atualização ao voltar não concluída:',err?.message||err);}
  finally{quietLoading=false;}
}
const roleLabel = perfil => ({administrador:'Administrador',operador:'Operador',consulta:'Consulta'})[perfil]||'Sem perfil';
const canManageEquipment = () => state.perfil === 'administrador';
const canMove = () => ['administrador','operador'].includes(state.perfil);
const canViewTerms = () => ['administrador','operador','consulta'].includes(state.perfil);
const isTermVisible = id => state.visibleTermIds.has(id);
const canManageUsers = () => state.perfil === 'administrador';
function denyAction(){message('globalMessage','Seu perfil não permite executar esta ação.');}
function applyPermissions(){
  document.querySelector('[data-page="users"]').classList.toggle('hidden',!canManageUsers());
  document.querySelector('[data-page="archives"]').classList.toggle('hidden',!canManageUsers());
  document.querySelector('[data-page="audit"]').classList.toggle('hidden',!canManageUsers());
  $('newEquipmentBtn').classList.toggle('hidden',!canManageEquipment());$('importEquipmentBtn').classList.toggle('hidden',!canManageEquipment());
  $('newMovementBtn').classList.toggle('hidden',!canMove());
  $('scanMovementBtn').classList.toggle('hidden',!canMove());
  ['topScanBtn','navQrBtn','qaMovementBtn','qaReturnBtn'].forEach(id=>$(id).classList.toggle('hidden',!canMove()));
  $('qaEquipmentBtn').classList.toggle('hidden',!canManageEquipment());
  $('termsSearchPanel').classList.toggle('hidden',!canViewTerms());
  if(!canManageUsers() && ['users','archives','audit'].includes(state.page))goto('dashboard');
  renderEquipment();renderMovements();
}
function renderLists(){renderEquipment();renderMovements();renderRecent();if(state.page==='reports')renderReport();}
function renderAll(){renderStats();populateCategories();populateMovementEquipment();renderLists();}
function renderStats(){
  const total=state.equipment.length,count=s=>state.equipment.filter(x=>x.situacao===s).length;
  $('statTotal').textContent=total.toLocaleString('pt-BR');
  [['statAvailable','Disponível'],['statInUse','Em uso'],['statMaintenance','Manutenção']].forEach(([id,s])=>{
    const n=count(s),pct=total?Math.round(n*100/total):0;
    $(id).textContent=n.toLocaleString('pt-BR');$(id+'Share').textContent=total?pct+'%':'';$(id+'Bar').style.width=pct+'%';
  });
  document.querySelectorAll('#statusChips [data-count]').forEach(b=>{b.textContent=(b.dataset.count?count(b.dataset.count):total).toLocaleString('pt-BR');});
  const late=state.movements.filter(isOverdue);
  $('overdueCard').classList.toggle('hidden',!late.length);
  if(late.length){
    const names=late.map(movementName);
    $('overdueTitle').textContent=late.length===1?'1 devolução passou da previsão':`${late.length} devoluções passaram da previsão`;
    $('overdueText').textContent=`${names.slice(0,2).join(', ')}${names.length>2?` e mais ${names.length-2} item(ns)`:''}. Contate os retirantes ou registre a devolução.`;
  }
}
/* Pesquisa única (1.14.0): a lista, o Exportar, o relatório e as etiquetas QR usam a mesma regra.
   O plural também acha o singular: "notebooks" encontra "Notebook Dell" e "roteadores", "Roteador". */
const singular=w=>w.length<5?w:w.replace(/ões$/,'ão').replace(/([rz])es$/,'$1').replace(/([^s])s$/,'$1');
function searchMatcher(text){
  const q=String(text||'').trim().toLowerCase();if(!q)return ()=>true;
  const options=[...new Set([q,q.split(/\s+/).map(singular).join(' ')])];
  return values=>values.some(v=>{const t=String(v||'').toLowerCase();return options.some(o=>t.includes(o));});
}
const equipmentSearchValues=x=>[x.tag,x.patrimonio,x.descricao,x.marca,x.modelo,x.numero_serie];
const movementSearchValues=m=>[movementName(m),m.responsavel,m.destino];
/* O que está escolhido na tela Equipamentos: "matches" filtra, "labels" descreve para quem lê o arquivo. */
function equipmentFilter(){
  const text=$('searchEquipment').value.trim(),status=state.equipmentStatus,cat=$('categoryFilter').value,found=searchMatcher(text);
  return {active:!!(text||status||cat),text,labels:[['Pesquisa',text],['Categoria',cat],['Situação',status]].filter(([,v])=>v),
    matches:x=>found(equipmentSearchValues(x))&&(!status||x.situacao===status)&&(!cat||x.categoria===cat)};
}
function renderEquipment(){const filter=equipmentFilter(),status=state.equipmentStatus;document.querySelectorAll('#statusChips [data-status]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.status===status)));const arr=state.equipment.filter(filter.matches);$('equipmentFilterInfo').textContent=filter.active&&arr.length?`${arr.length} de ${state.equipment.length} equipamento(s). Exportar e Etiquetas QR usam só esta lista.`:'';$('equipmentBody').innerHTML=arr.length?arr.slice(0,rowLimit.equipment).map(x=>{const code=esc(x.tag||x.patrimonio||'');return `<tr><td data-label="TAG / Patrimônio" class="cell-code"><span class="code">${esc(x.tag||'—')}</span><small>${x.patrimonio?'Pat. '+esc(x.patrimonio):'Sem patrimônio'}</small></td><td data-label="Equipamento" class="cell-title"><strong>${esc(x.descricao)}</strong><small>${esc([x.marca,x.modelo].filter(Boolean).join(' ')||'')}</small></td><td data-label="Categoria">${esc(x.categoria||'—')}</td><td data-label="Localização">${esc(x.localizacao||'—')}</td><td data-label="Estado">${esc(x.estado||'—')}</td><td data-label="Situação" class="cell-status">${pill(x.situacao)}</td><td data-label="Ações" class="cell-actions"><div class="table-actions">${canManageEquipment()?`<button class="secondary icon-only" type="button" data-action="edit" data-id="${x.id}" aria-label="Editar ${code}" title="Editar">${icon('edit')}</button>`:''}<button class="secondary icon-only" type="button" data-action="qr" data-id="${x.id}" aria-label="QR Code de ${code}" title="QR Code">${icon('qr')}</button>${canManageEquipment()?`<button class="secondary icon-only danger-btn" type="button" data-action="delete" data-id="${x.id}" aria-label="Excluir ${code}" title="Excluir">${icon('trash')}</button>`:''}</div></td></tr>`;}).join('')+moreRow('equipment',arr.length,7):`<tr><td colspan="7" class="empty">${emptyText('Nenhum equipamento encontrado.')}</td></tr>`;}
function movementName(m){return m.equipamentos?.descricao||state.equipment.find(e=>e.id===m.equipamento_id)?.descricao||'Equipamento removido';}
async function loadVisibleTermIds(){
  state.visibleTermIds=new Set();
  const ids=state.movements.filter(m=>m.tipo==='Retirada'&&m.devolucao_em&&m.termo_versao).map(m=>m.id);
  if(!ids.length||!canViewTerms())return;
  try{
    // A RPC de privacidade aceita no maximo 500 IDs por chamada; os lotes vão juntos para abrir mais rápido.
    const lots=[];for(let offset=0;offset<ids.length;offset+=200)lots.push(ids.slice(offset,offset+200));
    const answers=await Promise.all(lots.map(lot=>db.rpc('listar_termos_visiveis',{p_ids:lot})));
    const failed=answers.find(x=>x.error);if(failed)throw failed.error;
    state.visibleTermIds=new Set(answers.flatMap(x=>(x.data||[]).map(t=>t.movimentacao_id)));
  }catch(err){return err;}
  return null;
}
function renderMovements(){const found=searchMatcher($('searchMovement').value),type=$('movementFilter').value;const typeOk=m=>!type||(type==='open'?m.tipo==='Retirada'&&!m.devolucao_em:type==='overdue'?isOverdue(m):m.tipo===type);const arr=state.movements.filter(m=>found(movementSearchValues(m))&&typeOk(m));$('movementBody').innerHTML=arr.length?arr.slice(0,rowLimit.movements).map(m=>`<tr><td data-label="Data/hora">${fmt(m.created_at||m.retirada_em)}</td><td data-label="Equipamento" class="cell-title"><strong>${esc(movementName(m))}</strong><small class="code">${esc(m.equipamentos?.tag||'')}</small></td><td data-label="Tipo" class="cell-status">${pill(m.tipo)}${isOverdue(m)?' <span class="pill late">Atrasada</span>':''}</td><td data-label="Responsável">${esc(m.responsavel||'—')}</td><td data-label="Retirada">${fmt(m.retirada_em)}</td><td data-label="Devolução">${fmt(m.devolucao_em)}</td><td data-label="Ação" class="cell-actions">${canMove()&&m.tipo==='Retirada'&&!m.devolucao_em?`<button class="primary" type="button" data-action="return" data-id="${m.id}">Devolver</button>`:canViewTerms()&&isTermVisible(m.id)&&m.tipo==='Retirada'&&m.devolucao_em&&m.termo_versao?`<button class="secondary" data-term-id="${esc(m.id)}">Termo PDF</button>`:'—'}</td></tr>`).join('')+moreRow('movements',arr.length,7):`<tr><td colspan="7" class="empty">${emptyText('Nenhuma movimentação encontrada.')}</td></tr>`;}
/* Consulta termos concluídos pela data real da ação escolhida, não pela criação do registro. */
async function searchIssuedTerms(){
  if(!canViewTerms()){denyAction();return;}
  const day=$('termsDate').value, action=$('termsAction').value;
  if(!/^\d{4}-\d{2}-\d{2}$/.test(day)){message('termsFilterMessage','Escolha o dia da ação.');return;}
  const [year,month,date]=day.split('-').map(Number);
  const from=new Date(year,month-1,date),to=new Date(year,month-1,date+1);
  if(from.getFullYear()!==year||from.getMonth()!==month-1||from.getDate()!==date){
    message('termsFilterMessage','Data inválida.');return;
  }
  const userId=state.user?.id,button=$('searchTermsBtn');button.disabled=true;
  $('termsFilterBody').innerHTML='<tr><td class="empty" colspan="5">Buscando termos…</td></tr>';
  message('termsFilterMessage','Consultando termos…',true);
  try{
    const {data:results,error}=await db.rpc('listar_termos_por_dia',{
      p_inicio:from.toISOString(),p_fim:to.toISOString(),p_acao:action
    });
    if(state.user?.id!==userId)return;
    if(error)throw error;
    $('termsFilterBody').innerHTML=results.length?results.map(m=>`<tr><td data-label="Data da ação">${esc(fmt(m.acao_em))}</td><td data-label="TAG">${esc(m.tag||m.patrimonio||'—')}</td><td data-label="Equipamento">${esc(m.descricao||'Equipamento removido')}</td><td data-label="Responsável">${esc(m.responsavel||'—')}</td><td class="cell-actions"><button class="secondary" type="button" data-term-id="${esc(m.movimentacao_id)}">Termo PDF</button></td></tr>`).join(''):'<tr><td colspan="5" class="empty">Nenhum termo concluído nesta data.</td></tr>';
    message('termsFilterMessage',`${results.length} termo(s) encontrado(s) para ${action.toLowerCase()} em ${date.toString().padStart(2,'0')}/${month.toString().padStart(2,'0')}/${year}.${results.length===10000?' Limite de exibição atingido.':''}`,true);
  }catch(error){
    $('termsFilterBody').innerHTML='<tr><td colspan="5" class="empty">Não foi possível consultar os termos.</td></tr>';
    message('termsFilterMessage','Falha na consulta: '+friendlyError(error));
  }finally{button.disabled=false;}
}
function renderRecent(){const arr=state.movements.slice(0,8);$('recentBody').innerHTML=arr.length?arr.map(m=>`<tr><td data-label="Data/hora">${fmt(m.created_at||m.retirada_em)}</td><td data-label="Equipamento" class="cell-title"><strong>${esc(movementName(m))}</strong><small class="code">${esc(m.equipamentos?.tag||'')}</small></td><td data-label="Tipo" class="cell-status">${pill(m.tipo)}</td><td data-label="Responsável">${esc(m.responsavel||'—')}</td></tr>`).join(''):`<tr><td colspan="4" class="empty">${emptyText('Nenhuma movimentação registrada.')}</td></tr>`;}
function populateCategories(){const select=$('categoryFilter'),current=select.value,cats=[...new Set(state.equipment.map(x=>x.categoria).filter(Boolean))].sort();select.innerHTML='<option value="">Todas as categorias</option>'+cats.map(c=>`<option>${esc(c)}</option>`).join('');select.value=current;}
function populateMovementEquipment(){const select=$('movementEquipment'),available=state.equipment.filter(x=>x.situacao==='Disponível');select.innerHTML='<option value="">Selecione…</option>'+available.map(x=>`<option value="${x.id}">${esc(x.tag||x.patrimonio||'Sem código')} — ${esc(x.descricao)}</option>`).join('');}
function goto(page){if(['users','archives','audit'].includes(page)&&!canManageUsers()){denyAction();return;}if(state.page!==page){hideToast();if(!/…$|^Erro ao carregar|^Dados carregados/.test($('globalMessage').textContent))message('globalMessage');}if(page==='reports'&&state.page==='equipment'){$('reportSearch').value=$('searchEquipment').value;rowLimit.report=PAGE_ROWS;}state.page=page;document.querySelectorAll('.page').forEach(x=>x.classList.add('hidden'));$(`${page}Page`).classList.remove('hidden');document.querySelectorAll('.nav-item[data-page]').forEach(x=>{const on=x.dataset.page===page;x.classList.toggle('active',on);if(on)x.setAttribute('aria-current','page');else x.removeAttribute('aria-current');});setNavMore(false);document.documentElement.scrollTop=0;$('pageTitle').textContent=({dashboard:'Painel geral',equipment:'Equipamentos',movements:'Retiradas e devoluções',reports:'Relatórios',users:'Usuários',archives:'Arquivos anteriores',audit:'Auditoria',privacy:'Privacidade',about:'Sobre o Inventário'})[page];if(page==='reports')renderReport();if(page==='users')loadUsers();if(page==='archives')loadArchives();if(page==='audit')loadAudit();}
function openEquipment(item=null){if(!canManageEquipment()){denyAction();return;}$('equipmentForm').reset();$('equipmentId').value=item?.id||'';$('equipmentDialogTitle').textContent=item?'Editar equipamento':'Novo equipamento';fields.forEach(f=>{const el=$(f);if(el)el.value=item?.[dbField[f]]??'';});message('equipmentMessage');setEquipmentStatusField(item?.situacao||'Disponível',!!item&&state.movements.some(m=>m.equipamento_id===item.id&&m.tipo==='Retirada'&&!m.devolucao_em));$('estado').value=item?.estado||'Bom';$('equipmentDialog').showModal();}
/* Com retirada em aberto, "Em uso" só muda pela devolução: o campo aparece travado e não é enviado (1.12.0).
   Item "Em uso" sem retirada em aberto continua podendo ser corrigido à mão. */
function setEquipmentStatusField(value,openOut){
  const select=$('situacao'),inUse=value==='Em uso';
  select.querySelector('[data-in-use]')?.remove();
  if(inUse){const option=document.createElement('option');option.textContent='Em uso';option.dataset.inUse='';select.append(option);}
  select.value=value;select.disabled=inUse&&openOut;$('situacaoHint').classList.toggle('hidden',!select.disabled);
}
let equipmentSaving=false;
async function saveEquipment(e){
  e.preventDefault();if(!canManageEquipment()){denyAction();return;}if(equipmentSaving)return;
  const id=$('equipmentId').value,payload={};
  fields.forEach(f=>{const v=$(f).value.trim();payload[dbField[f]]=f==='valor'?(v===''?null:Number(v)):(v||null);});
  if($('situacao').disabled)delete payload.situacao;
  if(!payload.tag)payload.tag=`EQ-${Date.now().toString().slice(-8)}`;
  equipmentSaving=true;const button=$('equipmentForm').querySelector('[type="submit"]');button.disabled=true;
  message('equipmentMessage','Salvando…',true);
  try{
    const {error}=id?await db.from('equipamentos').update(payload).eq('id',id).select().single():await db.from('equipamentos').insert({...payload,criado_por:state.user.id}).select().single();
    if(error)throw error;
    $('equipmentDialog').close();if(await loadAll())message('globalMessage',id?'Equipamento atualizado.':'Equipamento cadastrado.',true);
  }catch(err){message($('equipmentDialog').open?'equipmentMessage':'globalMessage','Não foi possível salvar: '+friendlyError(err));}
  finally{equipmentSaving=false;button.disabled=false;}
}
async function deleteEquipment(id){
  if(!canManageEquipment()){denyAction();return;}
  const item=state.equipment.find(x=>x.id===id);if(!item)return;
  if(!confirm(`Excluir “${item.descricao}”? Esta ação não pode ser desfeita.`))return;
  try{
    const {data,error}=await db.from('equipamentos').delete().eq('id',id).select('id');
    if(error?.code==='23503'){message('globalMessage','Este equipamento tem histórico de retiradas e não pode ser excluído. Se ele saiu de uso, edite e mude a situação para Baixado.');return;}
    if(error)throw error;
    if(!data?.length)throw new Error('Registro não encontrado. Atualize a lista.');
    if(await loadAll())message('globalMessage',`“${item.descricao}” excluído.`,true);
  }catch(err){message('globalMessage','Não foi possível excluir: '+friendlyError(err));}
}
function openMovement(){if(!canMove()){denyAction();return;} $('movementForm').reset();message('movementMessage','');$('movementOutAt').value=localDateTime(new Date());$('movementDialog').showModal();loadRetirantes(); }
async function loadRetirantes(){
  const select=$('movementResponsible');select.disabled=true;
  select.innerHTML='<option value="">Carregando…</option>';
  try{
    const {data,error}=await db.rpc('listar_retirantes');if(error)throw error;
    state.retirantes=data||[];
    select.innerHTML='<option value="">Selecione o retirante…</option>'+state.retirantes.map(r=>`<option value="${esc(r.usuario_id)}">${esc(r.nome)} (${esc(r.usuario_id.slice(0,8))})</option>`).join('');
    if(state.retirantes.some(r=>r.usuario_id===state.user?.id))select.value=state.user.id;
    if(!state.retirantes.length)message('movementMessage','Nenhum retirante com cadastro completo. Peça ao administrador para preencher os dados em Usuários.');
  }catch(err){message('movementMessage','Não foi possível carregar retirantes: '+friendlyError(err));}
  finally{select.disabled=false;}
}
/* Mesma regra do banco: nada no futuro (com folga de 1 minuto) nem antes de 1900 (1.12.0). */
const validMovementDate=d=>Number.isFinite(d.getTime())&&d.getTime()<=Date.now()+60000&&d.getFullYear()>=1900;
let movementSaving=false;
async function saveMovement(e){
  e.preventDefault();if(!canMove()){denyAction();return;}if(movementSaving)return;
  const equipmentId=$('movementEquipment').value,retiranteId=$('movementResponsible').value;
  const item=state.equipment.find(x=>x.id===equipmentId);
  if(!item||item.situacao!=='Disponível'){message('movementMessage','Equipamento indisponível. Atualize a lista.');return;}
  if(!retiranteId){message('movementMessage','Selecione um retirante cadastrado.');return;}
  const outAt=new Date($('movementOutAt').value),dueAt=$('movementDueAt').value?new Date($('movementDueAt').value):null;
  if(!validMovementDate(outAt)){message('movementMessage','Confira a data da retirada: ela não pode estar no futuro.');return;}
  if(dueAt&&dueAt<outAt){message('movementMessage','A previsão de devolução não pode ser antes da retirada.');return;}
  const payload={p_equipamento_id:equipmentId,p_retirante_id:retiranteId,p_destino:$('movementDestination').value.trim()||null,
    p_retirada_em:new Date($('movementOutAt').value).toISOString(),p_previsao_devolucao:$('movementDueAt').value?new Date($('movementDueAt').value).toISOString():null,
    p_estado_retirada:$('movementCondition').value,p_observacoes:$('movementNotes').value.trim()||null,
    p_local_acao:$('movementLocation').value.trim(),p_avarias_retirada:$('movementDamage').value==='true'};
  movementSaving=true;const button=$('movementForm').querySelector('[type="submit"]');button.disabled=true;
  message('movementMessage','Registrando…',true);
  try{
    const {error}=await db.rpc('registrar_retirada_termo',payload);if(error)throw error;
    $('movementDialog').close();await loadAll();goto('movements');
  }catch(err){message('movementMessage','Não foi possível registrar: '+friendlyError(err));}
  finally{movementSaving=false;button.disabled=false;}
}
function openReturn(m){if(!canMove()){denyAction();return;}$('returnForm').reset();message('returnMessage','');$('returnMovementId').value=m.id;$('returnEquipmentName').textContent=movementName(m);$('returnAt').value=localDateTime(new Date());$('returnDialog').showModal();}
let returnSaving=false;
async function saveReturn(e){
  e.preventDefault();if(!canMove()){denyAction();return;}if(returnSaving)return;
  const id=$('returnMovementId').value,m=state.movements.find(x=>x.id===id);if(!m)return;
  const backAt=new Date($('returnAt').value);
  // Retirada antiga gravada com data no futuro: a devolução na mesma data libera o item.
  const outTime=m.retirada_em?new Date(m.retirada_em).getTime():0;
  if(!validMovementDate(backAt)&&!(outTime>Date.now()&&backAt.getTime()<=outTime)){message('returnMessage','Confira a data da devolução: ela não pode estar no futuro.');return;}
  // O campo não tem segundos: compara com o minuto da retirada.
  if(backAt.getTime()+59999<outTime){message('returnMessage',`A devolução não pode ser antes da retirada (${fmt(m.retirada_em)}).`);return;}
  returnSaving=true;const button=$('returnForm').querySelector('[type="submit"]');button.disabled=true;
  message('returnMessage','Registrando devolução…',true);
  try{
    const {error}=await db.rpc('registrar_devolucao_termo',{p_movimentacao_id:id,p_devolucao_em:new Date($('returnAt').value).toISOString(),p_estado_devolucao:$('returnCondition').value,p_observacoes_devolucao:$('returnNotes').value.trim()||null,p_ocorrencia:$('returnOccurrence').value});
    if(error)throw error;
    $('returnDialog').close();await loadAll();
    if(m.termo_versao&&isTermVisible(id))await openEquipmentTerm(id);
    else if(m.termo_versao)message('globalMessage','Devolução registrada. O termo em PDF fica disponível para quem retirou e para os administradores.',true);
    else message('globalMessage','Devolução registrada. Esta retirada antiga não possui os dados necessários para gerar o termo automático.',true);
  }catch(err){message('returnMessage','Não foi possível registrar: '+friendlyError(err));}
  finally{returnSaving=false;button.disabled=false;}
}
/* Texto que comeca com = + - @ ou tabulacao vira formula no Excel; o apostrofo o mantem como texto (1.5.5). */
const csvCell=v=>{let t=String(v??'');if(typeof v==='string'&&/^[=+\-@\t\r]/.test(t))t="'"+t;return `"${t.replace(/"/g,'""')}"`;};
function csvDownload(headers, rows, filename){const all=[headers,...rows];const csv='\ufeff'+all.map(r=>r.map(csvCell).join(';')).join('\r\n');const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8;'}));const a=document.createElement('a');a.href=url;a.download=filename;a.style.display='none';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
/* Padrão de exportação (1.8.0): as mesmas colunas e formatos na prévia, no CSV, no Excel e no PDF.
   "pdf" é o peso da coluna na largura do PDF; colunas sem peso saem só nas planilhas. */
const EQUIPMENT_COLUMNS=[
 {key:'tag',label:'TAG',width:14,pdf:5},
 {key:'patrimonio',label:'Patrimônio',width:14,pdf:6},
 {key:'descricao',label:'Descrição',width:34,pdf:14,wrap:true},
 {key:'categoria',label:'Categoria',width:16,pdf:7},
 {key:'marca',label:'Marca',width:14,pdf:6},
 {key:'modelo',label:'Modelo',width:16,pdf:7},
 {key:'numero_serie',label:'Número de série',width:18,pdf:8},
 {key:'pertencimento',label:'Setor',width:16,pdf:7},
 {key:'responsavel',label:'Responsável habitual',width:22,pdf:9},
 {key:'localizacao',label:'Localização',width:18,pdf:8},
 {key:'estado',label:'Estado',width:12,pdf:5},
 {key:'situacao',label:'Situação',width:13,pdf:6},
 {key:'valor',label:'Valor (R$)',type:'money',width:14,pdf:6},
 {key:'data_aquisicao',label:'Data de aquisição',type:'date',width:15},
 {key:'codigo_origem',label:'Código de origem',width:16},
 {key:'observacoes',label:'Observações',width:40,pdf:12,wrap:true}];
const movementSituation=m=>m.devolucao_em?'Devolvido':isOverdue(m)?'Atrasada':m.tipo==='Retirada'?'Em aberto':'—';
function movementColumns(equipment=state.equipment){
 const eq=m=>m.equipamentos||equipment.find(e=>e.id===m.equipamento_id)||{};
 return [
 {key:'tag',label:'TAG',get:m=>eq(m).tag,width:14,pdf:5},
 {key:'patrimonio',label:'Patrimônio',get:m=>eq(m).patrimonio,width:14,pdf:6},
 {key:'equipamento',label:'Equipamento',get:m=>eq(m).descricao||'Equipamento removido',width:32,pdf:12,wrap:true},
 {key:'tipo',label:'Tipo',width:11,pdf:5},
 {key:'situacao',label:'Situação',get:movementSituation,width:12,pdf:5},
 {key:'responsavel',label:'Responsável',width:24,pdf:10},
 {key:'destino',label:'Setor/destino',width:18,pdf:8},
 {key:'retirada_em',label:'Retirada em',type:'datetime',width:17,pdf:7},
 {key:'previsao_devolucao',label:'Previsão de devolução',type:'datetime',width:17,pdf:7},
 {key:'devolucao_em',label:'Devolução em',type:'datetime',width:17,pdf:7},
 {key:'estado_retirada',label:'Estado na retirada',width:13,pdf:5},
 {key:'estado_devolucao',label:'Estado na devolução',width:13,pdf:5},
 {key:'observacoes',label:'Observações',width:36,pdf:9,wrap:true},
 {key:'observacoes_devolucao',label:'Observações da devolução',width:36,pdf:9,wrap:true},
 {key:'created_at',label:'Registrado em',type:'datetime',width:17}];
}
const AUDIT_COLUMNS=[
 {key:'ocorrido_em',label:'Data/hora',type:'datetime',width:17,pdf:8},
 {key:'autor',label:'Quem',get:a=>a.autor_email||'Conta excluída',width:28,pdf:14},
 {key:'acao',label:'Ação',get:a=>auditActionLabel[a.acao]||a.acao,width:24,pdf:11},
 {key:'entidade',label:'Tipo',get:a=>auditEntityLabel[a.entidade]||a.entidade,width:16,pdf:8},
 {key:'descricao',label:'Item',width:34,pdf:17,wrap:true},
 {key:'detalhes',label:'Detalhes',get:a=>auditDetail(a),width:60,pdf:32,wrap:true}];
const byDescription=list=>[...list].sort((a,b)=>String(a.descricao||'').localeCompare(String(b.descricao||''),'pt-BR'));
const brDate=v=>v?v.split('-').reverse().join('/'):'';
const periodText=(start,end)=>start&&end?`${brDate(start)} a ${brDate(end)}`:start?`a partir de ${brDate(start)}`:end?`até ${brDate(end)}`:'todo o período';
function equipmentSummary(rows){const total=rows.reduce((s,x)=>s+(Number(x.valor)||0),0);return `Valor total: R$ ${InventoryExport.money(total)}`;}
function movementSummary(rows){const open=rows.filter(m=>m.tipo==='Retirada'&&!m.devolucao_em).length,late=rows.filter(isOverdue).length;return `${open} em aberto · ${late} atrasada${late===1?'':'s'}`;}
const issuer=()=>state.user?.email||'';
function reportDoc(){
 const type=$('reportType').value,rows=reportRows(),status=$('reportStatus'),statusText=status.options[status.selectedIndex]?.text||'Todas',search=$('reportSearch').value.trim(),searched=search?[['Pesquisa',search]]:[],suffix=search?'-'+search:'';
 if(type==='equipment')return {subject:'relatorio-equipamentos'+suffix,title:'Relatório de equipamentos',sheet:'Equipamentos',columns:EQUIPMENT_COLUMNS,rows,issuer:issuer(),
  filters:[...searched,['Cadastrados em',periodText($('reportStart').value,$('reportEnd').value)],['Situação',statusText]],summary:equipmentSummary(rows)};
 return {subject:'relatorio-movimentacoes'+suffix,title:'Relatório de retiradas e devoluções',sheet:'Movimentações',columns:movementColumns(),rows,issuer:issuer(),
  filters:[...searched,['Retiradas em',periodText($('reportStart').value,$('reportEnd').value)],['Tipo/situação',statusText]],summary:movementSummary(rows)};
}
function equipmentDoc(){const filter=equipmentFilter(),rows=byDescription(state.equipment.filter(filter.matches));return {subject:'cadastro-equipamentos'+(filter.text?'-'+filter.text:''),title:'Cadastro de equipamentos',sheet:'Equipamentos',columns:EQUIPMENT_COLUMNS,rows,issuer:issuer(),filters:filter.active?filter.labels:[['Abrangência','todos os equipamentos do ciclo atual']],summary:equipmentSummary(rows)};}
function auditDoc(){
 const q=$('searchAudit').value.trim(),ent=$('auditEntityFilter'),rows=auditRows();
 return {subject:'auditoria',title:'Trilha de auditoria',sheet:'Auditoria',columns:AUDIT_COLUMNS,rows,issuer:issuer(),
  filters:[['Tipo de registro',ent.options[ent.selectedIndex]?.text||'Todos os tipos'],['Pesquisa',q||'nenhuma']]};
}
function archiveDoc(kind){
 const a=state.archives.find(x=>x.id===state.selectedArchive)||{};
 const filters=[['Arquivo',a.nome||'—'],['Arquivado em',InventoryExport.dateTime(a.criado_em)||'—']];
 if(kind==='equipment'){const rows=byDescription(state.archiveEquipment);return {subject:`arquivo-${a.nome||'ciclo'}-equipamentos`,title:'Arquivo — equipamentos',sheet:'Equipamentos',columns:EQUIPMENT_COLUMNS,rows,issuer:issuer(),filters,summary:equipmentSummary(rows)};}
 const rows=[...state.archiveMovements].sort((x,y)=>new Date(y.retirada_em||y.created_at||0)-new Date(x.retirada_em||x.created_at||0));
 return {subject:`arquivo-${a.nome||'ciclo'}-movimentacoes`,title:'Arquivo — retiradas e devoluções',sheet:'Movimentações',columns:movementColumns(state.archiveEquipment),rows,issuer:issuer(),filters,summary:movementSummary(rows)};
}
const EXPORTS={
 cadastro:{doc:equipmentDoc,msg:'globalMessage',allowed:()=>true},
 relatorio:{doc:reportDoc,msg:'reportMessage',allowed:()=>true},
 auditoria:{doc:auditDoc,msg:'auditMessage',allowed:()=>canManageUsers()},
 'arquivo-equipamentos':{doc:()=>archiveDoc('equipment'),msg:'archivesMessage',allowed:()=>archiveCanManage()&&!!state.selectedArchive},
 'arquivo-movimentacoes':{doc:()=>archiveDoc('movements'),msg:'archivesMessage',allowed:()=>archiveCanManage()&&!!state.selectedArchive}};
async function runExport(name,format){
 const def=EXPORTS[name];if(!def)return;
 if(!def.allowed()){denyAction();return;}
 const doc=def.doc();
 if(!doc.rows.length){message(def.msg,'Nenhum registro para exportar.');return;}
 try{const file=await InventoryExport.save(format,doc,csvDownload);message(def.msg,`Arquivo gerado: ${file}`,true);}
 catch(err){message(def.msg,'Não foi possível gerar o arquivo: '+(err?.message||err));}
}
function reportDateValue(value){if(!value)return '';const d=new Date(value);if(Number.isNaN(d.getTime()))return '';return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;}
function reportRows(){const type=$('reportType').value,start=$('reportStart').value,end=$('reportEnd').value,status=$('reportStatus').value,found=searchMatcher($('reportSearch').value);if(type==='equipment'){return state.equipment.filter(x=>{const date=reportDateValue(x.created_at);return(!start||!date||date>=start)&&(!end||!date||date<=end)&&(!status||x.situacao===status)&&found(equipmentSearchValues(x));}).sort((a,b)=>String(a.descricao||'').localeCompare(String(b.descricao||''),'pt-BR'));}return state.movements.filter(m=>{const date=reportDateValue(m.retirada_em||m.created_at);const situation=m.tipo||'';const stateFilter=status==='Em aberto'?!m.devolucao_em:status==='Devolvidos'?!!m.devolucao_em:!status||situation===status;return(!start||!date||date>=start)&&(!end||!date||date<=end)&&stateFilter&&found(movementSearchValues(m));}).sort((a,b)=>new Date(b.retirada_em||b.created_at||0)-new Date(a.retirada_em||a.created_at||0));}
function updateReportStatusOptions(){const type=$('reportType').value,select=$('reportStatus'),current=select.value;const options=type==='equipment'?[['','Todas as situações'],['Disponível','Disponível'],['Em uso','Em uso'],['Manutenção','Manutenção'],['Baixado','Baixado']]:[['','Todos os tipos/situações'],['Retirada','Retiradas'],['Devolução','Devoluções'],['Em aberto','Somente retiradas em aberto'],['Devolvidos','Somente equipamentos devolvidos']];select.innerHTML=options.map(([v,l])=>`<option value="${esc(v)}">${esc(l)}</option>`).join('');if(options.some(([v])=>v===current))select.value=current;}
function renderReport(){if(!$('reportType'))return;updateReportStatusOptions();const doc=reportDoc(),cells=InventoryExport.cells(doc);$('reportHead').innerHTML='<tr>'+doc.columns.map(c=>`<th${c.type==='money'?' class="num"':''}>${esc(c.label)}</th>`).join('')+'</tr>';$('reportBody').innerHTML=cells.length?cells.slice(0,rowLimit.report).map(r=>'<tr>'+r.map((v,i)=>`<td${doc.columns[i].type==='money'?' class="num"':''}>${esc(v)}</td>`).join('')+'</tr>').join('')+moreRow('report',cells.length,doc.columns.length):`<tr><td colspan="${doc.columns.length}" class="empty">${emptyText(($('reportType').value==='equipment'?'Nenhum equipamento':'Nenhuma movimentação')+' corresponde aos filtros.')}</td></tr>`;$('reportSummary').textContent=[`${doc.rows.length} registro(s) encontrado(s)`,doc.summary].filter(Boolean).join(' • ');}
async function callUserAdmin(action, payload={}){
  const {data,error}=await db.functions.invoke('manage-users',{body:{action,...payload}});
  if(error){let detail=error.message||'Falha ao chamar a função de usuários.';try{const ctx=error.context;if(ctx&&typeof ctx.json==='function'){const body=await ctx.json();detail=body.error||body.message||detail;}}catch(_){}throw new Error(detail);}
  if(data?.error)throw new Error(data.error);
  return data;
}
async function generateRegistrationInvite(){
  if(!canManageUsers()){denyAction();return;}
  const button=$('createInvitationBtn');button.disabled=true;
  $('invitationResult').classList.add('hidden');
  message('inviteMessage','Gerando convite…',true);
  try{
    const result=await callUserAdmin('invite');
    const url=new URL(window.location.pathname,window.location.origin);
    url.searchParams.set('cadastro',result.token);
    $('invitationLink').value=url.toString();
    $('invitationResult').classList.remove('hidden');
    state.lastInviteId=result.id||null;
    message('inviteMessage','Link criado. Válido por 48 horas e utilizável uma única vez.',true);
    await loadInvites();
  }catch(err){message('inviteMessage','Não foi possível gerar o convite: '+friendlyError(err));}
  finally{button.disabled=false;}
}
async function copyRegistrationInvite(){
  const link=$('invitationLink').value;
  if(!link)return;
  try{
    if(!navigator.clipboard?.writeText)throw new Error('Clipboard não disponível');
    await navigator.clipboard.writeText(link);
    message('inviteMessage','Link copiado. Envie-o somente ao usuário autorizado.',true);
  }catch(_){
    $('invitationLink').select();
    message('inviteMessage','Selecione o texto e copie o link manualmente.');
  }
}
async function registerFromInvite(e){
  e.preventDefault();
  if(!db){message('registerMessage','Configuração do sistema indisponível.');return;}
  const token=new URLSearchParams(window.location.search).get('cadastro');
  if(!token||!(/^[a-zA-Z0-9_-]{43}$/.test(token))){message('registerMessage','Convite inválido.');return;}
  const button=$('registerForm').querySelector('button[type="submit"]');
  button.disabled=true;message('registerMessage','Criando cadastro…',true);
  try{
    const {data,error}=await db.functions.invoke('register-user',{
      body:{token,name:$('registerName').value.trim(),cpf:$('registerCpf').value,
        phone:$('registerPhone').value.trim(),email:$('registerEmail').value.trim().toLowerCase(),
        password:$('registerPassword').value}
    });
    if(error){
      let detail=error.message||'Falha na solicitação.';
      try{if(error.context?.json){const body=await error.context.json();detail=body.error||detail;}}catch(_){}
      throw new Error(detail);
    }
    if(data?.error)throw new Error(data.error);
    $('registerForm').reset();
    const url=new URL(window.location.href);url.searchParams.delete('cadastro');
    window.history.replaceState({},'',url.pathname+url.search+url.hash);
    showLogin();message('loginMessage','Cadastro realizado! Entre com seu e-mail e senha.',true);
  }catch(err){message('registerMessage','Não foi possível cadastrar: '+friendlyError(err));}
  finally{button.disabled=false;}
}
/* Convites pendentes (1.5.1): listar e cancelar. O token nunca volta do servidor. */
function renderInvites(){
  const emailOf=id=>!id?'Conta excluída':state.users.find(u=>u.id===id)?.email||'—';
  $('invitesBody').innerHTML=state.invites.length?state.invites.map(c=>`<tr><td data-label="Gerado em"><div>${esc(fmt(c.criado_em))}${c.id===state.lastInviteId?'<br><small>Link exibido acima</small>':''}</div></td><td data-label="Gerado por">${esc(emailOf(c.criado_por))}</td><td data-label="Vence em">${esc(fmt(c.expira_em))}</td><td class="cell-actions"><button class="secondary" type="button" data-invite-cancel="${esc(c.id)}">Cancelar</button></td></tr>`).join(''):'<tr><td colspan="4" class="empty">Nenhum convite pendente.</td></tr>';
}
async function loadInvites(){
  if(!canManageUsers())return;
  const userId=state.user?.id;
  try{const data=await callUserAdmin('list_invites');if(state.user?.id!==userId)return;state.invites=data.invites||[];renderInvites();}
  catch(err){$('invitesBody').innerHTML='<tr><td colspan="4" class="empty">Não foi possível carregar os convites.</td></tr>';message('inviteMessage','Convites pendentes: '+friendlyError(err));}
}
let inviteCancelBusy=false;
async function cancelInvite(id){
  if(!canManageUsers()){denyAction();return;}
  if(inviteCancelBusy)return;
  if(!confirm('Cancelar este convite? O link deixará de funcionar imediatamente.'))return;
  inviteCancelBusy=true;message('inviteMessage','Cancelando convite…',true);
  try{
    await callUserAdmin('revoke_invite',{inviteId:id});
    if(id===state.lastInviteId){state.lastInviteId=null;$('invitationLink').value='';$('invitationResult').classList.add('hidden');}
    message('inviteMessage','Convite cancelado. O link não funciona mais.',true);
  }catch(err){message('inviteMessage','Não foi possível cancelar: '+friendlyError(err));}
  finally{inviteCancelBusy=false;await loadInvites();}
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-invite-cancel]');if(b)cancelInvite(b.dataset.inviteCancel);});
function renderUsers(){
  const body=$('usersBody');
  body.innerHTML=state.users.length?state.users.map(u=>{
    const blocked=!!u.banned_until&&new Date(u.banned_until)>new Date();
    const roleSelect=`<select data-role-user="${esc(u.id)}" aria-label="Perfil de ${esc(u.email||'usuário')}" ${u.id===state.user?.id?'disabled title="Você não pode retirar seu próprio perfil"':''}>
      ${['administrador','operador','consulta'].map(p=>`<option value="${p}" ${u.perfil===p?'selected':''}>${roleLabel(p)}</option>`).join('')}
    </select>`;
    return `<tr><td class="cell-title"><strong>${esc(u.email||'—')}</strong>${u.id===state.user?.id?'<br><small>Usuário atual</small>':''}</td><td data-label="Nome"><div>${esc(u.dados_retirante?.nome||u.user_metadata?.full_name||u.user_metadata?.name||'—')}<br><small>${u.dados_retirante?'Cadastro para termo completo':'Dados para termo pendentes'}</small></div></td><td data-label="Acesso"><div>${roleSelect}<br><span class="pill ${blocked?'retired':'available'}">${blocked?'Bloqueado':'Ativo'}</span></div></td><td data-label="Criado em">${esc(fmt(u.created_at))}</td><td data-label="Último acesso">${esc(fmt(u.last_sign_in_at))}</td><td class="cell-actions"><div class="table-actions"><button class="secondary" data-user-action="details" data-user-id="${esc(u.id)}">Dados do retirante</button><button class="secondary" data-user-action="password" data-user-id="${esc(u.id)}" data-user-email="${esc(u.email||'')}">Alterar senha</button>${u.id!==state.user?.id?`<button class="secondary" data-user-action="access" data-blocked="${blocked?'true':'false'}" data-user-id="${esc(u.id)}" data-user-email="${esc(u.email||'')}">${blocked?'Desbloquear':'Bloquear acesso'}</button><button class="secondary danger-btn" data-user-action="delete" data-user-id="${esc(u.id)}" data-user-email="${esc(u.email||'')}">Excluir usuário</button>`:''}</div></td></tr>`;
  }).join(''):'<tr><td colspan="6" class="empty">Nenhum usuário encontrado.</td></tr>';
}
async function loadUsers(okText){
  if(!canManageUsers())return;
  const userId=state.user?.id;
  message('usersMessage','Carregando usuários…',true);
  try{const data=await callUserAdmin('list');if(state.user?.id!==userId)return;state.users=data.users||[];renderUsers();message('usersMessage',typeof okText==='string'?okText:`${state.users.length} usuário(s) carregado(s).`,true);await loadInvites();}
  catch(err){message('usersMessage',`${friendlyError(err)} Se continuar, confira se a função manage-users foi publicada e se o perfil Administrador foi configurado no banco.`);}
}
async function createUser(e){
  e.preventDefault();if(!canManageUsers()){denyAction();return;}const email=$('newUserEmail').value.trim().toLowerCase(),password=$('newUserPassword').value,name=$('newUserName').value.trim(),perfil=$('newUserRole').value;
  if(password.length<8){message('usersMessage','A senha deve ter pelo menos 8 caracteres.');return;}
  const button=$('createUserForm').querySelector('[type="submit"]');if(button.disabled)return;button.disabled=true;
  message('usersMessage','Criando usuário…',true);
  try{await callUserAdmin('create',{email,password,name,perfil,cpf:$('newUserCpf').value,phone:$('newUserPhone').value});$('createUserForm').reset();await loadUsers(`Usuário ${email} criado com sucesso.`);}
  catch(err){message('usersMessage',`Não foi possível criar o usuário: ${friendlyError(err)}`);}
  finally{button.disabled=false;}
}
async function userAction(action,id,email,blockedFlag){if(!canManageUsers()){denyAction();return;}
  if(action==='details'){openBorrowerDetails(id);return;}
  if(action==='access'){
    const blocked=blockedFlag==='true';
    if(!confirm(`${blocked?'Desbloquear':'Bloquear'} o acesso de ${email}?`))return;
    message('usersMessage',`${blocked?'Desbloqueando':'Bloqueando'} ${email}…`,true);
    try{await callUserAdmin('access',{userId:id,blocked:!blocked});await loadUsers(`Acesso de ${email} ${blocked?'desbloqueado':'bloqueado'} com sucesso.`);}
    catch(err){message('usersMessage',`Não foi possível alterar o acesso: ${friendlyError(err)}`);}return;
  }
  if(action==='delete'){
    if(id===state.user?.id){message('usersMessage','Você não pode excluir sua própria conta.');return;}
    if(!confirm(`Excluir definitivamente a conta de ${email}? Esta ação não pode ser desfeita.`))return;
    const confirmacao=prompt(`Para confirmar a exclusão de ${email}, digite EXCLUIR:`);
    if(confirmacao===null)return;
    if(confirmacao.trim().toUpperCase()!=='EXCLUIR'){
      message('usersMessage','Exclusão cancelada: confirmação incorreta.');return;
    }
    message('usersMessage',`Excluindo usuário ${email}…`,true);
    try{
      await callUserAdmin('delete',{userId:id});
      await loadUsers(`Usuário ${email} excluído com sucesso.`);
    }catch(err){
      message('usersMessage',`Não foi possível excluir o usuário: ${friendlyError(err)}`);
    }
    return;
  }
  if(action==='password'){
    const password=prompt(`Digite a nova senha para ${email} (mínimo de 8 caracteres):`);
    if(password===null)return;
    if(password.length<8){message('usersMessage','A senha deve ter pelo menos 8 caracteres.');return;}
    message('usersMessage','Atualizando senha…',true);
    try{await callUserAdmin('password',{userId:id,password});message('usersMessage',`Senha de ${email} alterada com sucesso.`,true);}
    catch(err){message('usersMessage',`Não foi possível alterar a senha: ${friendlyError(err)}`);}
  }
}
function openBorrowerDetails(id){
  if(!canManageUsers()){denyAction();return;}
  const u=state.users.find(x=>x.id===id);if(!u)return;
  $('borrowerUserId').value=id;$('borrowerName').value=u.dados_retirante?.nome||u.user_metadata?.full_name||'';
  $('borrowerCpf').value=u.dados_retirante?.cpf||'';$('borrowerPhone').value=u.dados_retirante?.telefone||'';
  message('borrowerMessage','');$('borrowerDialog').showModal();
}
async function saveBorrowerDetails(e){
  e.preventDefault();if(!canManageUsers()){denyAction();return;}
  const button=$('borrowerForm').querySelector('[type="submit"]');if(button.disabled)return;button.disabled=true;
  try{
    await callUserAdmin('details',{userId:$('borrowerUserId').value,name:$('borrowerName').value,cpf:$('borrowerCpf').value,phone:$('borrowerPhone').value});
    $('borrowerDialog').close();await loadUsers('Dados do retirante atualizados.');
  }catch(err){message('borrowerMessage',friendlyError(err));}
  finally{button.disabled=false;}
}
async function changeUserRole(select){
  if(!canManageUsers()){denyAction();return;}
  const userId=select.dataset.roleUser;
  const user=state.users.find(u=>u.id===userId);
  if(!user)return;
  if(!confirm(`Alterar o perfil de ${user.email} para ${roleLabel(select.value)}?`)){
    select.value=user.perfil||'consulta';return;
  }
  select.disabled=true;
  try{
    await callUserAdmin('role',{userId,perfil:select.value});
    await loadUsers('Perfil atualizado com sucesso.');
  }catch(err){
    select.value=user.perfil||'consulta'; select.disabled=false;
    message('usersMessage',`Erro ao alterar perfil: ${friendlyError(err)}`);
  }
}

const archiveCanManage=()=>canManageUsers() && !!state.user;
async function fetchAllArchived(table,id,columns='*'){
  const all=[];
  for(let offset=0;offset<100000;offset+=500){
    const {data,error}=await db.from(table).select(columns).eq('ciclo_arquivado_id',id).order('created_at',{ascending:true}).order('id',{ascending:true}).range(offset,offset+499);
    if(error)throw error;
    all.push(...(data||[]));
    if(!data||data.length<500)return all;
  }
  throw new Error('Arquivo muito grande para carregar por completo. Contate o administrador.');
}
async function loadArchives(){
  if(!archiveCanManage())return;
  message('archivesMessage','Carregando arquivos…',true);
  const userId=state.user?.id;
  const {data,error}=await db.from('ciclos_arquivados').select('*').order('criado_em',{ascending:false});
  if(state.user?.id!==userId)return;
  if(error){message('archivesMessage','Erro ao carregar: '+friendlyError(error));return;}
  state.archives=data||[];
  const body=$('archivesBody');
  body.innerHTML=state.archives.length?state.archives.map(a=>`<tr>
    <td class="cell-title"><strong>${esc(a.nome)}</strong>${a.restaurado_em?'<br><small>Já restaurado</small>':''}</td>
    <td data-label="Arquivado em">${esc(fmt(a.criado_em))}</td><td data-label="Equipamentos">${a.quantidade_equipamentos}</td><td data-label="Movimentações">${a.quantidade_movimentacoes}</td>
    <td class="cell-actions"><div class="table-actions"><button class="secondary" data-archive-action="view" data-archive-id="${esc(a.id)}">Consultar</button>
    ${!a.restaurado_em?`<button class="secondary" data-archive-action="restore" data-archive-id="${esc(a.id)}">Restaurar</button>`:''}
    <button class="secondary danger-btn" data-archive-action="delete" data-archive-id="${esc(a.id)}">Excluir período</button>
    </div></td></tr>`).join(''):'<tr><td colspan="5" class="empty">Nenhum arquivo anterior.</td></tr>';
  message('archivesMessage',`${state.archives.length} arquivo(s) encontrado(s).`,true);
}
async function archiveInventory(){
  if(!archiveCanManage()){denyAction();return;}
  if(!confirm('Arquivar os equipamentos e TODAS as retiradas/devoluções do ciclo atual? As listas ficarão vazias, e o histórico será preservado para recuperação.'))return;
  const verify=prompt('Para confirmar o início de um novo ciclo, digite ARQUIVAR:');
  if(verify!== 'ARQUIVAR'){message('archivesMessage','Arquivamento cancelado.');return;}
  const btn=$('archiveNowBtn');btn.disabled=true;
  message('archivesMessage','Arquivando dados…',true);
  try{
    const {error}=await db.rpc('arquivar_inventario',{p_nome:$('archiveName').value.trim()||null});
    if(error)throw error;
    $('archiveName').value='';
    state.selectedArchive=null;$('archiveDetails').classList.add('hidden');
    await loadAll();await loadArchives();
    message('archivesMessage','Ciclo arquivado com sucesso. As listas atuais estão vazias.',true);
  }catch(err){message('archivesMessage','Não foi possível arquivar: '+friendlyError(err));}
  finally{btn.disabled=false;}
}
async function viewArchivedCycle(id){
  if(!archiveCanManage()){denyAction();return;}
  const a=state.archives.find(x=>x.id===id);if(!a)return;
  const userId=state.user?.id;
  message('archivesMessage','Carregando histórico…',true);
  try{
    const [equipment,movements]=await Promise.all([
      fetchAllArchived('equipamentos',id),
      fetchAllArchived('movimentacoes',id)
    ]);
    if(state.user?.id!==userId)return;
    state.selectedArchive=id;state.archiveEquipment=equipment;state.archiveMovements=movements;
    $('archiveDetailsTitle').textContent='Histórico — '+a.nome;
    $('archiveEquipmentBody').innerHTML=equipment.length?equipment.map(e=>`<tr><td>${esc(e.tag||'—')}</td><td>${esc(e.patrimonio||'—')}</td><td>${esc(e.descricao)}</td><td>${esc(e.situacao)}</td></tr>`).join(''):'<tr><td colspan="4">Nenhum equipamento</td></tr>';
    const byId=new Map(equipment.map(e=>[e.id,e]));
    $('archiveMovementsBody').innerHTML=movements.length?movements.map(m=>`<tr><td>${esc(fmt(m.created_at))}</td><td>${esc(byId.get(m.equipamento_id)?.descricao||'—')}</td><td>${esc(m.tipo)}</td><td>${esc(m.responsavel)}</td><td>${esc(fmt(m.devolucao_em))}${m.tipo==='Retirada'&&m.devolucao_em&&m.termo_versao?` <button class="secondary" data-term-id="${esc(m.id)}">Termo PDF</button>`:''}</td></tr>`).join(''):'<tr><td colspan="5">Nenhuma movimentação</td></tr>';
    $('archiveDetails').classList.remove('hidden');
    message('archivesMessage','Arquivo carregado para consulta e exportação.',true);
  }catch(err){message('archivesMessage','Não foi possível carregar arquivo: '+friendlyError(err));}
}
let archiveDeletionBusy=false;
async function deleteArchivedCycle(id){
  if(!archiveCanManage()){denyAction();return;}
  if(archiveDeletionBusy)return;
  const a=state.archives.find(x=>x.id===id);if(!a)return;
  const details=a.restaurado_em
    ? 'Este período já foi restaurado. Somente a referência do arquivo será removida; os registros restaurados serão preservados.'
    : `Serão apagados os equipamentos e as retiradas/devoluções arquivados neste período (${a.quantidade_equipamentos} equipamento(s), ${a.quantidade_movimentacoes} movimentação(ões)).`;
  if(!confirm(`Excluir definitivamente o período “${a.nome}”, arquivado em ${fmt(a.criado_em)}?\n\n${details}\n\nOs dados do ciclo atual serão preservados. Esta ação não pode ser desfeita.`))return;
  const verify=prompt(`Para excluir o período “${a.nome}”, digite EXCLUIR:`);
  if(verify!=='EXCLUIR'){message('archivesMessage','Exclusão cancelada.');return;}
  archiveDeletionBusy=true;
  message('archivesMessage','Excluindo período…',true);
  try{
    const {error}=await db.rpc('excluir_ciclo_arquivado',{p_ciclo_id:id});
    if(error)throw error;
    if(state.selectedArchive===id){
      state.selectedArchive=null;state.archiveEquipment=[];state.archiveMovements=[];
      $('archiveDetails').classList.add('hidden');
      $('archiveEquipmentBody').innerHTML='';$('archiveMovementsBody').innerHTML='';
    }
    await loadArchives();
    message('archivesMessage',`Período “${a.nome}” excluído. Os dados atuais foram preservados.`,true);
  }catch(err){message('archivesMessage','Não foi possível excluir: '+friendlyError(err));}
  finally{archiveDeletionBusy=false;}
}
async function restoreArchivedCycle(id){
  if(!archiveCanManage()){denyAction();return;}
  const a=state.archives.find(x=>x.id===id);if(!a||a.restaurado_em)return;
  if(state.equipment.length||state.movements.length){message('archivesMessage','Para restaurar, primeiro arquive o ciclo atual. As listas ativas precisam estar vazias.');return;}
  if(!confirm(`Restaurar "${a.nome}"? Isso fará seus equipamentos e movimentações voltarem às listas ativas.`))return;
  const verify=prompt('Digite RESTAURAR para confirmar:');
  if(verify!=='RESTAURAR'){message('archivesMessage','Restauração cancelada.');return;}
  message('archivesMessage','Restaurando arquivo…',true);
  try{const {error}=await db.rpc('restaurar_inventario',{p_ciclo_id:id});if(error)throw error;}
  catch(err){message('archivesMessage','Não foi possível restaurar: '+friendlyError(err));return;}
  state.selectedArchive=null;$('archiveDetails').classList.add('hidden');
  await loadAll();await loadArchives();
  message('archivesMessage','Arquivo restaurado com sucesso.',true);
}

/* Trilha de auditoria (1.5.0): somente leitura, visivel apenas ao administrador. */
const auditActionLabel={criou:'Criou',alterou:'Alterou',excluiu:'Excluiu',arquivou:'Arquivou ciclo',restaurou:'Restaurou ciclo',importou:'Importou planilha',
  gerou_convite:'Gerou convite',cancelou_convite:'Cancelou convite',cadastrou_por_convite:'Cadastro por convite',alterou_perfil:'Alterou perfil',alterou_dados_retirante:'Alterou dados do retirante',
  bloqueou:'Bloqueou acesso',desbloqueou:'Desbloqueou acesso',alterou_senha:'Alterou senha'};
const auditEntityLabel={usuario:'Usuário',convite:'Convite',equipamento:'Equipamento',movimentacao:'Movimentação',ciclo:'Ciclo',planilha:'Planilha'};
const auditFieldLabel={tag:'TAG',patrimonio:'Patrimônio',descricao:'Descrição',categoria:'Categoria',marca:'Marca',modelo:'Modelo',numero_serie:'Nº de série',
  pertencimento:'Setor',responsavel:'Responsável',localizacao:'Localização',estado:'Estado',situacao:'Situação',valor:'Valor',observacoes:'Observações',
  codigo_origem:'Código de origem',data_aquisicao:'Data de aquisição',devolucao_em:'Devolução em',retirada_em:'Retirada em',destino:'Destino',
  nome:'Nome',cpf:'CPF',telefone:'Telefone'};
const auditValue=v=>v===null||v===undefined||v===''?'vazio':String(v);
function auditDetail(a){
  const d=a.detalhes||{};
  if(d.alteracoes)return Object.entries(d.alteracoes).map(([k,v])=>`${auditFieldLabel[k]||k}: ${auditValue(v?.antes)} → ${auditValue(v?.depois)}`).join('; ');
  if(a.acao==='alterou_perfil')return `${roleLabel(d.antes)} → ${roleLabel(d.depois)}`;
  if(Array.isArray(d.campos))return d.campos.length?'Campos: '+d.campos.map(k=>auditFieldLabel[k]||k).join(', '):'Sem alterações';
  if(d.perfil)return 'Perfil: '+roleLabel(d.perfil);
  if(a.acao==='cancelou_convite'&&d.gerado_em)return 'Gerado em '+fmt(d.gerado_em);
  if(a.entidade==='ciclo')return `${d.equipamentos??0} equipamento(s), ${d.movimentacoes??0} movimentação(ões)${d.ja_restaurado?' — período já restaurado':''}`;
  return '';
}
function auditRows(){
  const q=$('searchAudit').value.toLowerCase(),ent=$('auditEntityFilter').value;
  return state.audit.filter(a=>(!ent||a.entidade===ent)&&(!q||[a.autor_email,auditActionLabel[a.acao]||a.acao,a.descricao,auditEntityLabel[a.entidade]].some(v=>String(v||'').toLowerCase().includes(q))));
}
function renderAudit(){
  const rows=auditRows();
  $('auditBody').innerHTML=rows.length?rows.map(a=>`<tr><td data-label="Data/hora">${esc(fmt(a.ocorrido_em))}</td><td data-label="Quem">${esc(a.autor_email||'Conta excluída')}</td><td data-label="Ação"><div>${esc(auditActionLabel[a.acao]||a.acao)}<br><small>${esc(auditEntityLabel[a.entidade]||a.entidade)}</small></div></td><td data-label="Item">${esc(a.descricao||'—')}</td><td data-label="Detalhes" class="audit-detail">${esc(auditDetail(a)||'—')}</td></tr>`).join(''):'<tr><td colspan="5" class="empty">Nenhum registro encontrado.</td></tr>';
}
async function loadAudit(){
  if(!canManageUsers())return;
  message('auditMessage','Carregando registros…',true);
  const userId=state.user?.id;
  const {data,error}=await db.from('auditoria').select('*').order('ocorrido_em',{ascending:false}).order('id',{ascending:false}).limit(1000);
  if(state.user?.id!==userId)return;
  if(error){message('auditMessage','Não foi possível carregar a auditoria: '+friendlyError(error)+'. Confira se a atualização 1.5.0 foi aplicada no banco.');return;}
  state.audit=data||[];renderAudit();
  message('auditMessage',`${state.audit.length} registro(s) mais recente(s)${state.audit.length===1000?' (a tela, os filtros e a exportação alcançam só estes 1.000)':''}.`,true);
}
$('refreshAuditBtn').addEventListener('click',loadAudit);
['searchAudit','auditEntityFilter'].forEach(id=>$(id).addEventListener('input',renderAudit));

document.addEventListener('change',e=>{
  const select=e.target.closest('select[data-role-user]');
  if(select)changeUserRole(select);
});

/* Leitura QR: identifica o equipamento sem registrar movimentacao automaticamente. */
let qrReader=null, qrReading=false, qrBusy=false;
function equipmentFromQr(raw){
  let value=String(raw||'').trim();
  if(!value||value.length>4096)return null;
  let data;
  try{data=JSON.parse(value);}catch{data=value;}
  if(typeof data==='object'&&data!==null&&!Array.isArray(data)){
    // Os QR Codes existentes usam JSON com id, tag, patrimonio e descricao.
    if(typeof data.id==='string')return state.equipment.find(x=>x.id===data.id)||null;
    return null;
  }
  // Etiquetas simples podem conter somente ID, TAG ou patrimonio.
  return state.equipment.find(x=>x.id===data||x.tag===data||x.patrimonio===data)||null;
}
async function stopQrReader(){
  qrReading=false;
  const reader=qrReader;qrReader=null;
  if(reader){
    try{if(reader.isScanning)await reader.stop();}catch(e){console.warn('Camera QR:',e);}
    try{reader.clear();}catch(e){console.warn('Leitor QR:',e);}
  }
  const view=$('qrScanner');
  if(view)view.innerHTML='';
}
async function openQrScanner(){
  if(!canMove()){denyAction();return;}
  if(typeof Html5Qrcode==='undefined'){message('globalMessage','Nao foi possivel carregar o leitor QR. Verifique a conexao e atualize a pagina.');return;}
  if(!window.isSecureContext||!navigator.mediaDevices?.getUserMedia){message('globalMessage','A camera exige HTTPS e um navegador com suporte.');return;}
  if(qrReader)return;
  const dialog=$('qrScanDialog');
  message('qrScanMessage','Abrindo câmera…',true);
  dialog.showModal();
  try{
    const reader=new Html5Qrcode('qrScanner',{verbose:false});
    qrReader=reader;qrReading=true;qrBusy=false;
    await reader.start({facingMode:'environment'},{fps:10,qrbox:(w,h)=>{const n=Math.max(160,Math.min(w,h,260));return {width:n,height:n};}},async decoded=>{
      if(!qrReading||qrBusy)return;
      qrBusy=true;
      const item=equipmentFromQr(decoded);
      if(!item){
        message('qrScanMessage','QR Code não corresponde a um equipamento ativo deste inventário.');qrBusy=false;return;
      }
      message('qrScanMessage','Código identificado. Conferindo disponibilidade…',true);
      try{
        await stopQrReader();
        if(dialog.open)dialog.close();
        // Reconsulta antes de abrir o formulário para evitar usar situação desatualizada.
        await loadAll();
        const current=state.equipment.find(x=>x.id===item.id);
        if(!current){message('globalMessage','Equipamento não encontrado no inventário ativo.');return;}
        if(current.situacao==='Disponível'){
          openMovement();
          $('movementEquipment').value=current.id;
          message('movementMessage','QR Code identificado: '+current.descricao+'. Preencha os dados e confirme a retirada.',true);
        }else if(current.situacao==='Em uso'){
          const pendentes=state.movements.filter(m=>m.equipamento_id===current.id&&m.tipo==='Retirada'&&!m.devolucao_em);
          if(pendentes.length!==1){message('globalMessage','Não foi possível identificar uma retirada única em aberto para este equipamento. Consulte o histórico manualmente.');return;}
          openReturn(pendentes[0]);
          message('returnMessage','QR Code identificado. Confira os dados e confirme a devolução.',true);
        }else{
          message('globalMessage','Equipamento '+current.descricao+' está '+current.situacao+' e não pode ser movimentado.');
        }
      }catch(e){console.error(e);message('globalMessage','Erro ao processar QR Code. Atualize a lista e tente novamente.');}
    },()=>{});
  }catch(e){
    console.error('Leitor QR:',e);
    await stopQrReader();
    if(dialog.open)message('qrScanMessage','Não foi possível iniciar a câmera. Autorize a permissão no navegador ou use o preenchimento manual.');
  }
}
$('scanMovementBtn').addEventListener('click',openQrScanner);
/* Interface 1.7.0: atalhos do topo, painel, filtros por situação e menu "Mais" do celular. */
function setNavMore(open){$('mainNav').classList.toggle('more-open',open);$('navMoreBtn').setAttribute('aria-expanded',String(open));}
['topScanBtn','navQrBtn'].forEach(id=>$(id).addEventListener('click',openQrScanner));
$('navMoreBtn').addEventListener('click',()=>setNavMore(!$('mainNav').classList.contains('more-open')));
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('mainNav').classList.contains('more-open')){setNavMore(false);$('navMoreBtn').focus();}});
document.addEventListener('click',e=>{if($('mainNav').classList.contains('more-open')&&!e.target.closest('#mainNav'))setNavMore(false);});
$('statusChips').addEventListener('click',e=>{const b=e.target.closest('[data-status]');if(!b)return;state.equipmentStatus=b.dataset.status;rowLimit.equipment=PAGE_ROWS;renderEquipment();});
function showMovements(filter){$('movementFilter').value=filter;goto('movements');renderMovements();}
$('overdueBtn').addEventListener('click',()=>showMovements('overdue'));
$('qaMovementBtn').addEventListener('click',openMovement);
$('qaReturnBtn').addEventListener('click',()=>showMovements('open'));
$('qaEquipmentBtn').addEventListener('click',()=>openEquipment());
$('qaLabelsBtn').addEventListener('click',()=>$('printAllQrBtn').click());
$('globalSearch').addEventListener('keydown',e=>{if(e.key!=='Enter')return;e.preventDefault();$('searchEquipment').value=$('globalSearch').value;state.equipmentStatus='';goto('equipment');renderEquipment();});
$('qrScanDialog').addEventListener('close',()=>{stopQrReader();});

function openQr(item){$('qrcode').innerHTML='';$('qrLabel').textContent=`${item.tag||item.patrimonio||''} — ${item.descricao}`;new QRCode($('qrcode'),{text:JSON.stringify({id:item.id,tag:item.tag,patrimonio:item.patrimonio,descricao:item.descricao}),width:220,height:220,correctLevel:QRCode.CorrectLevel.M});$('qrDialog').showModal();}
document.addEventListener('click',e=>{const nav=e.target.closest('[data-page]');if(nav)goto(nav.dataset.page);const go=e.target.closest('[data-goto]');if(go)goto(go.dataset.goto);const close=e.target.closest('[data-close]');if(close)$(close.dataset.close).close();const action=e.target.closest('[data-action]');if(action){const item=state.equipment.find(x=>x.id===action.dataset.id);if(action.dataset.action==='edit')openEquipment(item);if(action.dataset.action==='delete')deleteEquipment(action.dataset.id);if(action.dataset.action==='qr')openQr(item);if(action.dataset.action==='return'){const m=state.movements.find(x=>x.id===action.dataset.id);if(m)openReturn(m);}}const archiveAction=e.target.closest('[data-archive-action]');if(archiveAction){const id=archiveAction.dataset.archiveId;if(archiveAction.dataset.archiveAction==='view')viewArchivedCycle(id);if(archiveAction.dataset.archiveAction==='restore')restoreArchivedCycle(id);if(archiveAction.dataset.archiveAction==='delete')deleteArchivedCycle(id);}const userActionBtn=e.target.closest('[data-user-action]');if(userActionBtn)userAction(userActionBtn.dataset.userAction,userActionBtn.dataset.userId,userActionBtn.dataset.userEmail||'este usuário',userActionBtn.dataset.blocked);});
$('archiveNowBtn').addEventListener('click',archiveInventory);$('refreshArchivesBtn').addEventListener('click',loadArchives);
$('createUserForm').addEventListener('submit',createUser);$('createInvitationBtn').addEventListener('click',generateRegistrationInvite);$('copyInvitationBtn').addEventListener('click',copyRegistrationInvite);$('registerForm').addEventListener('submit',registerFromInvite);$('searchTermsBtn').addEventListener('click',searchIssuedTerms);$('refreshUsersBtn').addEventListener('click',()=>loadUsers());$('loginForm').addEventListener('submit',login);$('logoutBtn').addEventListener('click',logout);$('refreshBtn').addEventListener('click',loadAll);$('newEquipmentBtn').addEventListener('click',()=>openEquipment());$('equipmentForm').addEventListener('submit',saveEquipment);$('newMovementBtn').addEventListener('click',openMovement);$('movementForm').addEventListener('submit',saveMovement);$('returnForm').addEventListener('submit',saveReturn);InventoryExport.bindMenus(runExport);$('applyReportBtn').addEventListener('click',()=>{rowLimit.report=PAGE_ROWS;renderReport();});['reportType','reportStatus','reportStart','reportEnd'].forEach(id=>$(id).addEventListener('change',renderReport));$('reportSearch').addEventListener('input',()=>{rowLimit.report=PAGE_ROWS;renderReport();});$('printQrBtn').addEventListener('click',()=>window.print());['searchEquipment','categoryFilter'].forEach(id=>$(id).addEventListener('input',()=>{rowLimit.equipment=PAGE_ROWS;renderEquipment();}));['searchMovement','movementFilter'].forEach(id=>$(id).addEventListener('input',()=>{rowLimit.movements=PAGE_ROWS;renderMovements();}));
if(!configured){message('loginMessage','Antes de entrar, configure a URL e a chave pública do Supabase no arquivo app.js.');}else{db.auth.getSession().then(({data})=>{if(!data.session)showLogin();else if(!state.user)showApp(data.session);});db.auth.onAuthStateChange((_event,session)=>{if(session&&!state.user)showApp(session);else if(!session){state.user=null;state.perfil=null;showLogin();}});}

$('borrowerForm').addEventListener('submit',saveBorrowerDetails);
$('termsUseForm').addEventListener('submit',acceptTermsUse);
$('termsUseLogout').addEventListener('click',logout);
fillPrivacyNotices();
document.addEventListener('click',e=>{const btn=e.target.closest('[data-term-id]');if(btn&&canViewTerms())openEquipmentTerm(btn.dataset.termId);});
/* "Mostrar mais" das listas longas e "Tentar de novo" quando a carga falha (1.12.0). */
document.addEventListener('click',e=>{
  const more=e.target.closest('[data-more]');
  if(more){
    const list=more.dataset.more,body=more.closest('tbody'),first=rowLimit[list];
    rowLimit[list]+=PAGE_ROWS;({equipment:renderEquipment,movements:renderMovements,report:renderReport})[list]();
    // Mantém o teclado no ponto em que a pessoa estava: primeira linha nova.
    const row=body.rows[first];if(row){row.tabIndex=-1;row.focus({preventScroll:true});}
    return;
  }
  if(e.target.closest('[data-retry]')){state.dataStatus='loading';renderLists();if(state.perfil)loadAll();else if(state.user)showApp({user:state.user});}
});
document.addEventListener('visibilitychange',refreshOnReturn);
