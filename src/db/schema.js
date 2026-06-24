/**
 * Esquema do banco — cria as tabelas se ainda não existirem.
 * Valores monetários em centavos (INTEGER). Estoque em REAL (un/litro/kg).
 */
const db = require('./index');

db.exec(`
CREATE TABLE IF NOT EXISTS usuarios (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nome TEXT NOT NULL,
  usuario TEXT NOT NULL UNIQUE,
  senha_hash TEXT NOT NULL,
  papel TEXT NOT NULL DEFAULT 'FUNCIONARIO',   -- ADMIN | FUNCIONARIO
  ativo INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS loja (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  nome TEXT NOT NULL,
  telefone TEXT,
  endereco TEXT,
  pix TEXT,
  taxa_entrega INTEGER NOT NULL DEFAULT 0,
  abertura TEXT,
  fechamento TEXT
);

CREATE TABLE IF NOT EXISTS categorias (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nome TEXT NOT NULL,
  ativo INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS produtos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nome TEXT NOT NULL,
  categoria_id INTEGER REFERENCES categorias(id),
  preco INTEGER NOT NULL DEFAULT 0,            -- centavos
  estoque REAL NOT NULL DEFAULT 0,
  unidade TEXT NOT NULL DEFAULT 'UN',          -- UN | LITRO | KG
  ativo INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS adicionais (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nome TEXT NOT NULL,
  preco INTEGER NOT NULL DEFAULT 0,            -- centavos
  ativo INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS comandas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  cliente TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'ABERTA',       -- ABERTA | FECHADA
  metodo_pagamento TEXT,
  criado_em TEXT NOT NULL DEFAULT (datetime('now','localtime')),
  fechado_em TEXT
);

CREATE TABLE IF NOT EXISTS comanda_itens (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  comanda_id INTEGER NOT NULL REFERENCES comandas(id) ON DELETE CASCADE,
  produto_id INTEGER REFERENCES produtos(id),
  nome TEXT NOT NULL,                          -- snapshot
  preco INTEGER NOT NULL,                      -- snapshot (centavos, base do produto)
  qtd REAL NOT NULL
);

CREATE TABLE IF NOT EXISTS comanda_item_adicionais (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  item_id INTEGER NOT NULL REFERENCES comanda_itens(id) ON DELETE CASCADE,
  nome TEXT NOT NULL,                          -- snapshot
  preco INTEGER NOT NULL                       -- snapshot (centavos)
);

CREATE TABLE IF NOT EXISTS caixa_lancamentos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  tipo TEXT NOT NULL,                          -- ENTRADA | SAIDA
  metodo TEXT NOT NULL,                        -- DINHEIRO | PIX | CARTAO
  valor INTEGER NOT NULL,                      -- centavos
  descricao TEXT,
  comanda_id INTEGER,
  criado_em TEXT NOT NULL DEFAULT (datetime('now','localtime'))
);

CREATE INDEX IF NOT EXISTS idx_itens_comanda ON comanda_itens(comanda_id);
CREATE INDEX IF NOT EXISTS idx_adic_item ON comanda_item_adicionais(item_id);
CREATE INDEX IF NOT EXISTS idx_comandas_status ON comandas(status);
CREATE INDEX IF NOT EXISTS idx_caixa_data ON caixa_lancamentos(criado_em);
`);

module.exports = db;
