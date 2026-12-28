/* Inventário instalável (1.6.0): registra o service worker e mostra o aviso "Instalar" no Painel geral.
   Atualização do aplicativo (1.15.0): avisa quando há versão nova publicada e atualiza pelo botão. */
(function(){
  'use strict';
  const $=id=>document.getElementById(id);
  const ler=k=>{try{return localStorage.getItem(k);}catch(_){return null;}};
  const gravar=(k,v)=>{try{localStorage.setItem(k,v);}catch(_){/* navegador sem armazenamento */}};
  const instalado=()=>(window.matchMedia&&window.matchMedia('(display-mode: standalone)').matches)||window.navigator.standalone===true;
  const iPhone=/iphone|ipad|ipod/i.test(navigator.userAgent)&&!/crios|fxios|edgios/i.test(navigator.userAgent);
  let pedido=null;
  if('serviceWorker' in navigator&&(location.protocol==='https:'||location.hostname==='localhost')){
    navigator.serviceWorker.register('sw.js').catch(e=>console.warn('Service worker não registrado:',e&&e.message));
  }
  function mostrar(texto,comBotao){
    if(!$('installCard')||instalado()||ler('inventarioInstalarDispensado'))return;
    if(texto)$('installText').textContent=texto;
    $('installBtn').classList.toggle('hidden',!comBotao);
    $('installCard').classList.remove('hidden');
  }
  const esconder=()=>{if($('installCard'))$('installCard').classList.add('hidden');};
  window.addEventListener('beforeinstallprompt',ev=>{ev.preventDefault();pedido=ev;mostrar(null,true);});
  window.addEventListener('appinstalled',()=>{pedido=null;esconder();});
  function iniciar(){
    if(!$('installCard'))return;
    if(iPhone)mostrar('No iPhone: toque em Compartilhar (□↑) e depois em "Adicionar à Tela de Início".',false);
    $('installBtn').addEventListener('click',async()=>{
      if(!pedido)return;
      pedido.prompt();
      const escolha=await pedido.userChoice;
      pedido=null;
      if(escolha&&escolha.outcome==='accepted')esconder();
    });
    $('installClose').addEventListener('click',()=>{gravar('inventarioInstalarDispensado','1');esconder();});
  }
  /* A versão instalada e a publicada são lidas do mesmo lugar: o "?v=" deste arquivo no index.html. */
  const VERSAO=/instalar\.js\?v=(\d+(?:\.\d+)*)/;
  const atual=(VERSAO.exec((document.currentScript||{}).src||'')||[])[1]||'';
  const ESPERA_MS=5*60000,REPETIR_MS=15*60000;
  let ultima=0,consultando=false;
  const maisNova=(a,b)=>{const x=a.split('.').map(Number),y=b.split('.').map(Number);for(let i=0;i<Math.max(x.length,y.length);i++){const d=(x[i]||0)-(y[i]||0);if(d)return d>0;}return false;};
  const avisar=(texto,bom)=>{message('globalMessage',texto,bom);showToast(texto,bom);};
  async function versaoPublicada(){
    const r=await fetch('./index.html',{cache:'no-store'});
    if(!r.ok)throw new Error('HTTP '+r.status);
    const v=(VERSAO.exec(await r.text())||[])[1];
    if(!v)throw new Error('versão não encontrada');
    return v;
  }
  /* Devolve a versão nova, '' se já está em dia ou null se não deu para consultar. */
  async function verificar(){
    if(!atual||consultando)return null;
    consultando=true;
    try{
      const v=await versaoPublicada();ultima=Date.now();
      const nova=maisNova(v,atual)?v:'';
      if(nova)$('updateTitle').textContent='Nova versão disponível: '+nova;
      $('updateBanner').classList.toggle('hidden',!nova);
      $('updateAppBtn').classList.toggle('has-update',!!nova);
      return nova;
    }catch(e){console.warn('Versão nova não consultada:',e&&e.message);return null;}
    finally{consultando=false;}
  }
  async function atualizar(){
    $('updateNowBtn').disabled=$('updateAppBtn').disabled=true;$('updateNowBtn').textContent='Atualizando…';
    try{
      // Traz a página nova para o lugar da cópia guardada pelo navegador antes de recarregar.
      const r=await fetch(location.pathname,{cache:'reload'});if(!r.ok)throw new Error('HTTP '+r.status);
      if('serviceWorker' in navigator){const reg=await navigator.serviceWorker.getRegistration();if(reg)await reg.update().catch(()=>{});}
      location.reload();
    }catch(_){
      $('updateNowBtn').disabled=$('updateAppBtn').disabled=false;$('updateNowBtn').textContent='Atualizar agora';
      avisar('Não foi possível atualizar. Confira a internet e tente de novo.',false);
    }
  }
  async function pedirAtualizacao(){
    const botao=$('updateAppBtn');botao.disabled=true;$('updateAppText').textContent='Verificando…';
    const nova=await verificar();
    $('updateAppText').textContent='Atualizar aplicativo';botao.disabled=false;setNavMore(false);
    if(nova)return atualizar();
    if(nova==='')avisar(`Você já está com a versão mais nova (${atual}).`,true);
    else avisar('Não foi possível verificar agora. Confira a internet e tente de novo.',false);
  }
  function iniciarAtualizacao(){
    if(!$('updateAppBtn'))return;
    $('updateAppBtn').addEventListener('click',pedirAtualizacao);
    $('updateNowBtn').addEventListener('click',atualizar);
    $('refreshBtn').addEventListener('click',()=>{verificar();});
    document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&Date.now()-ultima>ESPERA_MS)verificar();});
    setInterval(()=>{if(document.visibilityState==='visible')verificar();},REPETIR_MS);
    verificar();
  }
  const aoAbrir=()=>{iniciar();iniciarAtualizacao();};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',aoAbrir);else aoAbrir();
})();
