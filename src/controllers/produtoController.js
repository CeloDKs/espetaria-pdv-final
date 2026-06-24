/**
 * Produtos da loja.
 */
const db = require('../db');

exports.list = (req, res) => {
  res.json(db.prepare(`
    SELECT p.*, c.nome AS categoria_nome
    FROM produtos p LEFT JOIN categorias c ON c.id = p.categoria_id
    ORDER BY p.nome`).all());
};

exports.create = (req, res) => {
  const b = req.body || {};
  const nome = String(b.nome || '').trim();
  const preco = Math.round(Number(b.preco) || 0);
  const estoque = Number(b.estoque) || 0;
  if (!nome) return res.status(400).json({ erro: 'Informe o nome' });
  if (preco <= 0) return res.status(400).json({ erro: 'Preço inválido' });
  if (estoque < 0) return res.status(400).json({ erro: 'Estoque inválido' });
  const r = db.prepare('INSERT INTO produtos (nome,categoria_id,preco,estoque,unidade,ativo) VALUES (?,?,?,?,?,?)')
    .run(nome, b.categoria_id || null, preco, estoque, b.unidade || 'UN', b.ativo === false ? 0 : 1);
  res.json(db.prepare('SELECT * FROM produtos WHERE id=?').get(r.lastInsertRowid));
};

exports.update = (req, res) => {
  const b = req.body || {};
  const p = db.prepare('SELECT * FROM produtos WHERE id=?').get(req.params.id);
  if (!p) return res.status(404).json({ erro: 'Produto não encontrado' });
  db.prepare('UPDATE produtos SET nome=?, categoria_id=?, preco=?, estoque=?, unidade=?, ativo=? WHERE id=?')
    .run(
      b.nome != null ? String(b.nome).trim() : p.nome,
      b.categoria_id !== undefined ? (b.categoria_id || null) : p.categoria_id,
      b.preco != null ? Math.round(Number(b.preco)) : p.preco,
      b.estoque != null ? Number(b.estoque) : p.estoque,
      b.unidade != null ? b.unidade : p.unidade,
      b.ativo != null ? (b.ativo ? 1 : 0) : p.ativo,
      p.id
    );
  res.json(db.prepare('SELECT * FROM produtos WHERE id=?').get(p.id));
};

exports.remove = (req, res) => {
  db.prepare('DELETE FROM produtos WHERE id=?').run(req.params.id);
  res.json({ ok: true });
};
