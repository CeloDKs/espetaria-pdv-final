/**
 * Monta a aplicação Express: middlewares, rotas da API e o frontend estático.
 */
const path = require('path');
const express = require('express');
const cookieParser = require('cookie-parser');
const apiRoutes = require('./routes');
const errorHandler = require('./middleware/errorHandler');
const { PUBLIC_DIR } = require('./config/env');

const app = express();
app.set('trust proxy', 1);
app.use(express.json());
app.use(cookieParser());

// Healthcheck
app.get('/health', (req, res) => res.send('ok'));

// API
app.use('/api', apiRoutes);

// Frontend (arquivos estáticos + fallback para a SPA)
app.use(express.static(PUBLIC_DIR));
app.get('*', (req, res) => res.sendFile(path.join(PUBLIC_DIR, 'index.html')));

// Erros
app.use(errorHandler);

module.exports = app;
