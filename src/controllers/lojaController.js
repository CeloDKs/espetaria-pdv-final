/**
 * Configurações da loja (registro único id=1).
 */
const db = require('../db');

exports.get = (req, res) => {
  res.json(db.prepare('SELECT * FROM loja WHERE id = 1').get());
};

exports.update = (req, res) => {
  const b = req.body || {};
  db.prepare(`UPDATE loja SET nome=?, telefone=?, endereco=?, pix=?, taxa_entrega=?, abertura=?, fechamento=? WHERE id=1`)
    .run(
      String(b.nome || 'Minha Espetaria').trim(),
      b.telefone || '',
      b.endereco || '',
      b.pix || '',
      Math.max(0, parseInt(b.taxa_entrega, 10) || 0),
      b.abertura || '',
      b.fechamento || ''
    );
  res.json(db.prepare('SELECT * FROM loja WHERE id = 1').get());
};
