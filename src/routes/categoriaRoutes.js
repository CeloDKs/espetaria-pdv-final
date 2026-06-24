const router = require('express').Router();
const categoria = require('../controllers/categoriaController');
const { auth, admin } = require('../middleware/auth');

router.get('/', auth, categoria.list);
router.post('/', auth, admin, categoria.create);
router.put('/:id', auth, admin, categoria.update);

module.exports = router;
