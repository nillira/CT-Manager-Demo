"use strict";
/* Senhas (scrypt), sessões, cookies, limite de tentativas e permissões por perfil */
const crypto = require("node:crypto");
const banco = require("./banco");
const config = require("./config");
const perm = require("./permissoes");

/* ------------------------------------------------------------------ senhas */
function hashSenha(senha, custo = 16384) {   // `custo` menor só é usado nas contas fictícias da demonstração
  const sal = crypto.randomBytes(16);
  const hash = crypto.scryptSync(String(senha), sal, 64, { N: custo, r: 8, p: 1 });
  return `scrypt$${custo}$${sal.toString("base64")}$${hash.toString("base64")}`;
}

function verificarSenha(senha, armazenado) {
  try {
    const [alg, n, salB64, hashB64] = String(armazenado).split("$");
    if (alg !== "scrypt") return false;
    const esperado = Buffer.from(hashB64, "base64");
    const calc = crypto.scryptSync(String(senha), Buffer.from(salB64, "base64"), esperado.length, { N: Number(n), r: 8, p: 1 });
    return crypto.timingSafeEqual(esperado, calc);
  } catch (e) { return false; }
}

/* equipe: mínimo de 8 caracteres e nada óbvio; aluno: mínimo de 6 e diferente da senha inicial */
const SENHAS_FRACAS = ["12345678", "123456789", "1234567890", "senha123", "admin123", "password", "qwertyui", "11111111", "abcd1234", "muaythai", "muaythai123"];
function validarNovaSenha(senha, ctx = {}) {
  if (typeof senha !== "string") return "Senha inválida.";
  const aluno = ctx.perfil === perm.PERFIL_ALUNO, minimo = aluno ? 6 : 8;
  if (senha.length < minimo) return `A senha precisa ter pelo menos ${minimo} caracteres.`;
  if (senha.length > 128) return "Senha muito longa.";
  if (/^(.)\1+$/.test(senha)) return "Escolha uma senha menos óbvia (não repita o mesmo caractere).";
  if (ctx.login && senha.toLowerCase() === String(ctx.login).toLowerCase()) return "A senha não pode ser igual ao login.";
  if (aluno) {
    if (ctx.nome && senha.toLowerCase() === senhaPadraoAluno(ctx.nome)) return "Escolha uma senha diferente da senha inicial.";
  } else if (SENHAS_FRACAS.includes(senha.toLowerCase())) return "Essa senha é muito comum. Escolha outra.";
  return null;
}

/* senha inicial do aluno: primeiro nome (minúsculo, sem acento) + 123. Ex.: "Maria Souza" -> "maria123" */
function senhaPadraoAluno(nome) {
  const primeiro = String(nome || "").trim().split(/\s+/)[0] || "";
  const limpo = primeiro.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
  return (limpo || "aluno") + "123";
}

// hash falso para gastar o mesmo tempo quando o usuário não existe (não revela quais logins existem)
const HASH_FALSO = hashSenha("senha-que-ninguem-usa");

/* ------------------------------------------------------------------ sessões */
const sha256 = (t) => crypto.createHash("sha256").update(t).digest("hex");

function criarSessao(usuarioId, ip = "") {
  const token = crypto.randomBytes(32).toString("base64url");
  const expira = new Date(Date.now() + config.SESSAO_DIAS * 86400000).toISOString();
  banco.obter().prepare("INSERT INTO sessoes (token_hash, usuario_id, expira_em, criado_em, ip) VALUES (?, ?, ?, ?, ?)")
    .run(sha256(token), usuarioId, expira, new Date().toISOString(), String(ip || "").slice(0, 60));
  return token;
}

function usuarioDaSessao(token) {
  if (!token) return null;
  const linha = banco.obter().prepare(`SELECT u.*, s.expira_em FROM sessoes s JOIN usuarios u ON u.id = s.usuario_id
    WHERE s.token_hash = ?`).get(sha256(token));
  if (!linha) return null;
  if (linha.expira_em < new Date().toISOString() || !linha.ativo) { encerrarSessao(token); return null; }
  if (linha.perfil === perm.PERFIL_ALUNO) {   // aluno só entra enquanto o cadastro existir e não estiver inativo
    const al = banco.obter().prepare("SELECT status FROM alunos WHERE id = ?").get(linha.aluno_id);
    if (!al || al.status === "Inativo") { encerrarSessao(token); return null; }
  }
  return linha;
}

function encerrarSessao(token) {
  if (token) banco.obter().prepare("DELETE FROM sessoes WHERE token_hash = ?").run(sha256(token));
}

function encerrarSessoesDoUsuario(usuarioId, excetoToken = null) {
  if (excetoToken) banco.obter().prepare("DELETE FROM sessoes WHERE usuario_id = ? AND token_hash <> ?").run(usuarioId, sha256(excetoToken));
  else banco.obter().prepare("DELETE FROM sessoes WHERE usuario_id = ?").run(usuarioId);
}

function limparSessoesVencidas() {
  banco.obter().prepare("DELETE FROM sessoes WHERE expira_em < ?").run(new Date().toISOString());
}

/* ------------------------------------------------------------------ cookies */
const NOME_COOKIE = "pfc_sessao";
function lerCookies(req) {
  const saida = {};
  String(req.headers.cookie || "").split(";").forEach((par) => {
    const i = par.indexOf("=");
    if (i > 0) saida[par.slice(0, i).trim()] = decodeURIComponent(par.slice(i + 1).trim());
  });
  return saida;
}
function cookieSessao(token, maxAgeSeg) {
  return [`${NOME_COOKIE}=${token}`, "Path=/", "HttpOnly", "SameSite=Lax", `Max-Age=${maxAgeSeg}`, config.COOKIE_SEGURO ? "Secure" : ""]
    .filter(Boolean).join("; ");
}

/* ------------------------------------------------------------------ limite de tentativas de login */
const tentativas = new Map(); // chave -> { n, desde }
const JANELA_MS = 15 * 60 * 1000, MAX_TENTATIVAS = 8;
function loginBloqueado(chave) {
  const t = tentativas.get(chave);
  if (!t) return false;
  if (Date.now() - t.desde > JANELA_MS) { tentativas.delete(chave); return false; }
  return t.n >= MAX_TENTATIVAS;
}
function registrarFalha(chave) {
  const t = tentativas.get(chave);
  if (!t || Date.now() - t.desde > JANELA_MS) tentativas.set(chave, { n: 1, desde: Date.now() });
  else t.n++;
}
function limparFalhas(chave) { tentativas.delete(chave); }

/* ------------------------------------------------------------------ permissões */
const PERMISSOES = perm.PERFIS;
function permissoesDoUsuario(usuario) {
  return usuario ? perm.permissoesDe(usuario.perfil, usuario.permissoes_extra) : [];
}
function pode(usuario, permissao) {
  return permissoesDoUsuario(usuario).includes(permissao);
}

/* ------------------------------------------------------------------ usuário inicial */
function garantirAdmin() {
  const d = banco.obter();
  const qtd = d.prepare("SELECT COUNT(*) AS n FROM usuarios").get().n;
  if (qtd > 0) return null;
  d.prepare(`INSERT INTO usuarios (nome, login, senha_hash, perfil, deve_trocar_senha) VALUES (?, ?, ?, 'Administrador', 1)`)
    .run("Administrador", "admin", hashSenha(config.ADMIN_SENHA_INICIAL));
  return { login: "admin", senha: config.ADMIN_SENHA_INICIAL };
}

function usuarioPublico(u) {
  return { id: u.id, nome: u.nome, login: u.login, perfil: u.perfil, ativo: !!u.ativo, deveTrocarSenha: !!u.deve_trocar_senha,
    ultimoLogin: u.ultimo_login, permissoes: permissoesDoUsuario(u), extras: perm.lerExtras(u.permissoes_extra), alunoId: u.aluno_id || null };
}

/* ------------------------------------------------------------------ contas dos alunos (portal) */
const contaDoAluno = (alunoId) => banco.obter().prepare("SELECT * FROM usuarios WHERE aluno_id = ?").get(alunoId);

/* cria a conta do aluno (login = número da matrícula, senha inicial = primeiro nome + 123); devolve a conta ou null */
function criarContaAluno(aluno) {
  if (!aluno || !aluno.numero) return null;
  const existente = contaDoAluno(aluno.id);
  if (existente) return existente;
  try {
    banco.obter().prepare(`INSERT INTO usuarios (nome, login, senha_hash, perfil, ativo, deve_trocar_senha, aluno_id) VALUES (?, ?, ?, 'Aluno', 1, 1, ?)`)
      .run(aluno.nome, String(aluno.numero), hashSenha(senhaPadraoAluno(aluno.nome)), aluno.id);
  } catch (e) { return null; }   // login já usado por outra conta
  return contaDoAluno(aluno.id);
}

/* acha o aluno pelo número da matrícula e garante que ele tenha conta (criada no primeiro acesso) */
function contaPorMatricula(numero) {
  const a = banco.obter().prepare("SELECT id, nome, status, numero FROM alunos WHERE numero = ?").get(numero);
  if (!a || a.status === "Inativo") return null;
  return criarContaAluno(a);
}

function redefinirSenhaAluno(aluno) {
  const conta = contaDoAluno(aluno.id) || criarContaAluno(aluno);
  if (!conta) return null;
  banco.obter().prepare("UPDATE usuarios SET senha_hash = ?, deve_trocar_senha = 1, nome = ?, login = ? WHERE id = ?")
    .run(hashSenha(senhaPadraoAluno(aluno.nome)), aluno.nome, String(aluno.numero), conta.id);
  encerrarSessoesDoUsuario(conta.id);
  return contaDoAluno(aluno.id);
}

module.exports = { hashSenha, verificarSenha, validarNovaSenha, senhaPadraoAluno, HASH_FALSO, contaDoAluno, criarContaAluno, contaPorMatricula, redefinirSenhaAluno,
  permissoesDoUsuario, criarSessao, usuarioDaSessao, encerrarSessao, encerrarSessoesDoUsuario,
  limparSessoesVencidas, lerCookies, cookieSessao, NOME_COOKIE, loginBloqueado, registrarFalha, limparFalhas, PERMISSOES, pode,
  garantirAdmin, usuarioPublico };
