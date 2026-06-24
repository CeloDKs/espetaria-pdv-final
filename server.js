/**
 * Espetaria PDV — ponto de entrada.
 * Carrega o .env, prepara o banco (tabelas + seed) e sobe o servidor.
 */
require('dotenv').config();

require('./src/db');            // abre a conexão SQLite
require('./src/db/schema');     // cria as tabelas (se não existirem)
require('./src/db/seed').run(); // popula dados iniciais (1ª vez)

const app = require('./src/app');
const { PORT } = require('./src/config/env');

app.listen(PORT, () => {
  console.log(`\n  Espetaria PDV rodando em http://localhost:${PORT}\n`);
});
