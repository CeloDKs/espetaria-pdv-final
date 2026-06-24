const router = require('express').Router();
const produto = require('../controllers/produtoController');
const { auth, admin } = require('../middleware/auth');

router.get('/', auth, produto.list);
router.post('/', auth, admin, produto.create);
router.put('/:id', auth, admin, produto.update);
router.delete('/:id', auth, admin, produto.remove);

module.exports = router;
