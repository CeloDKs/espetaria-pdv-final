/**
 * Popula o banco no primeiro start: usuário admin, dados da loja,
 * categorias, adicionais e alguns produtos de exemplo.
 * Roda apenas quando as tabelas estão vazias (idempotente).
 */
const bcrypt = require('bcryptjs');
const db = require('./index');
const { ADMIN_USER, ADMIN_PASS, ADMIN_NOME } = require('../config/env');

function run() {
  const nUsers = db.prepare('SELECT COUNT(*) c FROM usuarios').get().c;
  if (nUsers === 0) {
    db.prepare('INSERT INTO usuarios (nome, usuario, senha_hash, papel, ativo) VALUES (?,?,?,?,1)')
      .run(ADMIN_NOME, ADMIN_USER, bcrypt.hashSync(ADMIN_PASS, 10), 'ADMIN');
    console.log(`[seed] Usuário admin criado: ${ADMIN_USER} / ${ADMIN_PASS}`);
  }

  const hasLoja = db.prepare('SELECT COUNT(*) c FROM loja').get().c;
  if (hasLoja === 0) {
    db.prepare(`INSERT INTO loja (id,nome,telefone,endereco,pix,taxa_entrega,abertura,fechamento)
                VALUES (1,?,?,?,?,?,?,?)`)
      .run('Minha Espetaria', '', '', '', 0, '18:00', '23:30');
  }

  const nCat = db.prepare('SELECT COUNT(*) c FROM categorias').get().c;
  if (nCat === 0) {
    const ins = db.prepare('INSERT INTO categorias (nome, ativo) VALUES (?,1)');
    ['Espetos', 'Bebidas', 'Lanches', 'Opcionais'].forEach((n) => ins.run(n));
  }

  const nAdd = db.prepare('SELECT COUNT(*) c FROM adicionais').get().c;
  if (nAdd === 0) {
    const ins = db.prepare('INSERT INTO adicionais (nome, preco, ativo) VALUES (?,?,1)');
    [['Bacon extra', 400], ['Queijo extra', 400], ['Cheddar', 500], ['Catupiry', 500],
     ['Ovo', 300], ['Vinagrete', 300], ['Farofa', 300], ['Molho da casa', 200]].forEach((a) => ins.run(a[0], a[1]));
  }

  const nProd = db.prepare('SELECT COUNT(*) c FROM produtos').get().c;
  if (nProd === 0) {
    const cat = {};
    db.prepare('SELECT id, nome FROM categorias').all().forEach((c) => { cat[c.nome] = c.id; });
    const ins = db.prepare('INSERT INTO produtos (nome,categoria_id,preco,estoque,unidade,ativo) VALUES (?,?,?,?,?,1)');
    const P = [
      ['Espeto de Carne', 'Espetos', 900, 40], ['Espeto de Frango', 'Espetos', 800, 35],
      ['Espeto de Linguiça', 'Espetos', 800, 28], ['Espeto de Coração', 'Espetos', 900, 22],
      ['Espeto de Queijo', 'Espetos', 1000, 18], ['Medalhão de Frango', 'Espetos', 1200, 15],
      ['Pão de Alho', 'Espetos', 700, 12],
      ['Coca-Cola Lata', 'Bebidas', 600, 48], ['Guaraná Lata', 'Bebidas', 600, 30],
      ['Água Mineral', 'Bebidas', 400, 50], ['Cerveja Long Neck', 'Bebidas', 1000, 60],
      ['Suco Natural 500ml', 'Bebidas', 800, 20],
      ['X-Salada', 'Lanches', 1800, 20], ['X-Bacon', 'Lanches', 2200, 16], ['Porção Fritas', 'Lanches', 1500, 25],
    ];
    P.forEach((p) => ins.run(p[0], cat[p[1]] || null, p[2], p[3], 'UN'));
    console.log('[seed] Categorias, adicionais e produtos de exemplo criados.');
  }
}

module.exports = { run };
