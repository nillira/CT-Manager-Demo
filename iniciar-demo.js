"use strict";
/* Inicia o CT Manager em MODO DEMONSTRACAO (dados ficticios, tudo na memoria). */
process.env.MODO_DEMO = "1";
const v = Number(process.versions.node.split(".")[0]);
if (v < 22) { console.error(`E necessario Node.js 22 ou superior (instalado: ${process.versions.node}).`); process.exit(1); }
require("./servidor/index").iniciar().then(({ encerrar }) => {
  const sair = () => { console.log("\nEncerrando..."); encerrar().then(() => process.exit(0)); };
  process.on("SIGINT", sair); process.on("SIGTERM", sair);
}).catch((e) => { console.error("Nao foi possivel iniciar:", e.message); process.exit(1); });
