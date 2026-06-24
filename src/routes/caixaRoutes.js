const router = require('express').Router();
const caixa = require('../controllers/caixaController');
const { auth } = require('../middleware/auth');

router.get('/lancamentos', auth, caixa.lancamentos);
router.post('/lancamentos', auth, caixa.criarLancamento);
router.get('/resumo', auth, caixa.resumo);

module.exports = router;
