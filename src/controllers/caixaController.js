/**
 * Caixa diário: lançamentos (entradas/saídas) e resumo do dia.
 */
const db = require('../db');

const HOJE = "date(criado_em)=date('now','localtime')";

exports.lancamentos = (req, res) => {
  res.json(db.prepare(`SELECT *, strftime('%H:%M', criado_em) AS hora
                       FROM caixa_lancamentos WHERE ${HOJE}
                       ORDER BY id DESC`).all());
};

exports.criarLancamento = (req, res) => {
  const b = req.body || {};
  const tipo = b.tipo === 'SAIDA' ? 'SAIDA' : 'ENTRADA';
  const metodo = ['DINHEIRO', 'PIX', 'CARTAO'].includes(b.metodo) ? b.metodo : 'DINHEIRO';
  const valor = Math.round(Number(b.valor) || 0);
  const desc = String(b.descricao || '').trim();
  if (valor <= 0) return res.status(400).json({ erro: 'Valor inválido' });
  if (!desc) return res.status(400).json({ erro: 'Informe a descrição' });
  db.prepare('INSERT INTO caixa_lancamentos (tipo, metodo, valor, descricao) VALUES (?,?,?,?)')
    .run(tipo, metodo, valor, desc);
  res.json({ ok: true });
};

exports.resumo = (req, res) => {
  const g = (sql) => db.prepare(sql).get().v || 0;
  res.json({
    entradas: g(`SELECT COALESCE(SUM(valor),0) v FROM caixa_lancamentos WHERE tipo='ENTRADA' AND ${HOJE}`),
    saidas: g(`SELECT COALESCE(SUM(valor),0) v FROM caixa_lancamentos WHERE tipo='SAIDA' AND ${HOJE}`),
    dinheiro: g(`SELECT COALESCE(SUM(valor),0) v FROM caixa_lancamentos WHERE tipo='ENTRADA' AND metodo='DINHEIRO' AND ${HOJE}`),
    pix: g(`SELECT COALESCE(SUM(valor),0) v FROM caixa_lancamentos WHERE tipo='ENTRADA' AND metodo='PIX' AND ${HOJE}`),
    cartao: g(`SELECT COALESCE(SUM(valor),0) v FROM caixa_lancamentos WHERE tipo='ENTRADA' AND metodo='CARTAO' AND ${HOJE}`),
    qtd: g(`SELECT COUNT(*) v FROM caixa_lancamentos WHERE ${HOJE}`),
  });
};
