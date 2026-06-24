const router = require('express').Router();
const comanda = require('../controllers/comandaController');
const { auth } = require('../middleware/auth');

router.get('/', auth, comanda.list);
router.post('/', auth, comanda.create);
router.get('/:id', auth, comanda.get);
router.post('/:id/itens', auth, comanda.addItem);
router.delete('/:id/itens/:itemId', auth, comanda.removeItem);
router.post('/:id/fechar', auth, comanda.fechar);

module.exports = router;
