const router = require('express').Router();
const usuario = require('../controllers/usuarioController');
const { auth, admin } = require('../middleware/auth');

router.get('/', auth, admin, usuario.list);
router.post('/', auth, admin, usuario.create);
router.put('/:id', auth, admin, usuario.update);
router.delete('/:id', auth, admin, usuario.remove);

module.exports = router;
