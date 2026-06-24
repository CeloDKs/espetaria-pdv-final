/**
 * Agrega todas as rotas da API sob /api.
 */
const router = require('express').Router();

router.use('/auth', require('./authRoutes'));
router.use('/loja', require('./lojaRoutes'));
router.use('/categorias', require('./categoriaRoutes'));
router.use('/produtos', require('./produtoRoutes'));
router.use('/adicionais', require('./adicionalRoutes'));
router.use('/usuarios', require('./usuarioRoutes'));
router.use('/comandas', require('./comandaRoutes'));
router.use('/caixa', require('./caixaRoutes'));
router.use('/', require('./relatorioRoutes')); // /dashboard, /relatorios

module.exports = router;
