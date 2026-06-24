const router = require('express').Router();
const adicional = require('../controllers/adicionalController');
const { auth, admin } = require('../middleware/auth');

router.get('/', auth, adicional.list);
router.post('/', auth, admin, adicional.create);
router.put('/:id', auth, admin, adicional.update);
router.delete('/:id', auth, admin, adicional.remove);

module.exports = router;
