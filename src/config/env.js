/**
 * Configurações centrais (lidas de variáveis de ambiente / .env).
 */
const path = require('path');

const ROOT = path.join(__dirname, '..', '..');

module.exports = {
  PORT: process.env.PORT || 3000,
  JWT_SECRET: process.env.JWT_SECRET || 'troque-este-segredo-em-producao',
  COOKIE_SECURE: String(process.env.COOKIE_SECURE || 'false') === 'true',
  ADMIN_USER: (process.env.ADMIN_USER || 'admin').toLowerCase(),
  ADMIN_PASS: process.env.ADMIN_PASS || 'admin123',
  ADMIN_NOME: process.env.ADMIN_NOME || 'Administrador',
  ROOT_DIR: ROOT,
  DATA_DIR: path.join(ROOT, 'data'),
  DB_FILE: path.join(ROOT, 'data', 'espetaria.db'),
  PUBLIC_DIR: path.join(ROOT, 'public'),
};
