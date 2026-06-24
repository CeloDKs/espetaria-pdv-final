/**
 * Comandas: criação, itens (com adicionais), remoção e fechamento.
 * A baixa e a devolução de estoque acontecem em TRANSAÇÃO, evitando furo de
 * estoque mesmo com vendas simultâneas.
 */
const db = require('../db');

// Monta a comanda completa (itens + adicionais + subtotais + total).
function montarComanda(c) {
  const itens = db.prepare('SELECT * FROM comanda_itens WHERE comanda_id=? ORDER BY id').all(c.id);
  let total = 0;
  for (const it of itens) {
    it.adicionais = db.prepare('SELECT id, nome, preco FROM comanda_item_adicionais WHERE item_id=?').all(it.id);
    const unit = it.preco + it.adicionais.reduce((s, a) => s + a.preco, 0);
    it.subtotal = unit * it.qtd;
    total += it.subtotal;
  }
  c.itens = itens;
  c.total = total;
  return c;
}

// ---- Transações atômicas ----
const addItemTx = db.transaction((comandaId, produtoId, qtd, adicionaisIds) => {
  const c = db.prepare('SELECT * FROM comandas WHERE id=?').get(comandaId);
  if (!c) throw { code: 404, msg: 'Comanda não encontrada' };
  if (c.status !== 'ABERTA') throw { code: 400, msg: 'Comanda já fechada' };
  const p = db.prepare('SELECT * FROM produtos WHERE id=?').get(produtoId);
  if (!p) throw { code: 404, msg: 'Produto não encontrado' };
  if (!p.ativo) throw { code: 400, msg: 'Produto inativo' };
  if (p.estoque < qtd) throw { code: 400, msg: `Estoque insuficiente de ${p.nome} (disponível: ${p.estoque})` };

  const r = db.prepare('INSERT INTO comanda_itens (comanda_id, produto_id, nome, preco, qtd) VALUES (?,?,?,?,?)')
    .run(comandaId, p.id, p.nome, p.preco, qtd);
  const itemId = r.lastInsertRowid;

  if (Array.isArray(adicionaisIds) && adicionaisIds.length) {
    const insAd = db.prepare('INSERT INTO comanda_item_adicionais (item_id, nome, preco) VALUES (?,?,?)');
    for (const aid of adicionaisIds) {
      const a = db.prepare('SELECT * FROM adicionais WHERE id=? AND ativo=1').get(aid);
      if (a) insAd.run(itemId, a.nome, a.preco);
    }
  }
  db.prepare('UPDATE produtos SET estoque = estoque - ? WHERE id=?').run(qtd, p.id);
  return comandaId;
});

const removeItemTx = db.transaction((comandaId, itemId) => {
  const c = db.prepare('SELECT * FROM comandas WHERE id=?').get(comandaId);
  if (!c) throw { code: 404, msg: 'Comanda não encontrada' };
  if (c.status !== 'ABERTA') throw { code: 400, msg: 'Comanda já fechada' };
  const it = db.prepare('SELECT * FROM comanda_itens WHERE id=? AND comanda_id=?').get(itemId, comandaId);
  if (!it) throw { code: 404, msg: 'Item não encontrado' };
  if (it.produto_id) db.prepare('UPDATE produtos SET estoque = estoque + ? WHERE id=?').run(it.qtd, it.produto_id);
  db.prepare('DELETE FROM comanda_itens WHERE id=?').run(itemId); // adicionais saem por CASCADE
});

const fecharTx = db.transaction((comandaId, metodo) => {
  const c = db.prepare('SELECT * FROM comandas WHERE id=?').get(comandaId);
  if (!c) throw { code: 404, msg: 'Comanda não encontrada' };
  if (c.status !== 'ABERTA') throw { code: 400, msg: 'Comanda já fechada' };
  const full = montarComanda(c);
  if (!full.itens.length) throw { code: 400, msg: 'Comanda vazia' };
  db.prepare("UPDATE comandas SET status='FECHADA', metodo_pagamento=?, fechado_em=datetime('now','localtime') WHERE id=?")
    .run(metodo, comandaId);
  db.prepare("INSERT INTO caixa_lancamentos (tipo, metodo, valor, descricao, comanda_id) VALUES ('ENTRADA',?,?,?,?)")
    .run(metodo, full.total, 'Comanda #' + comandaId + ' — ' + c.cliente, comandaId);
  return full.total;
});

// ---- Handlers ----
exports.list = (req, res) => {
  const status = req.query.status;
  let rows;
  if (status === 'FECHADA') {
    rows = db.prepare(`SELECT *, strftime('%H:%M', COALESCE(fechado_em, criado_em)) AS hora
                       FROM comandas WHERE status='FECHADA' AND date(fechado_em)=date('now','localtime')
                       ORDER BY id DESC`).all();
  } else if (status === 'ABERTA') {
    rows = db.prepare(`SELECT *, strftime('%H:%M', criado_em) AS hora FROM comandas WHERE status='ABERTA' ORDER BY id`).all();
  } else {
    rows = db.prepare(`SELECT *, strftime('%H:%M', criado_em) AS hora FROM comandas ORDER BY id DESC`).all();
  }
  res.json(rows.map(montarComanda));
};

exports.get = (req, res) => {
  const c = db.prepare('SELECT * FROM comandas WHERE id=?').get(req.params.id);
  if (!c) return res.status(404).json({ erro: 'Comanda não encontrada' });
  res.json(montarComanda(c));
};

exports.create = (req, res) => {
  const cliente = String(req.body.cliente || '').trim();
  if (!cliente) return res.status(400).json({ erro: 'Informe o nome/mesa' });
  const r = db.prepare("INSERT INTO comandas (cliente, status) VALUES (?, 'ABERTA')").run(cliente);
  res.json(montarComanda(db.prepare('SELECT * FROM comandas WHERE id=?').get(r.lastInsertRowid)));
};

exports.addItem = (req, res) => {
  const produtoId = parseInt(req.body.produto_id, 10);
  const qtd = Number(req.body.qtd);
  const adicionais = Array.isArray(req.body.adicionais) ? req.body.adicionais.map(Number) : [];
  if (!produtoId) return res.status(400).json({ erro: 'Produto inválido' });
  if (!qtd || qtd <= 0) return res.status(400).json({ erro: 'Quantidade inválida' });
  try {
    addItemTx(req.params.id, produtoId, qtd, adicionais);
    res.json(montarComanda(db.prepare('SELECT * FROM comandas WHERE id=?').get(req.params.id)));
  } catch (e) {
    res.status(e.code || 500).json({ erro: e.msg || 'Erro ao adicionar item' });
  }
};

exports.removeItem = (req, res) => {
  try {
    removeItemTx(req.params.id, req.params.itemId);
    res.json(montarComanda(db.prepare('SELECT * FROM comandas WHERE id=?').get(req.params.id)));
  } catch (e) {
    res.status(e.code || 500).json({ erro: e.msg || 'Erro ao remover item' });
  }
};

exports.fechar = (req, res) => {
  const metodo = ['DINHEIRO', 'PIX', 'CARTAO'].includes(req.body.metodo) ? req.body.metodo : null;
  if (!metodo) return res.status(400).json({ erro: 'Escolha a forma de pagamento' });
  try {
    const total = fecharTx(req.params.id, metodo);
    res.json({ ok: true, total });
  } catch (e) {
    res.status(e.code || 500).json({ erro: e.msg || 'Erro ao fechar comanda' });
  }
};

exports.montarComanda = montarComanda;
