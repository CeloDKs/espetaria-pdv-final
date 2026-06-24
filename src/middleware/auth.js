/**
 * Autenticação por JWT em cookie httpOnly + verificação de papel ADMIN.
 */
const jwt = require('jsonwebtoken');
const { JWT_SECRET } = require('../config/env');

function gerarToken(u) {
  return jwt.sign(
    { id: u.id, usuario: u.usuario, papel: u.papel, nome: u.nome },
    JWT_SECRET,
    { expiresIn: '12h' }
  );
}

function auth(req, res, next) {
  const token = req.cookies && req.cookies.token;
  if (!token) return res.status(401).json({ erro: 'Não autenticado' });
  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    return res.status(401).json({ erro: 'Sessão expirada' });
  }
}

function admin(req, res, next) {
  if (!req.user || req.user.papel !== 'ADMIN') {
    return res.status(403).json({ erro: 'Acesso restrito ao administrador' });
  }
  next();
}

module.exports = { gerarToken, auth, admin };
