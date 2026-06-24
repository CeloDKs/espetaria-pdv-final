/**
 * Tratador central de erros — captura exceções não tratadas das rotas.
 * Erros lançados com { code, msg } viram resposta JSON com o status certo.
 */
module.exports = function errorHandler(err, req, res, next) {
  console.error('[erro]', err && (err.stack || err.msg || err));
  if (res.headersSent) return next(err);
  const status = err && err.code && Number.isInteger(err.code) ? err.code : 500;
  res.status(status).json({ erro: (err && err.msg) || 'Erro interno do servidor' });
};
