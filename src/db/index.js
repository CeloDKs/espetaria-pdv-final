/**
 * Conexão com o banco SQLite (better-sqlite3).
 * O arquivo do banco fica em data/espetaria.db e é criado automaticamente.
 */
const fs = require('fs');
const Database = require('better-sqlite3');
const { DATA_DIR, DB_FILE } = require('../config/env');

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

const db = new Database(DB_FILE);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

module.exports = db;
