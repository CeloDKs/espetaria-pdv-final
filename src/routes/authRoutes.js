const router = require('express').Router();
const auth = require('../controllers/authController');
const { auth: requireAuth } = require('../middleware/auth');

router.post('/login', auth.login);
router.post('/logout', auth.logout);
router.get('/me', requireAuth, auth.me);

module.exports = router;
