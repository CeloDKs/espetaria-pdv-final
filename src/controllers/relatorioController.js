/**
 * Painel: visão geral (dashboard) e relatórios de estoque/vendas.
 */
const db = require('../db');

exports.dashboard = (req, res) => {
  const hojeF = "date(fechado_em)=date('now','localtime')";
  const hojeC = "date(criado_em)=date('now','localtime')";

  const vendidoHoje = db.prepare(`
    SELECT COALESCE(SUM(
      ci.preco*ci.qtd
      + ci.qtd * COALESCE((SELECT SUM(cia.preco) FROM comanda_item_adicionais cia WHERE cia.item_id=ci.id),0)
    ),0) v
    FROM comandas c JOIN comanda_itens ci ON ci.comanda_id=c.id
    WHERE c.status='FECHADA' AND ${hojeF}`).get().v || 0;

  const abertas = db.prepare("SELECT COUNT(*) c FROM comandas WHERE status='ABERTA'").get().c;
  const entradas = db.prepare(`SELECT COALESCE(SUM(valor),0) v FROM caixa_lancamentos WHERE tipo='ENTRADA' AND ${hojeC}`).get().v;
  const saidas = db.prepare(`SELECT COALESCE(SUM(valor),0) v FROM caixa_lancamentos WHERE tipo='SAIDA' AND ${hojeC}`).get().v;
  const comandasFechadas = db.prepare(`SELECT COUNT(*) c FROM comandas WHERE status='FECHADA' AND ${hojeF}`).get().c;

  res.json({
    vendido_hoje: vendidoHoje,
    comandas_abertas: abertas,
    comandas_fechadas_hoje: comandasFechadas,
    resultado_caixa: entradas - saidas,
    produtos: db.prepare('SELECT COUNT(*) c FROM produtos').get().c,
    adicionais: db.prepare('SELECT COUNT(*) c FROM adicionais WHERE ativo=1').get().c,
    categorias: db.prepare('SELECT COUNT(*) c FROM categorias WHERE ativo=1').get().c,
    usuarios_ativos: db.prepare('SELECT COUNT(*) c FROM usuarios WHERE ativo=1').get().c,
    estoque_baixo: db.prepare('SELECT id, nome, estoque FROM produtos WHERE estoque <= 5 ORDER BY estoque').all(),
  });
};

exports.relatorios = (req, res) => {
  const valorEstoque = db.prepare('SELECT COALESCE(SUM(preco*estoque),0) v FROM produtos').get().v;
  const porCategoria = db.prepare(`
    SELECT c.nome AS categoria,
           COUNT(p.id) AS produtos,
           COALESCE(SUM(p.estoque),0) AS qtd,
           COALESCE(SUM(p.preco*p.estoque),0) AS valor
    FROM categorias c LEFT JOIN produtos p ON p.categoria_id=c.id
    GROUP BY c.id ORDER BY c.id`).all();
  res.json({ valor_estoque: valorEstoque, por_categoria: porCategoria });
};
