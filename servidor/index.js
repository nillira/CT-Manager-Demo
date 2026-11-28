"use strict";
/* CT Manager — servidor web (Node.js 22+, sem dependências externas) */
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const config = require("./config");
const banco = require("./banco");
const seg = require("./seguranca");
const { rotas, ErroHttp, backupAutomatico, repositorio } = require("./api");
const demo = config.MODO_DEMO ? require("./demo") : null;
const { ErroValidacao } = require("./validacao");

const TIPOS = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml", ".png": "image/png", ".ico": "image/x-icon", ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json", ".bin": "application/octet-stream" };

const CABECALHOS_SEGURANCA = {
  "Content-Security-Policy": "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; " +
    "font-src 'self' https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "same-origin",
  "X-Frame-Options": "DENY",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
};

function responder(res, status, corpo, extras = {}) {
  const dados = typeof corpo === "string" ? corpo : JSON.stringify(corpo);
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...CABECALHOS_SEGURANCA, ...extras });
  res.end(dados);
}

function lerCorpo(req, limite) {
  return new Promise((resolve, reject) => {
    let tamanho = 0;
    const partes = [];
    req.on("data", (c) => {
      tamanho += c.length;
      if (tamanho > limite) { reject(new ErroHttp(413, "Conteúdo muito grande.")); req.destroy(); return; }
      partes.push(c);
    });
    req.on("end", () => {
      if (!tamanho) return resolve({});
      try { resolve(JSON.parse(Buffer.concat(partes).toString("utf8"))); }
      catch (e) { reject(new ErroHttp(400, "JSON inválido.")); }
    });
    req.on("error", reject);
  });
}

async function tratarApi(req, res, url) {
  const metodo = req.method;
  const encontrada = rotas.map((r) => ({ r, m: r.metodo === metodo ? url.pathname.match(r.padrao) : null })).find((x) => x.m);
  if (!encontrada) {
    const existe = rotas.some((r) => r.padrao.test(url.pathname));
    return responder(res, existe ? 405 : 404, { erro: existe ? "Método não permitido." : "Rota não encontrada." });
  }
  const { r, m } = encontrada;
  // proteção CSRF: alterações exigem JSON + cabeçalho próprio (navegadores não enviam isso de outros sites)
  if (metodo !== "GET") {
    if (req.headers["x-pfc"] !== "1") return responder(res, 403, { erro: "Requisição recusada." });
    const tipo = String(req.headers["content-type"] || "");
    if (req.headers["content-length"] && Number(req.headers["content-length"]) > 0 && !tipo.includes("application/json")) {
      return responder(res, 415, { erro: "Envie JSON." });
    }
  }
  const token = seg.lerCookies(req)[seg.NOME_COOKIE];
  if (demo && demo.bloqueada(metodo, url.pathname)) {
    return responder(res, 403, { erro: "Este recurso não está disponível na versão de demonstração." });
  }
  const usuario = demo ? demo.usuarioDaSessaoAssinada(token) : seg.usuarioDaSessao(token);
  if (!r.opcoes.publica && !usuario) return responder(res, 401, { erro: "Faça login para continuar." });
  if (usuario && usuario.deve_trocar_senha && !r.opcoes.publica && !/^\/api\/(eu|senha)$/.test(url.pathname)) {
    return responder(res, 403, { erro: "Troque sua senha para continuar.", trocarSenha: true });
  }
  // conta de aluno: só as rotas marcadas para o portal (nada de /api/dados, exportações, usuários...)
  if (usuario && usuario.perfil === "Aluno" && !r.opcoes.publica && !r.opcoes.aluno) {
    return responder(res, 403, { erro: "Esta área é exclusiva da equipe do CT." });
  }
  if (r.opcoes.permissao && !seg.pode(usuario, r.opcoes.permissao)) {
    return responder(res, 403, { erro: "Seu perfil não tem permissão para esta ação." });
  }
  const cookies = [];
  const corpo = metodo === "GET" || metodo === "DELETE" ? {} : await lerCorpo(req, r.opcoes.limite || 2 * 1024 * 1024);
  const resultado = await r.handler({
    req, url, corpo, usuario, token, params: m.slice(1),
    definirCookie: (t) => cookies.push(seg.cookieSessao(t, config.SESSAO_DIAS * 86400)),
    limparCookie: () => cookies.push(seg.cookieSessao("", 0)),
  });
  const extras = cookies.length ? { "Set-Cookie": cookies } : {};
  if (resultado && resultado.arquivo) {
    const a = resultado.arquivo;
    res.writeHead(200, { "Content-Type": a.tipo, "Content-Disposition": `attachment; filename="${a.nome}"`, "Cache-Control": "no-store",
      ...CABECALHOS_SEGURANCA, ...extras });
    return res.end(a.conteudo);
  }
  responder(res, 200, resultado, extras);
}

function servirEstatico(req, res, url) {
  if (req.method !== "GET" && req.method !== "HEAD") return responder(res, 405, { erro: "Método não permitido." });
  let rel = decodeURIComponent(url.pathname);
  if (rel === "/" || !path.extname(rel)) rel = "/index.html";
  const arquivo = path.normalize(path.join(config.PUBLICO, rel));
  if (!arquivo.startsWith(config.PUBLICO + path.sep)) return responder(res, 403, { erro: "Acesso negado." });
  fs.stat(arquivo, (erro, st) => {
    if (erro || !st.isFile()) return responder(res, 404, { erro: "Arquivo não encontrado." });
    const etag = `"${st.size}-${Math.floor(st.mtimeMs)}"`;
    const cab = { "Content-Type": TIPOS[path.extname(arquivo)] || "application/octet-stream", "Cache-Control": "no-cache", ETag: etag, ...CABECALHOS_SEGURANCA };
    if (req.headers["if-none-match"] === etag) { res.writeHead(304, cab); return res.end(); }
    res.writeHead(200, cab);
    if (req.method === "HEAD") return res.end();
    fs.createReadStream(arquivo).pipe(res);
  });
}

async function manipulador(req, res) {
  {
    const url = new URL(req.url, "http://localhost");
    try {
      if (url.pathname.startsWith("/api/")) await tratarApi(req, res, url);
      else servirEstatico(req, res, url);
    } catch (e) {
      if (e instanceof ErroHttp || e instanceof ErroValidacao) return responder(res, e.status, { erro: e.message });
      console.error(`[${new Date().toISOString()}] Erro em ${req.method} ${url.pathname}:`, e);
      if (!res.headersSent) responder(res, 500, { erro: "Erro interno do servidor. Tente novamente." });
      else res.end();
    }
  }
}

const criarServidor = () => http.createServer(manipulador);

/* para hospedagens "serverless" (ex.: Vercel) só no modo demonstração: prepara o banco em memória na primeira chamada */
function manipuladorDemo(req, res) {
  if (!demo) { res.writeHead(500); return res.end("MODO_DEMO=1 é obrigatório."); }
  demo.preparar({ ...repositorio });
  return manipulador(req, res);
}

function iniciar({ porta = config.PORTA, host = config.HOST, arquivoBanco = config.BANCO, silencioso = false } = {}) {
  let admin = null;
  if (demo) { demo.preparar({ ...repositorio }); arquivoBanco = ":memory:"; }
  else { banco.abrir(arquivoBanco); admin = seg.garantirAdmin(); seg.limparSessoesVencidas(); }
  const servidor = criarServidor();
  const tarefas = [];
  if (arquivoBanco !== ":memory:" && config.BACKUP_AUTOMATICO_HORAS > 0) {
    fs.mkdirSync(config.PASTA_BACKUPS, { recursive: true });
    tarefas.push(setInterval(() => {
      try { backupAutomatico("auto"); } catch (e) { console.error("Falha no backup automático:", e.message); }
    }, config.BACKUP_AUTOMATICO_HORAS * 3600000));
  }
  tarefas.push(setInterval(() => seg.limparSessoesVencidas(), 3600000));
  tarefas.forEach((t) => t.unref());
  return new Promise((resolve) => {
    servidor.listen(porta, host, () => {
      const p = servidor.address().port;
      if (!silencioso) {
        console.log("");
        console.log("  CT Manager — servidor iniciado");
        console.log(`  Acesse neste computador:  http://localhost:${p}`);
        console.log(`  Na rede do CT (celulares): http://<IP deste computador>:${p}`);
        if (demo) console.log("  MODO DEMONSTRAÇÃO: dados fictícios, guardados só na memória (ao reiniciar tudo volta ao início).");
        else console.log(`  Banco de dados: ${arquivoBanco}`);
        if (admin) console.log(`\n  Primeiro acesso → usuário: ${admin.login}   senha: ${admin.senha}  (a troca será obrigatória)`);
        console.log("\n  Para encerrar: Ctrl + C\n");
      }
      resolve({ servidor, porta: p, encerrar: () => new Promise((ok) => { tarefas.forEach(clearInterval); servidor.close(() => { banco.fechar(); ok(); }); }) });
    });
  });
}

if (require.main === module) {
  const versaoNode = Number(process.versions.node.split(".")[0]);
  if (versaoNode < 22) { console.error(`É necessário Node.js 22 ou superior (instalado: ${process.versions.node}).`); process.exit(1); }
  iniciar().then(({ encerrar }) => {
    const sair = () => { console.log("\nEncerrando…"); encerrar().then(() => process.exit(0)); };
    process.on("SIGINT", sair);
    process.on("SIGTERM", sair);
  }).catch((e) => { console.error("Não foi possível iniciar o servidor:", e.message); process.exit(1); });
}

module.exports = { iniciar, manipuladorDemo };
