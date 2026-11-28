"use strict";
/* Configuração por variáveis de ambiente (veja .env.exemplo) */
const path = require("node:path");
const fs = require("node:fs");

const RAIZ = path.resolve(__dirname, "..");

// carrega .env simples (CHAVE=valor) se existir, sem dependências
const arquivoEnv = path.join(RAIZ, ".env");
if (fs.existsSync(arquivoEnv)) {
  for (const linha of fs.readFileSync(arquivoEnv, "utf8").split(/\r?\n/)) {
    const m = linha.match(/^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}

module.exports = {
  RAIZ,
  PORTA: Number(process.env.PORTA || process.env.PORT || 3000),
  HOST: process.env.HOST || "0.0.0.0",
  BANCO: path.resolve(RAIZ, process.env.BANCO || "dados/pfc.db"),
  PASTA_BACKUPS: path.resolve(RAIZ, process.env.PASTA_BACKUPS || "backups"),
  PUBLICO: path.join(RAIZ, "public"),
  MODO_DEMO: process.env.MODO_DEMO === "1",   // demonstração: banco só na memória, dados fictícios, sem backup
  COOKIE_SEGURO: process.env.COOKIE_SEGURO === "1",   // ative quando o site estiver em HTTPS
  SESSAO_DIAS: Number(process.env.SESSAO_DIAS || 14),
  ADMIN_SENHA_INICIAL: process.env.ADMIN_SENHA_INICIAL || "admin123",
  BACKUP_AUTOMATICO_HORAS: Number(process.env.BACKUP_AUTOMATICO_HORAS || 24),
};
