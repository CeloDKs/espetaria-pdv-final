/**
 * Adicionais (bacon, queijo, molhos…) usados no atendimento.
 */
const db = require('../db');

exports.list = (req, res) => {
  res.json(db.prepare('SELECT * FROM adicionais ORDER BY nome').all());
};

exports.create = (req, res) => {
  const nome = String(req.body.nome || '').trim();
  const preco = Math.round(Number(req.body.preco) || 0);
  if (!nome) return res.status(400).json({ erro: 'Informe o nome' });
  if (preco <= 0) return res.status(400).json({ erro: 'Preço inválido' });
  const r = db.prepare('INSERT INTO adicionais (nome, preco, ativo) VALUES (?,?,1)').run(nome, preco);
  res.json(db.prepare('SELECT * FROM adicionais WHERE id=?').get(r.lastInsertRowid));
};

exports.update = (req, res) => {
  const b = req.body || {};
  const a = db.prepare('SELECT * FROM adicionais WHERE id=?').get(req.params.id);
  if (!a) return res.status(404).json({ erro: 'Adicional não encontrado' });
  db.prepare('UPDATE adicionais SET nome=?, preco=?, ativo=? WHERE id=?')
    .run(
      b.nome != null ? String(b.nome).trim() : a.nome,
      b.preco != null ? Math.round(Number(b.preco)) : a.preco,
      b.ativo != null ? (b.ativo ? 1 : 0) : a.ativo,
      a.id
    );
  res.json(db.prepare('SELECT * FROM adicionais WHERE id=?').get(a.id));
};

exports.remove = (req, res) => {
  db.prepare('DELETE FROM adicionais WHERE id=?').run(req.params.id);
  res.json({ ok: true });
};
