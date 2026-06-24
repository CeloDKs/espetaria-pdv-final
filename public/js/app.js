// ============ API ============
async function api(path, opts={}){
  const res = await fetch('/api'+path, {
    method: opts.method || 'GET',
    headers: {'Content-Type':'application/json'},
    credentials: 'include',
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  let data = null;
  try { data = await res.json(); } catch {}
  if (!res.ok) { const e = new Error((data&&data.erro)||'Erro'); e.status = res.status; throw e; }
  return data;
}

// ============ ESTADO ============
const ST = {
  user:null, loja:{nome:'Espetaria'},
  categorias:[], produtos:[], adicionais:[], usuarios:[],
  abertas:[], fechadas:[], ativa:null, resumo:null, lanc:[], rel:null, dash:null,
};
let view='pdv', ativaId=null, catFiltro=null, adminTab='geral';
let pendingPid=null, addSel=[], metodoSel=null;

// ============ HELPERS ============
const $=s=>document.querySelector(s);
const brl=c=>'R$ '+((c||0)/100).toFixed(2).replace('.',',');
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[m]));
const fmtEst=n=>Number.isInteger(n)?String(n):String(n).replace('.',',');
const isAdmin=()=>ST.user && ST.user.papel==='ADMIN';
function toast(msg,t='ok'){const el=document.createElement('div');
  el.className='toast '+(t==='error'?'err':t==='ok'?'ok':'');el.textContent=msg;
  $('#toasts').appendChild(el);setTimeout(()=>el.remove(),2800);}
function reais(v){return Math.round((parseFloat(v)||0)*100);}

// ============ BOOT ============
(async function boot(){
  try {
    ST.user = await api('/auth/me');
    try { ST.loja = await api('/loja'); } catch {}
    await go('pdv');
  } catch (e) {
    showLogin();
  }
})();

// ============ LOGIN ============
function showLogin(){
  $('#app').innerHTML = `<div class="login-wrap"><div class="login-card">
    <div class="logo"><div class="name">${esc(ST.loja.nome||'Espetaria PDV')}</div><div class="sub">PDV · COMANDA · ESTOQUE</div></div>
    <div class="field"><label>Usuário</label><input class="input" id="luser" autocomplete="username" placeholder="admin"></div>
    <div class="field"><label>Senha</label><input class="input" id="lpass" type="password" autocomplete="current-password" placeholder="••••••"></div>
    <button class="btn btn-red btn-block" id="lbtn">Entrar</button>
  </div></div>`;
  $('#lbtn').onclick = fazerLogin;
  $('#lpass').addEventListener('keydown', e=>{ if(e.key==='Enter') fazerLogin(); });
  setTimeout(()=>$('#luser').focus(),50);
}
async function fazerLogin(){
  const usuario=$('#luser').value.trim(), senha=$('#lpass').value;
  if(!usuario||!senha) return toast('Preencha usuário e senha','error');
  try {
    ST.user = await api('/auth/login',{method:'POST',body:{usuario,senha}});
    try { ST.loja = await api('/loja'); } catch {}
    toast('Bem-vindo, '+ST.user.nome,'ok');
    await go('pdv');
  } catch(e){ toast(e.message,'error'); }
}
async function logout(){ try{ await api('/auth/logout',{method:'POST'}); }catch{} ST.user=null; showLogin(); }

// ============ NAV / ROUTER ============
function navbar(active){
  const links=[['pdv','Atendimento'],['comandas','Comandas'],['caixa','Caixa'],['relatorios','Relatórios']];
  if(isAdmin()) links.push(['admin','Painel Admin']);
  return `<div class="topbar">
    <div class="brand"><span class="dot"></span> ${esc(ST.loja.nome||'Espetaria')}</div>
    <nav>${links.map(([k,l])=>`<a href="#" class="${active===k?'active':''}" onclick="go('${k}');return false">${l}</a>`).join('')}</nav>
    <div class="user"><div><div>${esc(ST.user?ST.user.nome:'')}</div><div class="role">${ST.user?ST.user.papel:''}</div></div>
      <button class="btn btn-sm" onclick="logout()">Sair</button></div></div>`;
}
function shell(body){ $('#app').innerHTML = navbar(view)+`<div class="container">${body}</div>`; }
function loadingShell(){ $('#app').innerHTML = navbar(view)+`<div class="loading">Carregando…</div>`; }

async function go(v){
  view=v; window.scrollTo(0,0);
  if(v!=='admin'&&!['pdv','comandas','caixa','relatorios'].includes(v)) v='pdv';
  loadingShell();
  try {
    if(v==='pdv') await loadPDV();
    else if(v==='comandas') await loadComandas();
    else if(v==='caixa') await loadCaixa();
    else if(v==='relatorios') await loadRelatorios();
    else if(v==='admin') await loadAdmin();
  } catch(e){
    if(e.status===401){ ST.user=null; return showLogin(); }
    shell(`<div class="empty">Erro ao carregar: ${esc(e.message)}</div>`);
  }
}

// ============ PDV ============
async function loadPDV(){
  [ST.categorias, ST.produtos, ST.adicionais, ST.abertas] = await Promise.all([
    api('/categorias'), api('/produtos'), api('/adicionais'), api('/comandas?status=ABERTA')
  ]);
  if(!ativaId || !ST.abertas.find(c=>c.id===ativaId)) ativaId = ST.abertas[0] ? ST.abertas[0].id : null;
  ST.ativa = ativaId ? await api('/comandas/'+ativaId) : null;
  renderPDV();
}
function renderPDV(){
  const cat=catFiltro;
  const lista=(cat?ST.produtos.filter(p=>p.categoria_id===cat):ST.produtos).filter(p=>p.ativo);
  const catsAtivas=ST.categorias.filter(c=>c.ativo);
  const catBtns=`<button class="btn btn-sm ${cat===null?'btn-red':''}" onclick="setCat(null)">Todos</button>`+
    catsAtivas.map(c=>`<button class="btn btn-sm ${cat===c.id?'btn-red':''}" onclick="setCat(${c.id})">${esc(c.nome)}</button>`).join('');
  const grid=lista.map(p=>{const sem=p.estoque<=0,low=p.estoque<=5&&!sem;
    return `<button class="prod-btn" ${sem?'disabled':''} onclick="pedirQtd(${p.id})">
      <div class="nome">${esc(p.nome)}</div><div class="preco">${brl(p.preco)}</div>
      <div class="estoque ${low||sem?'low':''}">${sem?'SEM ESTOQUE':'Estoque: '+fmtEst(p.estoque)}</div></button>`;}).join('')
    || `<div class="empty">Nenhum produto ativo. Cadastre no Painel Admin.</div>`;
  const seletor=`<option value="">Selecione...</option>`+ST.abertas.map(c=>
    `<option value="${c.id}" ${c.id===ativaId?'selected':''}>#${c.id} — ${esc(c.cliente)} (${brl(c.total)})</option>`).join('');
  const ativa=ST.ativa;

  let painel;
  if(!ativa){ painel=`<div class="empty">Selecione ou crie uma comanda para começar.</div>`; }
  else{
    const itens=ativa.itens.length?ativa.itens.map(it=>{
      const adTxt=(it.adicionais||[]).length?'+ '+it.adicionais.map(a=>esc(a.nome)).join(', '):'';
      const unit=it.preco+(it.adicionais||[]).reduce((s,a)=>s+a.preco,0);
      return `<div class="comanda-item"><div class="info">
          <div class="nome">${esc(it.nome)}</div>
          <div class="det">${fmtEst(it.qtd)} × ${brl(unit)}</div>
          ${adTxt?`<div class="add">${adTxt}</div>`:''}</div>
        <div class="sub">${brl(it.subtotal)}</div>
        <button class="btn btn-sm" onclick="removerItem(${it.id})">✕</button></div>`;}).join('')
      :`<div class="empty" style="padding:20px">Comanda vazia. Toque num produto.</div>`;
    painel=`<div class="mb"><div class="muted" style="font-size:13px">Cliente</div>
        <div style="font-size:18px;font-weight:800">${esc(ativa.cliente)}</div></div>
      <div class="comanda-itens">${itens}</div>
      <div class="comanda-total"><span>Total</span><span class="green">${brl(ativa.total)}</span></div>
      <button class="btn btn-green btn-block" style="margin-top:10px" ${ativa.itens.length?'':'disabled'} onclick="abrirFechar()">Fechar Conta (Pagar)</button>`;
  }
  shell(`<div class="grid pdv-layout" style="grid-template-columns:1.6fr 1fr;align-items:start">
    <div><div class="flex-between mb"><div class="page-title" style="margin:0">Atendimento</div>
        <button class="btn btn-blue" onclick="novaComanda()">+ Nova Comanda</button></div>
      <div class="card mb"><div class="flex-between">
        <div><div class="muted" style="font-size:13px">Comanda ativa</div>
          <div style="font-size:18px;font-weight:800">${ativa?('#'+ativa.id+' — '+esc(ativa.cliente)):'Nenhuma selecionada'}</div></div>
        <select class="select" style="max-width:240px" onchange="selComanda(this.value)">${seletor}</select></div></div>
      <div class="row mb" style="flex-wrap:wrap">${catBtns}</div>
      <div class="prod-grid">${grid}</div></div>
    <div class="card" style="position:sticky;top:78px"><h3>Comanda</h3>${painel}</div></div>`);
}
function setCat(id){catFiltro=id;renderPDV();}
async function selComanda(id){ ativaId=id?+id:null; ST.ativa = ativaId? await api('/comandas/'+ativaId):null; renderPDV(); }

function novaComanda(){
  openModal(`<h2>Nova Comanda</h2>
    <div class="field"><label>Nome / Mesa / Cliente</label>
      <input class="input" id="mCliente" placeholder="Ex: Mesa 1, Hotel, Delivery" autocomplete="off"></div>
    <div class="row"><button class="btn" onclick="closeModal()">Cancelar</button>
      <button class="btn btn-red" id="okNova">Criar</button></div>`);
  $('#okNova').onclick=criarComanda;
  $('#mCliente').addEventListener('keydown',e=>{if(e.key==='Enter')criarComanda();});
  setTimeout(()=>$('#mCliente').focus(),50);
}
async function criarComanda(){
  const cliente=$('#mCliente').value.trim();
  if(!cliente) return toast('Informe o nome/mesa','error');
  try{ const c=await api('/comandas',{method:'POST',body:{cliente}}); ativaId=c.id; closeModal(); toast('Comanda criada','ok'); await go('pdv'); }
  catch(e){ toast(e.message,'error'); }
}
function pedirQtd(pid){
  if(!ativaId) return toast('Selecione uma comanda primeiro','error');
  pendingPid=pid; addSel=[]; const p=ST.produtos.find(x=>x.id===pid);
  const ativos=ST.adicionais.filter(a=>a.ativo);
  const chips=ativos.length?ativos.map(a=>`<div class="add-chip" id="ad${a.id}" onclick="toggleAdd(${a.id})">
      <span class="an">${esc(a.nome)}</span><span class="ap">+ ${brl(a.preco)}</span></div>`).join('')
    :`<div class="muted" style="font-size:13px">Nenhum adicional cadastrado.</div>`;
  openModal(`<h2>${esc(p.nome)}</h2>
    <div class="field"><label>Quantidade (disponível: ${fmtEst(p.estoque)})</label>
      <input class="input" id="mQtd" type="number" min="1" step="1" value="1"></div>
    <div class="field"><label>Adicionais</label><div class="add-list">${chips}</div></div>
    <div class="row"><button class="btn" onclick="closeModal()">Cancelar</button>
      <button class="btn btn-green" id="okAdd">Adicionar</button></div>`);
  $('#okAdd').onclick=addItem;
  setTimeout(()=>{const q=$('#mQtd');q.focus();q.select();},50);
}
function toggleAdd(id){const i=addSel.indexOf(id); if(i>=0)addSel.splice(i,1);else addSel.push(id); $('#ad'+id).classList.toggle('sel');}
async function addItem(){
  const qtd=Number($('#mQtd').value);
  if(!qtd||qtd<=0) return toast('Quantidade inválida','error');
  try{
    ST.ativa = await api('/comandas/'+ativaId+'/itens',{method:'POST',body:{produto_id:pendingPid,qtd,adicionais:addSel}});
    closeModal(); toast('Item adicionado','ok');
    ST.produtos = await api('/produtos'); ST.abertas = await api('/comandas?status=ABERTA'); renderPDV();
  }catch(e){ toast(e.message,'error'); }
}
async function removerItem(itemId){
  try{
    ST.ativa = await api('/comandas/'+ativaId+'/itens/'+itemId,{method:'DELETE'});
    toast('Item removido — estoque devolvido','ok');
    ST.produtos = await api('/produtos'); ST.abertas = await api('/comandas?status=ABERTA'); renderPDV();
  }catch(e){ toast(e.message,'error'); }
}
function abrirFechar(){
  metodoSel=null;
  openModal(`<h2>Fechar Conta</h2>
    <div class="flex-between mb" style="font-size:20px;font-weight:800"><span>Total</span><span class="green">${brl(ST.ativa.total)}</span></div>
    <label class="muted" style="font-size:13px">Forma de pagamento</label>
    <div class="pay-options" id="payOpts">
      <button onclick="selPag('DINHEIRO',this)">Dinheiro</button>
      <button onclick="selPag('PIX',this)">PIX</button>
      <button onclick="selPag('CARTAO',this)">Cartão</button></div>
    <div class="row" style="margin-top:8px"><button class="btn" onclick="closeModal()">Cancelar</button>
      <button class="btn btn-green" id="okPag">Confirmar Pagamento</button></div>`);
  $('#okPag').onclick=confirmarPag;
}
function selPag(m,btn){metodoSel=m;document.querySelectorAll('#payOpts button').forEach(b=>b.classList.remove('sel'));btn.classList.add('sel');}
async function confirmarPag(){
  if(!metodoSel) return toast('Escolha a forma de pagamento','error');
  try{
    await api('/comandas/'+ativaId+'/fechar',{method:'POST',body:{metodo:metodoSel}});
    closeModal(); toast('Conta paga ('+metodoSel+') — lançada no caixa','ok');
    ativaId=null; await go('pdv');
  }catch(e){ toast(e.message,'error'); }
}

// ============ COMANDAS ============
async function loadComandas(){
  [ST.abertas, ST.fechadas] = await Promise.all([ api('/comandas?status=ABERTA'), api('/comandas?status=FECHADA') ]);
  renderComandas();
}
function renderComandas(){
  const totalAbertas=ST.abertas.reduce((s,c)=>s+c.total,0);
  const totalFechadas=ST.fechadas.reduce((s,c)=>s+c.total,0);
  const ab=ST.abertas.length?ST.abertas.map(c=>`<tr>
      <td>#${c.id}</td><td>${esc(c.cliente)}</td><td>${c.itens.length} itens</td>
      <td class="text-right">${brl(c.total)}</td>
      <td class="text-center"><span class="badge badge-aberta">ABERTA</span></td>
      <td class="text-right"><button class="btn btn-sm btn-blue" onclick="ativaId=${c.id};go('pdv')">Abrir</button></td>
    </tr>`).join('')
    :`<tr><td colspan="6" class="empty">Nenhuma comanda aberta.</td></tr>`;
  const hist=ST.fechadas.length?ST.fechadas.map(c=>`<tr>
      <td>#${c.id}</td><td>${esc(c.cliente)}</td><td>${c.hora||''}</td><td>${c.metodo_pagamento||''}</td>
      <td class="text-right">${brl(c.total)}</td>
      <td class="text-center"><span class="badge badge-fechada">PAGA</span></td></tr>`).join('')
    :`<tr><td colspan="6" class="empty">Nenhuma comanda fechada hoje.</td></tr>`;
  shell(`<div class="page-title">Comandas</div>
    <div class="grid grid-3 mb">
      <div class="stat"><div class="label">Abertas</div><div class="value yellow">${ST.abertas.length}</div></div>
      <div class="stat"><div class="label">Em aberto (a receber)</div><div class="value">${brl(totalAbertas)}</div></div>
      <div class="stat"><div class="label">Total vendido hoje</div><div class="value green">${brl(totalFechadas)}</div></div>
    </div>
    <div class="card mb"><h3>Abertas (${ST.abertas.length})</h3>
      <table><thead><tr><th>#</th><th>Cliente</th><th>Itens</th><th class="text-right">Total</th>
        <th class="text-center">Status</th><th></th></tr></thead><tbody>${ab}</tbody></table></div>
    <div class="card"><h3>Comandas fechadas — hoje (${ST.fechadas.length})</h3>
      <table><thead><tr><th>#</th><th>Cliente</th><th>Hora</th><th>Pgto</th>
        <th class="text-right">Total</th><th class="text-center">Status</th></tr></thead>
        <tbody>${hist}</tbody>
        <tfoot><tr><td colspan="4">TOTAL VENDIDO (${ST.fechadas.length} comandas)</td>
          <td class="text-right" style="color:var(--green)">${brl(totalFechadas)}</td><td></td></tr></tfoot>
      </table></div>`);
}

// ============ CAIXA ============
async function loadCaixa(){
  [ST.resumo, ST.lanc] = await Promise.all([ api('/caixa/resumo'), api('/caixa/lancamentos') ]);
  renderCaixa();
}
function renderCaixa(){
  const r=ST.resumo, res=r.entradas-r.saidas;
  const linhas=ST.lanc.length?ST.lanc.map(l=>`<tr><td>${l.hora||''}</td>
      <td><span class="badge ${l.tipo==='ENTRADA'?'badge-fechada':'badge-low'}">${l.tipo}</span></td>
      <td>${l.metodo}</td><td>${esc(l.descricao)}</td>
      <td class="text-right" style="color:${l.tipo==='ENTRADA'?'var(--green)':'var(--red)'}">${l.tipo==='ENTRADA'?'+':'−'}${brl(l.valor)}</td></tr>`).join('')
    :`<tr><td colspan="5" class="empty">Sem movimentações hoje.</td></tr>`;
  shell(`<div class="flex-between mb"><div class="page-title" style="margin:0">Caixa — Hoje</div>
      <button class="btn btn-red" onclick="novoLanc()">+ Lançamento</button></div>
    <div class="grid grid-4 mb">
      <div class="stat"><div class="label">Entradas</div><div class="value green">${brl(r.entradas)}</div></div>
      <div class="stat"><div class="label">Saídas</div><div class="value red">${brl(r.saidas)}</div></div>
      <div class="stat"><div class="label">Resultado do dia</div><div class="value ${res>=0?'green':'red'}">${brl(res)}</div></div>
      <div class="stat"><div class="label">Lançamentos</div><div class="value">${r.qtd}</div></div></div>
    <div class="grid grid-3 mb">
      <div class="stat"><div class="label">Dinheiro</div><div class="value">${brl(r.dinheiro)}</div></div>
      <div class="stat"><div class="label">PIX</div><div class="value">${brl(r.pix)}</div></div>
      <div class="stat"><div class="label">Cartão</div><div class="value">${brl(r.cartao)}</div></div></div>
    <div class="card"><h3>Movimentações</h3>
      <table><thead><tr><th>Hora</th><th>Tipo</th><th>Forma</th><th>Descrição</th>
        <th class="text-right">Valor</th></tr></thead><tbody>${linhas}</tbody></table></div>`);
}
function novoLanc(){
  openModal(`<h2>Novo Lançamento</h2>
    <div class="row"><div class="field"><label>Tipo</label>
        <select class="select" id="lTipo"><option value="ENTRADA">Entrada</option><option value="SAIDA">Saída</option></select></div>
      <div class="field"><label>Forma</label>
        <select class="select" id="lMet"><option>DINHEIRO</option><option>PIX</option><option>CARTAO</option></select></div></div>
    <div class="field"><label>Descrição</label><input class="input" id="lDesc" placeholder="Ex: Compra de carvão"></div>
    <div class="field"><label>Valor (R$)</label><input class="input" id="lVal" type="number" step="0.01" placeholder="0,00"></div>
    <div class="row"><button class="btn" onclick="closeModal()">Cancelar</button>
      <button class="btn btn-green" id="okLanc">Lançar</button></div>`);
  $('#okLanc').onclick=addLanc;
}
async function addLanc(){
  const tipo=$('#lTipo').value,metodo=$('#lMet').value,descricao=$('#lDesc').value.trim(),valor=reais($('#lVal').value);
  if(!descricao) return toast('Informe a descrição','error');
  if(valor<=0) return toast('Valor inválido','error');
  try{ await api('/caixa/lancamentos',{method:'POST',body:{tipo,metodo,valor,descricao}}); closeModal(); toast('Lançamento registrado','ok'); await go('caixa'); }
  catch(e){ toast(e.message,'error'); }
}

// ============ RELATÓRIOS ============
async function loadRelatorios(){
  [ST.rel, ST.fechadas] = await Promise.all([ api('/relatorios'), api('/comandas?status=FECHADA') ]);
  renderRelatorios();
}
function renderRelatorios(){
  const porCat=ST.rel.por_categoria.map(c=>`<tr><td>${esc(c.categoria)}</td>
      <td class="text-center">${c.produtos}</td><td class="text-center">${fmtEst(c.qtd)}</td>
      <td class="text-right">${brl(c.valor)}</td></tr>`).join('');
  const totalVendas=ST.fechadas.reduce((s,c)=>s+c.total,0);
  const vendas=ST.fechadas.length?ST.fechadas.map(c=>`<tr><td>#${c.id}</td><td>${esc(c.cliente)}</td>
      <td>${c.hora||''}</td><td>${c.metodo_pagamento||''}</td><td class="text-right">${brl(c.total)}</td></tr>`).join('')
    :`<tr><td colspan="5" class="empty">Sem vendas hoje.</td></tr>`;
  shell(`<div class="page-title">Relatórios</div>
    <div class="grid grid-2 mb">
      <div class="stat"><div class="label">Valor total em estoque</div><div class="value">${brl(ST.rel.valor_estoque)}</div></div>
      <div class="stat"><div class="label">Vendas de hoje</div><div class="value green">${brl(totalVendas)}</div></div></div>
    <div class="card mb"><h3>Estoque por categoria</h3>
      <table><thead><tr><th>Categoria</th><th class="text-center">Produtos</th>
        <th class="text-center">Qtd total</th><th class="text-right">Valor</th></tr></thead><tbody>${porCat}</tbody></table></div>
    <div class="card"><h3>Vendas do dia</h3>
      <table><thead><tr><th>#</th><th>Cliente</th><th>Hora</th><th>Pgto</th><th class="text-right">Total</th></tr></thead>
        <tbody>${vendas}</tbody>
        <tfoot><tr><td colspan="4">TOTAL</td><td class="text-right" style="color:var(--green)">${brl(totalVendas)}</td></tr></tfoot>
      </table></div>`);
}

// ============ PAINEL ADMIN ============
async function loadAdmin(){
  if(!isAdmin()){ return go('pdv'); }
  if(adminTab==='geral') ST.dash = await api('/dashboard');
  else if(adminTab==='produtos'){ [ST.produtos, ST.categorias] = await Promise.all([api('/produtos'),api('/categorias')]); }
  else if(adminTab==='adicionais') ST.adicionais = await api('/adicionais');
  else if(adminTab==='categorias'){ [ST.categorias, ST.produtos] = await Promise.all([api('/categorias'),api('/produtos')]); }
  else if(adminTab==='usuarios') ST.usuarios = await api('/usuarios');
  else if(adminTab==='config') ST.loja = await api('/loja');
  renderAdmin();
}
function renderAdmin(){
  const tabs=[['geral','Visão geral'],['produtos','Produtos'],['adicionais','Adicionais'],
    ['categorias','Categorias'],['usuarios','Usuários'],['config','Configurações']];
  const bar=`<div class="subtabs">${tabs.map(([k,l])=>`<button class="${adminTab===k?'active':''}" onclick="setAdminTab('${k}')">${l}</button>`).join('')}</div>`;
  let inner='';
  if(adminTab==='geral') inner=adminGeral();
  else if(adminTab==='produtos') inner=adminProdutos();
  else if(adminTab==='adicionais') inner=adminAdicionais();
  else if(adminTab==='categorias') inner=adminCategorias();
  else if(adminTab==='usuarios') inner=adminUsuarios();
  else if(adminTab==='config') inner=adminConfig();
  shell(`<div class="page-title">Painel Administrativo</div>${bar}${inner}`);
}
async function setAdminTab(t){ adminTab=t; loadingShell(); try{ await loadAdmin(); }catch(e){ if(e.status===401){ST.user=null;return showLogin();} toast(e.message,'error'); } }

function adminGeral(){
  const d=ST.dash;
  const lowRows=d.estoque_baixo.length?d.estoque_baixo.map(p=>`<tr><td>${esc(p.nome)}</td>
      <td class="text-center">${p.estoque<=0?'<span class="badge badge-low">ZERADO</span>':'<span class="badge badge-low">'+fmtEst(p.estoque)+' un</span>'}</td></tr>`).join('')
    :`<tr><td colspan="2" class="empty">Estoque saudável 👍</td></tr>`;
  return `<div class="grid grid-4 mb">
      <div class="stat"><div class="label">Vendido hoje</div><div class="value green">${brl(d.vendido_hoje)}</div></div>
      <div class="stat"><div class="label">Comandas abertas</div><div class="value yellow">${d.comandas_abertas}</div></div>
      <div class="stat"><div class="label">Resultado caixa</div><div class="value ${d.resultado_caixa>=0?'green':'red'}">${brl(d.resultado_caixa)}</div></div>
      <div class="stat"><div class="label">Usuários ativos</div><div class="value">${d.usuarios_ativos}</div></div></div>
    <div class="grid grid-4 mb">
      <div class="stat"><div class="label">Comandas fechadas hoje</div><div class="value">${d.comandas_fechadas_hoje}</div></div>
      <div class="stat"><div class="label">Produtos</div><div class="value">${d.produtos}</div></div>
      <div class="stat"><div class="label">Adicionais</div><div class="value">${d.adicionais}</div></div>
      <div class="stat"><div class="label">Categorias</div><div class="value">${d.categorias}</div></div></div>
    <div class="card"><h3>Estoque baixo / zerado</h3>
      <table><thead><tr><th>Produto</th><th class="text-center">Estoque</th></tr></thead><tbody>${lowRows}</tbody></table></div>`;
}

// --- PRODUTOS ---
function catNomePorId(id){const c=ST.categorias.find(c=>c.id===id);return c?c.nome:'—';}
function adminProdutos(){
  const rows=ST.produtos.map(p=>`<tr>
      <td>${esc(p.nome)} ${p.ativo?'':'<span class="badge badge-off">inativo</span>'}</td>
      <td>${esc(p.categoria_nome||catNomePorId(p.categoria_id))}</td><td>${brl(p.preco)}</td>
      <td class="text-center">${p.estoque<=5?'<span class="badge badge-low">'+fmtEst(p.estoque)+'</span>':fmtEst(p.estoque)}</td>
      <td>${p.unidade}</td>
      <td class="text-right"><button class="btn btn-sm" onclick="editProd(${p.id})">Editar</button>
        <button class="btn btn-sm btn-red" onclick="delProd(${p.id})">Excluir</button></td></tr>`).join('')
    || `<tr><td colspan="6" class="empty">Nenhum produto. Clique em "Novo Produto".</td></tr>`;
  return `<div class="flex-between mb"><h3 style="margin:0;color:var(--text);font-size:18px">Produtos da loja</h3>
      <button class="btn btn-red" onclick="editProd(null)">+ Novo Produto</button></div>
    <div class="card"><table><thead><tr><th>Nome</th><th>Categoria</th><th>Preço</th>
      <th class="text-center">Estoque</th><th>Un.</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>`;
}
function editProd(id){
  const p = id? ST.produtos.find(x=>x.id===id) : null;
  const opts=ST.categorias.filter(c=>c.ativo||(p&&p.categoria_id===c.id)).map(c=>`<option value="${c.id}" ${p&&p.categoria_id===c.id?'selected':''}>${esc(c.nome)}</option>`).join('');
  const uns=['UN','LITRO','KG'].map(u=>`<option ${p&&p.unidade===u?'selected':''}>${u}</option>`).join('');
  openModal(`<h2>${p?'Editar':'Novo'} Produto</h2>
    <div class="field"><label>Nome</label><input class="input" id="pNome" value="${p?esc(p.nome):''}"></div>
    <div class="row"><div class="field"><label>Categoria</label><select class="select" id="pCat">${opts}</select></div>
      <div class="field"><label>Unidade</label><select class="select" id="pUn">${uns}</select></div></div>
    <div class="row"><div class="field"><label>Preço (R$)</label>
        <input class="input" id="pPreco" type="number" step="0.01" value="${p?(p.preco/100).toFixed(2):''}"></div>
      <div class="field"><label>Estoque</label><input class="input" id="pEst" type="number" step="0.001" value="${p?p.estoque:''}"></div></div>
    <div class="field"><label>Status</label><select class="select" id="pAtivo">
      <option value="1" ${!p||p.ativo?'selected':''}>Ativo</option>
      <option value="0" ${p&&!p.ativo?'selected':''}>Inativo</option></select></div>
    <div class="row"><button class="btn" onclick="closeModal()">Cancelar</button>
      <button class="btn btn-green" id="okProd">Salvar</button></div>`);
  $('#okProd').onclick=()=>salvarProd(id);
}
async function salvarProd(id){
  const body={nome:$('#pNome').value.trim(),categoria_id:+$('#pCat').value||null,unidade:$('#pUn').value,
    preco:reais($('#pPreco').value),estoque:Number($('#pEst').value),ativo:$('#pAtivo').value==='1'};
  if(!body.nome) return toast('Informe o nome','error');
  if(body.preco<=0) return toast('Preço inválido','error');
  if(isNaN(body.estoque)||body.estoque<0) return toast('Estoque inválido','error');
  try{ await api(id?'/produtos/'+id:'/produtos',{method:id?'PUT':'POST',body}); closeModal(); toast(id?'Produto atualizado':'Produto cadastrado','ok'); await loadAdmin(); }
  catch(e){ toast(e.message,'error'); }
}
function delProd(id){const p=ST.produtos.find(x=>x.id===id);
  openModal(`<h2>Excluir produto</h2><p class="mb">Remover <b>${esc(p.nome)}</b>? Esta ação não pode ser desfeita.</p>
    <div class="row"><button class="btn" onclick="closeModal()">Cancelar</button>
      <button class="btn btn-red" id="okDel">Excluir</button></div>`);
  $('#okDel').onclick=async()=>{ try{ await api('/produtos/'+id,{method:'DELETE'}); closeModal(); toast('Produto excluído','ok'); await loadAdmin(); }catch(e){toast(e.message,'error');} };
}

// --- ADICIONAIS ---
function adminAdicionais(){
  const rows=ST.adicionais.map(a=>`<tr>
      <td>${esc(a.nome)}</td><td>${brl(a.preco)}</td>
      <td class="text-center">${a.ativo?'<span class="badge badge-fechada">ativo</span>':'<span class="badge badge-off">inativo</span>'}</td>
      <td class="text-right"><button class="btn btn-sm" onclick="editAdd(${a.id})">Editar</button>
        <button class="btn btn-sm" onclick="toggleAdd2(${a.id},${a.ativo?0:1})">${a.ativo?'Desativar':'Ativar'}</button>
        <button class="btn btn-sm btn-red" onclick="delAdd(${a.id})">Excluir</button></td></tr>`).join('')
    ||`<tr><td colspan="4" class="empty">Nenhum adicional cadastrado.</td></tr>`;
  return `<div class="flex-between mb">
      <div><h3 style="margin:0;color:var(--text);font-size:18px">Adicionais</h3>
        <div class="muted" style="font-size:13px;margin-top:4px">Disponíveis para todos os produtos no atendimento (ex: bacon, queijo, molhos)</div></div>
      <button class="btn btn-red" onclick="editAdd(null)">+ Novo Adicional</button></div>
    <div class="card"><table><thead><tr><th>Nome</th><th>Preço</th>
      <th class="text-center">Status</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>`;
}
function editAdd(id){
  const a=id?ST.adicionais.find(x=>x.id===id):null;
  openModal(`<h2>${a?'Editar':'Novo'} Adicional</h2>
    <div class="field"><label>Nome</label><input class="input" id="aNome" value="${a?esc(a.nome):''}" placeholder="Ex: Bacon extra"></div>
    <div class="field"><label>Preço (R$)</label><input class="input" id="aPreco" type="number" step="0.01" value="${a?(a.preco/100).toFixed(2):''}"></div>
    <div class="row"><button class="btn" onclick="closeModal()">Cancelar</button>
      <button class="btn btn-green" id="okAdd2">Salvar</button></div>`);
  $('#okAdd2').onclick=()=>salvarAdd(id);
}
async function salvarAdd(id){
  const body={nome:$('#aNome').value.trim(),preco:reais($('#aPreco').value)};
  if(!body.nome) return toast('Informe o nome','error');
  if(body.preco<=0) return toast('Preço inválido','error');
  try{ await api(id?'/adicionais/'+id:'/adicionais',{method:id?'PUT':'POST',body}); closeModal(); toast(id?'Adicional atualizado':'Adicional cadastrado','ok'); await loadAdmin(); }
  catch(e){ toast(e.message,'error'); }
}
async function toggleAdd2(id,ativo){ try{ await api('/adicionais/'+id,{method:'PUT',body:{ativo:!!ativo}}); toast(ativo?'Adicional ativado':'Adicional desativado','ok'); await loadAdmin(); }catch(e){toast(e.message,'error');} }
function delAdd(id){const a=ST.adicionais.find(x=>x.id===id);
  openModal(`<h2>Excluir adicional</h2><p class="mb">Remover <b>${esc(a.nome)}</b>?</p>
    <div class="row"><button class="btn" onclick="closeModal()">Cancelar</button>
      <button class="btn btn-red" id="okDelAdd">Excluir</button></div>`);
  $('#okDelAdd').onclick=async()=>{ try{ await api('/adicionais/'+id,{method:'DELETE'}); closeModal(); toast('Adicional excluído','ok'); await loadAdmin(); }catch(e){toast(e.message,'error');} };
}

// --- CATEGORIAS ---
function adminCategorias(){
  const rows=ST.categorias.map(c=>{const qtd=ST.produtos.filter(p=>p.categoria_id===c.id).length;
    return `<tr><td>${esc(c.nome)}</td><td class="text-center">${qtd}</td>
      <td class="text-center">${c.ativo?'<span class="badge badge-fechada">ativa</span>':'<span class="badge badge-off">inativa</span>'}</td>
      <td class="text-right"><button class="btn btn-sm" onclick="editCat(${c.id})">Editar</button>
        <button class="btn btn-sm" onclick="toggleCat(${c.id},${c.ativo?0:1})">${c.ativo?'Desativar':'Ativar'}</button></td></tr>`;}).join('');
  return `<div class="flex-between mb"><h3 style="margin:0;color:var(--text);font-size:18px">Categorias</h3>
      <button class="btn btn-red" onclick="editCat(null)">+ Nova Categoria</button></div>
    <div class="card"><table><thead><tr><th>Nome</th><th class="text-center">Produtos</th>
      <th class="text-center">Status</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>`;
}
function editCat(id){
  const c=id?ST.categorias.find(x=>x.id===id):null;
  openModal(`<h2>${c?'Editar':'Nova'} Categoria</h2>
    <div class="field"><label>Nome</label><input class="input" id="cNome" value="${c?esc(c.nome):''}" placeholder="Ex: Sobremesas"></div>
    <div class="row"><button class="btn" onclick="closeModal()">Cancelar</button>
      <button class="btn btn-green" id="okCat">Salvar</button></div>`);
  $('#okCat').onclick=()=>salvarCat(id);
}
async function salvarCat(id){
  const nome=$('#cNome').value.trim(); if(!nome) return toast('Informe o nome','error');
  try{ await api(id?'/categorias/'+id:'/categorias',{method:id?'PUT':'POST',body:{nome}}); closeModal(); toast(id?'Categoria atualizada':'Categoria criada','ok'); await loadAdmin(); }
  catch(e){ toast(e.message,'error'); }
}
async function toggleCat(id,ativo){ try{ await api('/categorias/'+id,{method:'PUT',body:{ativo:!!ativo}}); toast(ativo?'Categoria ativada':'Categoria desativada','ok'); await loadAdmin(); }catch(e){toast(e.message,'error');} }

// --- USUÁRIOS ---
function adminUsuarios(){
  const rows=ST.usuarios.map(u=>`<tr>
      <td>${esc(u.nome)}</td><td>${esc(u.usuario)}</td>
      <td class="text-center"><span class="badge ${u.papel==='ADMIN'?'badge-admin':'badge-func'}">${u.papel}</span></td>
      <td class="text-center">${u.ativo?'<span class="badge badge-fechada">ativo</span>':'<span class="badge badge-off">desativado</span>'}</td>
      <td class="text-right"><button class="btn btn-sm" onclick="editUser(${u.id})">Editar</button>
        <button class="btn btn-sm" onclick="toggleUser(${u.id},${u.ativo?0:1})">${u.ativo?'Desativar':'Ativar'}</button>
        <button class="btn btn-sm btn-red" onclick="delUser(${u.id})">Excluir</button></td></tr>`).join('');
  return `<div class="flex-between mb">
      <div><h3 style="margin:0;color:var(--text);font-size:18px">Usuários / Funcionários</h3>
        <div class="muted" style="font-size:13px;margin-top:4px">Crie um login para cada funcionário e defina o que ele pode acessar</div></div>
      <button class="btn btn-red" onclick="editUser(null)">+ Novo Usuário</button></div>
    <div class="card mb"><table><thead><tr><th>Nome</th><th>Usuário (login)</th>
      <th class="text-center">Papel</th><th class="text-center">Status</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>
    <div class="card"><h3>O que cada papel pode fazer</h3>
      <table><thead><tr><th>Função</th><th class="text-center">Funcionário</th><th class="text-center">Admin</th></tr></thead><tbody>
        <tr><td>Abrir comanda e lançar itens</td><td class="text-center">✓</td><td class="text-center">✓</td></tr>
        <tr><td>Fechar conta / receber pagamento</td><td class="text-center">✓</td><td class="text-center">✓</td></tr>
        <tr><td>Lançar entrada/saída no caixa</td><td class="text-center">✓</td><td class="text-center">✓</td></tr>
        <tr><td>Cadastrar/editar produtos e preços</td><td class="text-center muted">—</td><td class="text-center">✓</td></tr>
        <tr><td>Gerenciar adicionais e categorias</td><td class="text-center muted">—</td><td class="text-center">✓</td></tr>
        <tr><td>Criar usuários e ver relatórios</td><td class="text-center muted">—</td><td class="text-center">✓</td></tr>
      </tbody></table></div>`;
}
function editUser(id){
  const u=id?ST.usuarios.find(x=>x.id===id):null;
  const papeis=['FUNCIONARIO','ADMIN'].map(p=>`<option value="${p}" ${u&&u.papel===p?'selected':''}>${p==='ADMIN'?'Administrador':'Funcionário'}</option>`).join('');
  openModal(`<h2>${u?'Editar':'Novo'} Usuário</h2>
    <div class="field"><label>Nome completo</label><input class="input" id="uNome" value="${u?esc(u.nome):''}" placeholder="Ex: Carlos Silva"></div>
    <div class="field"><label>Usuário (login)</label><input class="input" id="uLogin" value="${u?esc(u.usuario):''}" placeholder="Ex: carlos"></div>
    <div class="field"><label>Senha ${u?'(deixe em branco para manter)':''}</label><input class="input" id="uSenha" type="password" placeholder="${u?'••••••':'Defina uma senha'}"></div>
    <div class="field"><label>Papel</label><select class="select" id="uPapel">${papeis}</select></div>
    <div class="row"><button class="btn" onclick="closeModal()">Cancelar</button>
      <button class="btn btn-green" id="okUser">Salvar</button></div>`);
  $('#okUser').onclick=()=>salvarUser(id);
}
async function salvarUser(id){
  const body={nome:$('#uNome').value.trim(),usuario:$('#uLogin').value.trim(),papel:$('#uPapel').value};
  const senha=$('#uSenha').value; if(senha) body.senha=senha;
  if(!body.nome) return toast('Informe o nome','error');
  if(!body.usuario) return toast('Informe o login','error');
  if(!id&&!senha) return toast('Defina uma senha','error');
  try{ await api(id?'/usuarios/'+id:'/usuarios',{method:id?'PUT':'POST',body}); closeModal(); toast(id?'Usuário atualizado':'Usuário "'+body.usuario+'" criado','ok'); await loadAdmin(); }
  catch(e){ toast(e.message,'error'); }
}
async function toggleUser(id,ativo){ try{ await api('/usuarios/'+id,{method:'PUT',body:{ativo:!!ativo}}); toast(ativo?'Usuário ativado':'Usuário desativado','ok'); await loadAdmin(); }catch(e){toast(e.message,'error');} }
function delUser(id){const u=ST.usuarios.find(x=>x.id===id);
  openModal(`<h2>Excluir usuário</h2><p class="mb">Remover o acesso de <b>${esc(u.nome)}</b> (${esc(u.usuario)})?</p>
    <div class="row"><button class="btn" onclick="closeModal()">Cancelar</button>
      <button class="btn btn-red" id="okDelU">Excluir</button></div>`);
  $('#okDelU').onclick=async()=>{ try{ await api('/usuarios/'+id,{method:'DELETE'}); closeModal(); toast('Usuário excluído','ok'); await loadAdmin(); }catch(e){toast(e.message,'error');} };
}

// --- CONFIGURAÇÕES ---
function adminConfig(){
  const l=ST.loja;
  return `<div class="grid grid-2">
    <div class="card"><h3>Dados da loja</h3>
      <div class="field"><label>Nome da loja</label><input class="input" id="sNome" value="${esc(l.nome)}"></div>
      <div class="field"><label>Telefone / WhatsApp</label><input class="input" id="sTel" value="${esc(l.telefone)}"></div>
      <div class="field"><label>Endereço</label><input class="input" id="sEnd" value="${esc(l.endereco)}"></div>
      <div class="field"><label>Chave PIX</label><input class="input" id="sPix" value="${esc(l.pix)}"></div></div>
    <div class="card"><h3>Funcionamento e entrega</h3>
      <div class="row"><div class="field"><label>Abertura</label><input class="input" id="sAb" value="${esc(l.abertura)}"></div>
        <div class="field"><label>Fechamento</label><input class="input" id="sFe" value="${esc(l.fechamento)}"></div></div>
      <div class="field"><label>Taxa de entrega (R$)</label><input class="input" id="sTaxa" type="number" step="0.01" value="${((l.taxa_entrega||0)/100).toFixed(2)}"></div>
      <button class="btn btn-green btn-block" style="margin-top:6px" id="okLoja">Salvar configurações</button>
      <p class="muted" style="font-size:12px;margin-top:12px">O nome da loja aparece no topo do sistema e na tela de login.</p></div></div>`;
}
async function salvarLoja(){
  const body={nome:$('#sNome').value.trim(),telefone:$('#sTel').value.trim(),endereco:$('#sEnd').value.trim(),
    pix:$('#sPix').value.trim(),abertura:$('#sAb').value.trim(),fechamento:$('#sFe').value.trim(),taxa_entrega:reais($('#sTaxa').value)};
  try{ ST.loja = await api('/loja',{method:'PUT',body}); toast('Configurações salvas','ok'); renderAdmin(); }
  catch(e){ toast(e.message,'error'); }
}

// ---- MODAL ----
function openModal(html){$('#modals').innerHTML=`<div class="modal-overlay" onclick="if(event.target===this)closeModal()"><div class="modal">${html}</div></div>`;}
function closeModal(){$('#modals').innerHTML='';}

// liga o botão de salvar config após render (delegação simples)
document.addEventListener('click', e=>{ if(e.target && e.target.id==='okLoja') salvarLoja(); });
