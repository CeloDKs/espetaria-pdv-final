const router = require('express').Router();
const relatorio = require('../controllers/relatorioController');
const { auth, admin } = require('../middleware/auth');

router.get('/dashboard', auth, relatorio.dashboard);
router.get('/relatorios', auth, admin, relatorio.relatorios);

module.exports = router;
