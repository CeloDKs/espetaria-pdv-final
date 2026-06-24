/**
 * Categorias de produtos.
 */
const db = require('../db');

exports.list = (req, res) => {
  res.json(db.prepare('SELECT * FROM categorias ORDER BY id').all());
};

exports.create = (req, res) => {
  const nome = String(req.body.nome || '').trim();
  if (!nome) return res.status(400).json({ erro: 'Informe o nome' });
  const r = db.prepare('INSERT INTO categorias (nome, ativo) VALUES (?,1)').run(nome);
  res.json(db.prepare('SELECT * FROM categorias WHERE id=?').get(r.lastInsertRowid));
};

exports.update = (req, res) => {
  const b = req.body || {};
  const c = db.prepare('SELECT * FROM categorias WHERE id=?').get(req.params.id);
  if (!c) return res.status(404).json({ erro: 'Categoria não encontrada' });
  db.prepare('UPDATE categorias SET nome=?, ativo=? WHERE id=?')
    .run(
      b.nome != null ? String(b.nome).trim() : c.nome,
      b.ativo != null ? (b.ativo ? 1 : 0) : c.ativo,
      c.id
    );
  res.json(db.prepare('SELECT * FROM categorias WHERE id=?').get(c.id));
};
