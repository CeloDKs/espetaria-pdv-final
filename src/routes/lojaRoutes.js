const router = require('express').Router();
const loja = require('../controllers/lojaController');
const { auth, admin } = require('../middleware/auth');

router.get('/', auth, loja.get);
router.put('/', auth, admin, loja.update);

module.exports = router;
