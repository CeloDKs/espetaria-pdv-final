/**
 * Usuários / funcionários (um login por pessoa). Apenas ADMIN gerencia.
 * O admin principal (definido em ADMIN_USER) não pode ser excluído nem desativado.
 */
const bcrypt = require('bcryptjs');
const db = require('../db');
const { ADMIN_USER } = require('../config/env');

exports.list = (req, res) => {
  res.json(db.prepare('SELECT id, nome, usuario, papel, ativo FROM usuarios ORDER BY id').all());
};

exports.create = (req, res) => {
  const b = req.body || {};
  const nome = String(b.nome || '').trim();
  const usuario = String(b.usuario || '').trim().toLowerCase();
  const senha = String(b.senha || '');
  const papel = b.papel === 'ADMIN' ? 'ADMIN' : 'FUNCIONARIO';
  if (!nome) return res.status(400).json({ erro: 'Informe o nome' });
  if (!usuario) return res.status(400).json({ erro: 'Informe o login' });
  if (!senha) return res.status(400).json({ erro: 'Defina uma senha' });
  if (db.prepare('SELECT 1 FROM usuarios WHERE usuario=?').get(usuario)) {
    return res.status(400).json({ erro: 'Já existe um usuário com esse login' });
  }
  const r = db.prepare('INSERT INTO usuarios (nome,usuario,senha_hash,papel,ativo) VALUES (?,?,?,?,1)')
    .run(nome, usuario, bcrypt.hashSync(senha, 10), papel);
  res.json(db.prepare('SELECT id, nome, usuario, papel, ativo FROM usuarios WHERE id=?').get(r.lastInsertRowid));
};

exports.update = (req, res) => {
  const b = req.body || {};
  const u = db.prepare('SELECT * FROM usuarios WHERE id=?').get(req.params.id);
  if (!u) return res.status(404).json({ erro: 'Usuário não encontrado' });
  const ehAdminPrincipal = u.usuario === ADMIN_USER;

  const novoUsuario = (b.usuario != null && !ehAdminPrincipal)
    ? String(b.usuario).trim().toLowerCase()
    : u.usuario;
  if (novoUsuario !== u.usuario && db.prepare('SELECT 1 FROM usuarios WHERE usuario=? AND id<>?').get(novoUsuario, u.id)) {
    return res.status(400).json({ erro: 'Já existe um usuário com esse login' });
  }

  const novoPapel = ehAdminPrincipal
    ? 'ADMIN'
    : (b.papel === 'ADMIN' ? 'ADMIN' : (b.papel === 'FUNCIONARIO' ? 'FUNCIONARIO' : u.papel));

  let ativo = u.ativo;
  if (b.ativo != null) ativo = b.ativo ? 1 : 0;
  if (ehAdminPrincipal) ativo = 1; // nunca desativa o admin principal

  const senhaHash = b.senha ? bcrypt.hashSync(String(b.senha), 10) : u.senha_hash;

  db.prepare('UPDATE usuarios SET nome=?, usuario=?, senha_hash=?, papel=?, ativo=? WHERE id=?')
    .run(b.nome != null ? String(b.nome).trim() : u.nome, novoUsuario, senhaHash, novoPapel, ativo, u.id);
  res.json(db.prepare('SELECT id, nome, usuario, papel, ativo FROM usuarios WHERE id=?').get(u.id));
};

exports.remove = (req, res) => {
  const u = db.prepare('SELECT * FROM usuarios WHERE id=?').get(req.params.id);
  if (!u) return res.status(404).json({ erro: 'Usuário não encontrado' });
  if (u.usuario === ADMIN_USER) return res.status(400).json({ erro: 'Não é possível excluir o admin principal' });
  db.prepare('DELETE FROM usuarios WHERE id=?').run(u.id);
  res.json({ ok: true });
};
