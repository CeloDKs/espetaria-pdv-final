/**
 * Autenticação: login, logout e dados do usuário logado.
 */
const bcrypt = require('bcryptjs');
const db = require('../db');
const { gerarToken } = require('../middleware/auth');
const { COOKIE_SECURE } = require('../config/env');

exports.login = (req, res) => {
  const usuario = String(req.body.usuario || '').trim().toLowerCase();
  const senha = String(req.body.senha || '');
  const u = db.prepare('SELECT * FROM usuarios WHERE usuario = ?').get(usuario);
  if (!u || !bcrypt.compareSync(senha, u.senha_hash)) {
    return res.status(401).json({ erro: 'Usuário ou senha inválidos' });
  }
  if (!u.ativo) return res.status(403).json({ erro: 'Usuário desativado' });
  res.cookie('token', gerarToken(u), {
    httpOnly: true,
    sameSite: 'lax',
    secure: COOKIE_SECURE,
    maxAge: 12 * 60 * 60 * 1000,
  });
  res.json({ id: u.id, nome: u.nome, usuario: u.usuario, papel: u.papel });
};

exports.logout = (req, res) => {
  res.clearCookie('token');
  res.json({ ok: true });
};

exports.me = (req, res) => {
  const u = db.prepare('SELECT id, nome, usuario, papel FROM usuarios WHERE id = ?').get(req.user.id);
  if (!u) return res.status(401).json({ erro: 'Não encontrado' });
  res.json(u);
};
