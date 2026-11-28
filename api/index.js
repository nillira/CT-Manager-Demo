"use strict";
/* Ponto de entrada na Vercel (funcao serverless). So existe a versao de demonstracao aqui:
   banco em memoria, dados ficticios, sessoes assinadas. */
process.env.MODO_DEMO = "1";
process.env.COOKIE_SEGURO = "1";   // a Vercel sempre usa HTTPS
const { manipuladorDemo } = require("../servidor/index");
module.exports = (req, res) => manipuladorDemo(req, res);
