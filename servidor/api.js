"use strict";
/* Rotas da API REST (JSON). Toda regra de permissão é verificada aqui, no servidor. */
const fs = require("node:fs");
const path = require("node:path");
const banco = require("./banco");
const seg = require("./seguranca");
const val = require("./validacao");
const config = require("./config");
const perm = require("./permissoes");
const Pausa = require("../public/js/pausa.js");

const db = () => banco.obter();
const agora = () => new Date().toISOString();
const json = (t, padrao) => { try { return JSON.parse(t); } catch (e) { return padrao; } };

class ErroHttp extends Error { constructor(status, msg) { super(msg); this.status = status; } }

/* ================================================================== repositório */
function carregarAlunos(somenteId = null) {
  const avs = new Map(), exs = new Map();
  const onde = somenteId ? " WHERE aluno_id = ?" : "", arg = somenteId ? [somenteId] : [];
  for (const v of db().prepare(`SELECT * FROM avaliacoes${onde} ORDER BY data, id`).all(...arg)) {
    if (!avs.has(v.aluno_id)) avs.set(v.aluno_id, []);
    const m = json(v.medidas, {}) || {};
    const altura = m.altura ?? null; delete m.altura;
    avs.get(v.aluno_id).push({ id: v.id, data: v.data, peso: v.peso, cintura: v.cintura, gordura: v.gordura, altura, medidas: m, obs: v.obs || "" });
  }
  for (const e of db().prepare(`SELECT * FROM exames${onde} ORDER BY data, id`).all(...arg)) {
    if (!exs.has(e.aluno_id)) exs.set(e.aluno_id, []);
    exs.get(e.aluno_id).push({ id: e.id, data: e.data, graduacaoId: e.graduacao_id || "", graduacaoNome: e.graduacao_nome,
      resultado: e.resultado, professor: e.professor || "", obs: e.obs || "" });
  }
  return (somenteId ? db().prepare("SELECT * FROM alunos WHERE id = ?").all(somenteId) : db().prepare("SELECT * FROM alunos ORDER BY nome").all()).map((r) => Object.assign(json(r.dados, {}), {
    id: r.id, nome: r.nome, status: r.status, nivel: r.nivel, criadoEm: r.criado_em, atualizadoEm: r.atualizado_em,
    avaliacoes: avs.get(r.id) || [], exames: exs.get(r.id) || [],
  }));
}

function gravarAluno(a) {
  const { avaliacoes, exames, ...dados } = a;
  const existente = db().prepare("SELECT criado_em FROM alunos WHERE id = ?").get(a.id);
  db().prepare(`INSERT INTO alunos (id, nome, status, nivel, dados, criado_em, atualizado_em) VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET nome = excluded.nome, status = excluded.status, nivel = excluded.nivel, dados = excluded.dados,
    atualizado_em = excluded.atualizado_em`)
    .run(a.id, a.nome, a.status, a.nivel, JSON.stringify(dados), existente ? existente.criado_em : (a.criadoEm || agora()), agora());
  db().prepare("DELETE FROM avaliacoes WHERE aluno_id = ?").run(a.id);
  const insAv = db().prepare("INSERT INTO avaliacoes (id, aluno_id, data, peso, cintura, gordura, obs, medidas) VALUES (?, ?, ?, ?, ?, ?, ?, ?)");
  avaliacoes.forEach((v) => insAv.run(v.id, a.id, v.data, v.peso, v.cintura, v.gordura, v.obs, JSON.stringify({ ...v.medidas, altura: v.altura })));
  db().prepare("DELETE FROM exames WHERE aluno_id = ?").run(a.id);
  const insEx = db().prepare("INSERT INTO exames (id, aluno_id, data, graduacao_id, graduacao_nome, resultado, professor, obs) VALUES (?, ?, ?, ?, ?, ?, ?, ?)");
  exames.forEach((e) => insEx.run(e.id, a.id, e.data, e.graduacaoId || null, e.graduacaoNome, e.resultado, e.professor, e.obs));
}

function carregarAulas() {
  const pres = new Map();
  for (const p of db().prepare("SELECT * FROM presencas").all()) {
    if (!pres.has(p.aula_id)) pres.set(p.aula_id, {});
    pres.get(p.aula_id)[p.aluno_id] = p.status;
  }
  return db().prepare("SELECT * FROM aulas ORDER BY data, horario").all().map((r) => ({
    id: r.id, data: r.data, horario: r.horario || "", turma: r.turma || "", turmaId: r.turma_id || "", tipo: r.tipo || "", treinoId: r.treino_id || "",
    obs: r.obs || "", criadoEm: r.criado_em, atualizadoEm: r.atualizado_em, presencas: pres.get(r.id) || {},
  }));
}

function gravarAula(a) {
  const existente = db().prepare("SELECT criado_em FROM aulas WHERE id = ?").get(a.id);
  const turmaId = a.turmaId && db().prepare("SELECT 1 FROM turmas WHERE id = ?").get(a.turmaId) ? a.turmaId : null;
  db().prepare(`INSERT INTO aulas (id, data, horario, turma, tipo, treino_id, obs, criado_em, atualizado_em, turma_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET data = excluded.data, horario = excluded.horario, turma = excluded.turma, tipo = excluded.tipo,
    treino_id = excluded.treino_id, obs = excluded.obs, atualizado_em = excluded.atualizado_em, turma_id = excluded.turma_id`)
    .run(a.id, a.data, a.horario, a.turma, a.tipo, a.treinoId || null, a.obs, existente ? existente.criado_em : (a.criadoEm || agora()), agora(), turmaId);
  db().prepare("DELETE FROM presencas WHERE aula_id = ?").run(a.id);
  const existe = db().prepare("SELECT 1 FROM alunos WHERE id = ?");
  const ins = db().prepare("INSERT INTO presencas (aula_id, aluno_id, status) VALUES (?, ?, ?)");
  for (const [alunoId, status] of Object.entries(a.presencas)) if (existe.get(alunoId)) ins.run(a.id, alunoId, status);
}

function gravarTreino(t) {
  const alunoId = t.alunoId && db().prepare("SELECT 1 FROM alunos WHERE id = ?").get(t.alunoId) ? t.alunoId : null;
  db().prepare(`INSERT INTO treinos (id, aluno_id, dados, criado_em) VALUES (?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET aluno_id = excluded.aluno_id, dados = excluded.dados`)
    .run(t.id, alunoId, JSON.stringify({ ...t, alunoId }), t.criadoEm);
}

function gravarItemBanco(i) {
  db().prepare(`INSERT INTO banco_itens (id, colecao, dados) VALUES (?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET colecao = excluded.colecao, dados = excluded.dados`).run(i.id, i.colecao, JSON.stringify(i));
}

/* ---------------------------------------------------------- financeiro */
const linhaMensalidade = (r) => ({ id: r.id, alunoId: r.aluno_id, competencia: r.competencia, vencimento: r.vencimento, valor: r.valor,
  desconto: r.desconto, status: r.status, pagoEm: r.pago_em || "", valorPago: r.valor_pago, forma: r.forma || "", obs: r.obs || "" });
const carregarMensalidades = () => db().prepare("SELECT * FROM mensalidades ORDER BY vencimento, aluno_id").all().map(linhaMensalidade);
const carregarDespesas = () => db().prepare("SELECT * FROM despesas ORDER BY data").all()
  .map((r) => ({ id: r.id, data: r.data, descricao: r.descricao, categoria: r.categoria || "", valor: r.valor, obs: r.obs || "" }));

function gravarMensalidade(m) {
  if (!db().prepare("SELECT 1 FROM alunos WHERE id = ?").get(m.alunoId)) throw new ErroHttp(400, "Aluno da mensalidade não encontrado.");
  const outra = db().prepare("SELECT id FROM mensalidades WHERE aluno_id = ? AND competencia = ? AND id <> ?").get(m.alunoId, m.competencia, m.id);
  if (outra) throw new ErroHttp(409, "Este aluno já tem mensalidade nesta competência.");
  db().prepare(`INSERT INTO mensalidades (id, aluno_id, competencia, vencimento, valor, desconto, status, pago_em, valor_pago, forma, obs, criado_em, atualizado_em)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET competencia = excluded.competencia, vencimento = excluded.vencimento, valor = excluded.valor, desconto = excluded.desconto,
    status = excluded.status, pago_em = excluded.pago_em, valor_pago = excluded.valor_pago, forma = excluded.forma, obs = excluded.obs, atualizado_em = excluded.atualizado_em`)
    .run(m.id, m.alunoId, m.competencia, m.vencimento, m.valor, m.desconto, m.status, m.pagoEm || null, m.valorPago, m.forma || null, m.obs, agora(), agora());
}

function gravarDespesa(d) {
  db().prepare(`INSERT INTO despesas (id, data, descricao, categoria, valor, obs, criado_em) VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET data = excluded.data, descricao = excluded.descricao, categoria = excluded.categoria, valor = excluded.valor, obs = excluded.obs`)
    .run(d.id, d.data, d.descricao, d.categoria, d.valor, d.obs, agora());
}

/* cria as mensalidades que faltam (do início da cobrança até o mês atual) para alunos ativos com valor definido.
   Aluno pausado não é cobrado. `somenteAluno` + `ateCompetencia` servem para fechar o que já venceu antes de uma pausa. */
function gerarMensalidades(somenteAluno = null, ateCompetencia = null) {
  const hoje = val.hoje(), mesAtual = ateCompetencia || hoje.slice(0, 7);
  const existe = db().prepare("SELECT 1 FROM mensalidades WHERE aluno_id = ? AND competencia = ?");
  let criadas = 0;
  for (const a of carregarAlunos(somenteAluno)) {
    const p = a.mensalidade;
    if ((a.status === "Inativo" || (a.status === "Pausado" && !somenteAluno)) || !p || p.isento || !(p.valor > 0)) continue;
    let comp = p.inicio || (a.matricula ? a.matricula.slice(0, 7) : mesAtual);
    if (p.apartirDe && p.apartirDe > comp) comp = p.apartirDe;
    const limite = new Date(); limite.setMonth(limite.getMonth() - 24);   // no máximo 24 meses para trás
    const minimo = `${limite.getFullYear()}-${String(limite.getMonth() + 1).padStart(2, "0")}`;
    if (comp < minimo) comp = minimo;
    while (comp <= mesAtual) {
      if (!existe.get(a.id, comp)) {
        const venc = Pausa.vencimentoDaCompetencia(comp, p.dia || 10);
        gravarMensalidade({ id: `m${a.id.slice(0, 40)}${comp.replace("-", "")}`.replace(/[^A-Za-z0-9_-]/g, ""), alunoId: a.id, competencia: comp,
          vencimento: venc, valor: p.valor, desconto: 0, status: "aberta", pagoEm: "", valorPago: null, forma: "", obs: "" });
        criadas++;
      }
      comp = Pausa.proximaCompetencia(comp);
    }
  }
  return criadas;
}

const carregarTurmas = () => db().prepare("SELECT * FROM turmas ORDER BY nome").all()
  .map((r) => Object.assign(json(r.dados, {}), { id: r.id, nome: r.nome, ativa: !!r.ativa }));
function gravarTurma(t) {
  const existente = db().prepare("SELECT criado_em FROM turmas WHERE id = ?").get(t.id);
  db().prepare(`INSERT INTO turmas (id, nome, ativa, dados, criado_em, atualizado_em) VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET nome = excluded.nome, ativa = excluded.ativa, dados = excluded.dados, atualizado_em = excluded.atualizado_em`)
    .run(t.id, t.nome, t.ativa ? 1 : 0, JSON.stringify(t), existente ? existente.criado_em : agora(), agora());
}

function lerConfig(chave, padrao) {
  const r = db().prepare("SELECT valor FROM configuracoes WHERE chave = ?").get(chave);
  return r ? json(r.valor, padrao) : padrao;
}
function gravarConfig(chave, valor) {
  db().prepare("INSERT INTO configuracoes (chave, valor) VALUES (?, ?) ON CONFLICT(chave) DO UPDATE SET valor = excluded.valor")
    .run(chave, JSON.stringify(valor));
}

/* situação do acesso de cada aluno ao portal (só para quem gerencia acessos) */
function carregarAcessos() {
  const saida = {};
  for (const u of db().prepare("SELECT * FROM usuarios WHERE perfil = 'Aluno'").all()) {
    saida[u.aluno_id] = { login: u.login, ativo: !!u.ativo, ultimoLogin: u.ultimo_login || "", deveTrocarSenha: !!u.deve_trocar_senha };
  }
  return saida;
}

function todosOsDados(usuario) {
  const financeiro = seg.pode(usuario, "financeiro") ? { mensalidades: carregarMensalidades(), despesas: carregarDespesas() } : {};
  const acessos = seg.pode(usuario, "acessoAlunos") ? { acessos: carregarAcessos() } : {};
  return {
    ...financeiro, ...acessos,
    alunos: carregarAlunos(),
    treinos: db().prepare("SELECT dados FROM treinos ORDER BY criado_em").all().map((r) => json(r.dados, null)).filter(Boolean),
    aulas: carregarAulas(),
    turmas: carregarTurmas(),
    banco: db().prepare("SELECT dados FROM banco_itens").all().map((r) => json(r.dados, null)).filter(Boolean),
    config: lerConfig("ct", { nomeCt: "CT Manager", cidade: "", telefone: "" }),
    graduacoes: lerConfig("graduacoes", null),
  };
}

/* garante número de matrícula único (login do aluno): quem não tem, ou repete, recebe o próximo */
function numerarAlunos(alunos) {
  let maior = alunos.reduce((m, a) => Math.max(m, Number(a.numero) || 0), 0);
  const usados = new Set();
  alunos.forEach((a) => { if (!a.numero || usados.has(a.numero)) a.numero = ++maior; usados.add(a.numero); });
}

/* altera dados: transação + versão + log */
function alterar(usuario, acao, detalhe, fn) {
  const r = banco.transacao(() => {
    const x = fn();
    banco.incrementarVersao();
    banco.log(usuario && usuario.login, acao, detalhe);
    return x;
  });
  return r;
}

function exigir(usuario, permissao) {
  if (!seg.pode(usuario, permissao)) throw new ErroHttp(403, "Seu perfil não tem permissão para esta ação.");
}

/* ================================================================== CSV */
function csv(linhas) {
  const esc = (v) => {
    const s = v === null || v === undefined ? "" : String(v);
    return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return "\uFEFF" + linhas.map((l) => l.map(esc).join(";")).join("\r\n");
}
const numBr = (n) => (n === null || n === undefined ? "" : String(n).replace(".", ","));

function exportarCsv(tipo) {
  const alunos = carregarAlunos();
  const nome = new Map(alunos.map((a) => [a.id, a.nome]));
  if (tipo === "alunos") {
    return csv([["Nome", "Apelido", "Situação", "Nível", "Graduação", "Nascimento", "Sexo", "Telefone", "E-mail", "Matrícula", "Objetivo", "Treinos/semana", "Peso", "Altura"],
      ...alunos.map((a) => [a.nome, a.apelido, a.status, ["", "Básico", "Intermediário", "Avançado", "Atleta"][a.nivel], a.graduacao, a.nascimento,
        a.sexo, a.telefone, a.email, a.matricula, a.objetivo, a.treinosSemana, numBr(a.peso), numBr(a.altura)])]);
  }
  if (tipo === "avaliacoes") {
    return csv([["Aluno", "Data", "Peso (kg)", "Cintura (cm)", "% gordura", "Observações"],
      ...db().prepare("SELECT * FROM avaliacoes ORDER BY aluno_id, data").all()
        .map((v) => [nome.get(v.aluno_id), v.data, numBr(v.peso), numBr(v.cintura), numBr(v.gordura), v.obs])]);
  }
  if (tipo === "presencas") {
    const rot = { P: "Presente", F: "Falta", J: "Falta justificada" };
    return csv([["Data", "Horário", "Turma", "Tipo de aula", "Aluno", "Presença"],
      ...db().prepare(`SELECT a.data, a.horario, a.turma, a.tipo, p.aluno_id, p.status FROM presencas p JOIN aulas a ON a.id = p.aula_id
        ORDER BY a.data, a.horario`).all().map((r) => [r.data, r.horario, r.turma, r.tipo, nome.get(r.aluno_id), rot[r.status]])]);
  }
  throw new ErroHttp(404, "Exportação desconhecida.");
}

/* ================================================================== backup */
function backupAutomatico(motivo = "auto") {
  const carimbo = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  const destino = path.join(config.PASTA_BACKUPS, `pfc-${motivo}-${carimbo}.db`);
  banco.copiarPara(destino);
  // mantém os 30 backups automáticos mais recentes
  const autos = fs.readdirSync(config.PASTA_BACKUPS).filter((f) => f.startsWith("pfc-auto-") && f.endsWith(".db")).sort();
  autos.slice(0, Math.max(0, autos.length - 30)).forEach((f) => fs.unlinkSync(path.join(config.PASTA_BACKUPS, f)));
  return destino;
}

function restaurar(usuario, dados) {
  if (!dados || dados.app !== "pfc-web" || !Array.isArray(dados.alunos)) throw new ErroHttp(400, "Arquivo de backup inválido.");
  const alunos = dados.alunos.map(val.aluno);
  numerarAlunos(alunos);
  const aulas = (dados.aulas || []).map(val.aula);
  const treinos = (dados.treinos || []).map(val.treino);
  const itens = (dados.banco || []).map(val.itemBanco);
  const ct = dados.config ? val.configCt(dados.config) : null;
  const grad = dados.graduacoes ? val.sistemaGraduacao(dados.graduacoes) : null;
  const mensalidades = (dados.mensalidades || []).map(val.mensalidade);
  const turmas = (dados.turmas || []).map(val.turma);
  const despesas = (dados.despesas || []).map(val.despesa);
  const seguranca = backupAutomatico("antes-restauracao");
  alterar(usuario, "Backup restaurado", `${alunos.length} alunos, ${aulas.length} aulas`, () => {
    for (const t of ["presencas", "aulas", "treinos", "avaliacoes", "exames", "mensalidades", "despesas", "alunos", "banco_itens", "turmas"]) db().exec(`DELETE FROM ${t}`);
    turmas.forEach(gravarTurma); alunos.forEach(gravarAluno); aulas.forEach(gravarAula); treinos.forEach(gravarTreino); itens.forEach(gravarItemBanco);
    mensalidades.forEach(gravarMensalidade); despesas.forEach(gravarDespesa);
    if (ct) gravarConfig("ct", ct);
    if (grad) gravarConfig("graduacoes", grad);
  });
  return { alunos: alunos.length, aulas: aulas.length, treinos: treinos.length, itens: itens.length, mensalidades: mensalidades.length, copiaAnterior: path.basename(seguranca) };
}

/* ================================================================== rotas */
/* cada rota: [método, padrão, handler(ctx), { publica, permissao }] */
const rotas = [];
const rota = (metodo, padrao, handler, opcoes = {}) => rotas.push({ metodo, padrao, handler, opcoes });

// ---------------------------------------------------------- sessão
rota("POST", /^\/api\/login$/, ({ corpo, req, definirCookie }) => {
  const digitado = String(corpo.login || "").trim().toLowerCase(), senha = String(corpo.senha || "");
  // aluno entra com o número da matrícula ("12", "0012" e "012" são o mesmo)
  const numerico = /^\d{1,9}$/.test(digitado);
  const login = numerico ? String(parseInt(digitado, 10)) : digitado;
  const chave = `${req.socket.remoteAddress}|${login}`;
  if (seg.loginBloqueado(chave)) throw new ErroHttp(429, "Muitas tentativas. Aguarde 15 minutos e tente novamente.");
  let u = db().prepare("SELECT * FROM usuarios WHERE login = ?").get(login);
  if (!u && numerico) u = seg.contaPorMatricula(Number(login));   // primeiro acesso do aluno: a conta é criada agora
  let ok = !!u && !!u.ativo && seg.verificarSenha(senha, u.senha_hash);
  // enquanto o aluno usa a senha inicial, aceita maiúsculas/minúsculas ("Maria123" = "maria123")
  if (!ok && u && u.ativo && u.perfil === perm.PERFIL_ALUNO && u.deve_trocar_senha && senha.toLowerCase() !== senha) ok = seg.verificarSenha(senha.toLowerCase(), u.senha_hash);
  if (!u) seg.verificarSenha(senha, seg.HASH_FALSO);   // gasta o mesmo tempo, para não revelar quais logins existem
  if (!ok) {
    seg.registrarFalha(chave);
    if (u) banco.log(u.login, "Login recusado", `senha incorreta ou conta desativada (${req.socket.remoteAddress})`);
    throw new ErroHttp(401, numerico ? "Matrícula ou senha incorretos." : "Usuário ou senha incorretos.");
  }
  if (u.perfil === perm.PERFIL_ALUNO) {
    const al = db().prepare("SELECT status FROM alunos WHERE id = ?").get(u.aluno_id);
    if (!al || al.status === "Inativo") throw new ErroHttp(403, "Seu acesso está desativado. Procure a recepção do CT.");
  }
  seg.limparFalhas(chave);
  db().prepare("UPDATE usuarios SET ultimo_login = ? WHERE id = ?").run(agora(), u.id);
  banco.log(u.login, "Login");
  definirCookie(config.MODO_DEMO ? require("./demo").criarSessaoAssinada(u.id) : seg.criarSessao(u.id, req.socket.remoteAddress));
  return { usuario: seg.usuarioPublico(u) };
}, { publica: true });

rota("POST", /^\/api\/logout$/, ({ token, limparCookie }) => { seg.encerrarSessao(token); limparCookie(); return { ok: true }; }, { publica: true });

rota("GET", /^\/api\/eu$/, ({ usuario }) => ({ usuario: seg.usuarioPublico(usuario) }), { aluno: true });

rota("POST", /^\/api\/senha$/, ({ usuario, corpo, token }) => {
  const atual = String(corpo.atual || "");
  const confere = seg.verificarSenha(atual, usuario.senha_hash)
    || (usuario.perfil === perm.PERFIL_ALUNO && usuario.deve_trocar_senha && seg.verificarSenha(atual.toLowerCase(), usuario.senha_hash));
  if (!confere) throw new ErroHttp(400, "Senha atual incorreta.");
  const erro = seg.validarNovaSenha(corpo.nova, { perfil: usuario.perfil, login: usuario.login, nome: usuario.nome });
  if (erro) throw new ErroHttp(400, erro);
  if (corpo.nova === atual) throw new ErroHttp(400, "A nova senha deve ser diferente da atual.");
  db().prepare("UPDATE usuarios SET senha_hash = ?, deve_trocar_senha = 0 WHERE id = ?").run(seg.hashSenha(corpo.nova), usuario.id);
  seg.encerrarSessoesDoUsuario(usuario.id, token);
  banco.log(usuario.login, "Senha alterada");
  return { ok: true };
}, { aluno: true });

// ---------------------------------------------------------- dados
rota("GET", /^\/api\/versao$/, () => ({ versao: banco.versao() }));
rota("GET", /^\/api\/dados$/, ({ usuario }) => ({ ...todosOsDados(usuario), versao: banco.versao(), usuario: seg.usuarioPublico(usuario) }));

// ---------------------------------------------------------- financeiro
rota("POST", /^\/api\/financeiro\/gerar$/, ({ usuario }) => {
  let criadas = 0;
  banco.transacao(() => { criadas = gerarMensalidades(); if (criadas) { banco.incrementarVersao(); banco.log(usuario.login, "Mensalidades geradas", `${criadas}`); } });
  return { ok: true, criadas, versao: banco.versao() };
}, { permissao: "financeiro" });

rota("PUT", /^\/api\/mensalidades\/([\w-]+)$/, ({ usuario, corpo, params }) => {
  const m = val.mensalidade({ ...corpo, id: params[0] });
  alterar(usuario, m.status === "paga" ? "Pagamento registrado" : "Mensalidade salva", `${m.alunoId} ${m.competencia} ${m.status}`, () => gravarMensalidade(m));
  return { ok: true, versao: banco.versao() };
}, { permissao: "financeiro" });

rota("DELETE", /^\/api\/mensalidades\/([\w-]+)$/, ({ usuario, params }) => {
  alterar(usuario, "Mensalidade excluída", params[0], () => db().prepare("DELETE FROM mensalidades WHERE id = ?").run(params[0]));
  return { ok: true, versao: banco.versao() };
}, { permissao: "financeiro" });

rota("PUT", /^\/api\/despesas\/([\w-]+)$/, ({ usuario, corpo, params }) => {
  const d = val.despesa({ ...corpo, id: params[0] });
  alterar(usuario, "Despesa salva", `${d.descricao} ${d.valor}`, () => gravarDespesa(d));
  return { ok: true, versao: banco.versao() };
}, { permissao: "financeiro" });

rota("DELETE", /^\/api\/despesas\/([\w-]+)$/, ({ usuario, params }) => {
  alterar(usuario, "Despesa excluída", params[0], () => db().prepare("DELETE FROM despesas WHERE id = ?").run(params[0]));
  return { ok: true, versao: banco.versao() };
}, { permissao: "financeiro" });

rota("PUT", /^\/api\/alunos\/([\w-]+)$/, ({ usuario, corpo, params }) => {
  const a = val.aluno({ ...corpo, id: params[0] });
  const atual = db().prepare("SELECT status, dados FROM alunos WHERE id = ?").get(a.id);
  // pausa é controlada só pelas rotas de pausar/retomar (elas ajustam as cobranças); aqui o servidor mantém o que já está salvo
  if (atual) {
    const d = json(atual.dados, {});
    if (atual.status === "Pausado" && a.status !== "Pausado") throw new ErroHttp(400, "Esta matrícula está pausada. Use “Retomar matrícula” na ficha do aluno.");
    if (atual.status !== "Pausado" && a.status === "Pausado") throw new ErroHttp(400, "Para pausar, use “Pausar matrícula” na ficha do aluno.");
    a.pausa = d.pausa || null; a.pausas = d.pausas || [];
    if (a.mensalidade && d.mensalidade && d.mensalidade.apartirDe) a.mensalidade.apartirDe = d.mensalidade.apartirDe;
    if (a.mensalidade && d.mensalidade && atual.status === "Pausado") { a.mensalidade.dia = d.mensalidade.dia; }
  } else {
    if (a.status === "Pausado") throw new ErroHttp(400, "Cadastre o aluno como ativo e depois pause a matrícula.");
    a.pausa = null; a.pausas = [];
  }
  // número da matrícula (login do aluno no portal): único; se vier vazio o servidor atribui o próximo
  const proximoNumero = () => (db().prepare("SELECT MAX(numero) AS m FROM alunos").get().m || 0) + 1;
  if (a.numero) {
    const outro = db().prepare("SELECT nome FROM alunos WHERE numero = ? AND id <> ?").get(a.numero, a.id);
    // cadastro novo que escolheu o mesmo número de outro aparelho: o servidor dá o próximo livre em vez de recusar
    if (outro && !atual) a.numero = proximoNumero();
    else if (outro) throw new ErroHttp(409, `A matrícula nº ${a.numero} já pertence a ${outro.nome}.`);
  } else a.numero = proximoNumero();
  alterar(usuario, "Aluno salvo", a.nome, () => {
    gravarAluno(a);
    const conta = seg.contaDoAluno(a.id);   // mantém o login/nome do portal acompanhando o cadastro
    if (conta && (conta.login !== String(a.numero) || conta.nome !== a.nome)) {
      try { db().prepare("UPDATE usuarios SET login = ?, nome = ? WHERE id = ?").run(String(a.numero), a.nome, conta.id); }
      catch (e) { throw new ErroHttp(409, `O número ${a.numero} já está em uso como login de outro usuário.`); }
    }
  });
  return { ok: true, numero: a.numero, versao: banco.versao() };
}, { permissao: "alunos.editar" });

// ---------------------------------------------------------- pausa de matrícula
const linhaAluno = (id) => db().prepare("SELECT * FROM alunos WHERE id = ?").get(id);
function gravarEstadoAluno(id, status, dados) {
  db().prepare("UPDATE alunos SET status = ?, dados = ?, atualizado_em = ? WHERE id = ?").run(status, JSON.stringify(dados), agora(), id);
}

rota("POST", /^\/api\/alunos\/([\w-]+)\/pausar$/, ({ usuario, corpo, params }) => {
  const r = linhaAluno(params[0]);
  if (!r) throw new ErroHttp(404, "Aluno não encontrado.");
  if (r.status === "Inativo") throw new ErroHttp(400, "Aluno inativo não pode ser pausado.");
  if (r.status === "Pausado") throw new ErroHttp(409, "A matrícula já está pausada.");
  const inicio = val.data(corpo.inicio || val.hoje(), "Início da pausa", true);
  if (inicio > val.hoje()) throw new ErroHttp(400, "O início da pausa não pode ser no futuro.");
  const previsao = val.data(corpo.previsao, "Previsão de retorno");
  if (previsao && previsao < inicio) throw new ErroHttp(400, "A previsão de retorno não pode ser antes do início.");
  const pausa = { inicio, motivo: val.texto(corpo.motivo, 60, "Motivo", true), obs: val.texto(corpo.obs, 300, "Observação"), previsao };
  alterar(usuario, "Matrícula pausada", `${r.nome} desde ${inicio} (${pausa.motivo})`, () => {
    gerarMensalidades(r.id, inicio.slice(0, 7));   // fecha o que já venceu até o mês da pausa; depois disso não há cobrança
    const d = json(r.dados, {});
    d.pausa = pausa;
    gravarEstadoAluno(r.id, "Pausado", d);
  });
  return { ok: true, versao: banco.versao() };
}, { permissao: "pausas" });

rota("POST", /^\/api\/alunos\/([\w-]+)\/retomar$/, ({ usuario, corpo, params }) => {
  const r = linhaAluno(params[0]);
  if (!r) throw new ErroHttp(404, "Aluno não encontrado.");
  const d = json(r.dados, {});
  if (r.status !== "Pausado" || !d.pausa) throw new ErroHttp(409, "A matrícula não está pausada.");
  const retorno = val.data(corpo.retorno || val.hoje(), "Data de retorno", true);
  if (retorno > val.hoje()) throw new ErroHttp(400, "A data de retorno não pode ser no futuro.");
  if (retorno < d.pausa.inicio) throw new ErroHttp(400, "O retorno não pode ser antes do início da pausa.");
  let plano;
  alterar(usuario, "Matrícula retomada", `${r.nome} em ${retorno}`, () => {
    const aluno = { ...d, id: r.id };
    const lista = carregarMensalidades().filter((m) => m.alunoId === r.id);
    plano = Pausa.planoRetomada({ aluno, mensalidades: lista, inicio: d.pausa.inicio, retorno });
    if (plano.cobranca && aluno.mensalidade) {
      const up = db().prepare("UPDATE mensalidades SET vencimento = ?, competencia = ?, atualizado_em = ? WHERE id = ?");
      plano.alteracoes.slice().reverse().forEach((x) => up.run(x.para.vencimento, x.para.competencia, agora(), x.id));   // do último para o primeiro: não repete competência
      if (plano.novoDia) { d.mensalidade.dia = plano.novoDia; d.mensalidade.apartirDe = plano.apartirDe; }
    }
    d.pausas = (d.pausas || []).concat([{ id: `p${Date.now().toString(36)}`, inicio: d.pausa.inicio, fim: retorno, dias: plano.dias, motivo: d.pausa.motivo,
      obs: d.pausa.obs || "", proximoVencimento: plano.proximoVencimento || "" }]);
    d.pausa = null;
    gravarEstadoAluno(r.id, "Ativo", d);
  });
  return { ok: true, plano, versao: banco.versao() };
}, { permissao: "pausas" });

// pausa lançada por engano: volta ao normal sem mexer nas cobranças
rota("DELETE", /^\/api\/alunos\/([\w-]+)\/pausa$/, ({ usuario, params }) => {
  const r = linhaAluno(params[0]);
  if (!r) throw new ErroHttp(404, "Aluno não encontrado.");
  if (r.status !== "Pausado") throw new ErroHttp(409, "A matrícula não está pausada.");
  alterar(usuario, "Pausa cancelada", r.nome, () => { const d = json(r.dados, {}); d.pausa = null; gravarEstadoAluno(r.id, "Ativo", d); });
  return { ok: true, versao: banco.versao() };
}, { permissao: "pausas" });

// ---------------------------------------------------------- acesso do aluno ao portal
rota("POST", /^\/api\/alunos\/([\w-]+)\/acesso\/senha$/, ({ usuario, params }) => {
  const r = linhaAluno(params[0]);
  if (!r) throw new ErroHttp(404, "Aluno não encontrado.");
  const aluno = { id: r.id, nome: r.nome, numero: r.numero, status: r.status };
  if (!aluno.numero) throw new ErroHttp(400, "O aluno precisa ter número de matrícula.");
  const conta = seg.redefinirSenhaAluno(aluno);
  if (!conta) throw new ErroHttp(409, "Não foi possível criar o acesso: o número da matrícula já é usado como login de outro usuário.");
  banco.log(usuario.login, "Senha do aluno redefinida", r.nome);
  return { ok: true, login: conta.login, senhaInicial: seg.senhaPadraoAluno(r.nome) };
}, { permissao: "acessoAlunos" });

rota("PUT", /^\/api\/alunos\/([\w-]+)\/acesso$/, ({ usuario, corpo, params }) => {
  const r = linhaAluno(params[0]);
  if (!r) throw new ErroHttp(404, "Aluno não encontrado.");
  const ativo = !!corpo.ativo;
  const conta = seg.contaDoAluno(r.id) || seg.criarContaAluno({ id: r.id, nome: r.nome, numero: r.numero });
  if (!conta) throw new ErroHttp(409, "Não foi possível criar o acesso: o número da matrícula já é usado como login de outro usuário.");
  db().prepare("UPDATE usuarios SET ativo = ? WHERE id = ?").run(ativo ? 1 : 0, conta.id);
  if (!ativo) seg.encerrarSessoesDoUsuario(conta.id);
  banco.log(usuario.login, ativo ? "Acesso do aluno ativado" : "Acesso do aluno desativado", r.nome);
  return { ok: true };
}, { permissao: "acessoAlunos" });

// ---------------------------------------------------------- portal do aluno (só os dados do próprio aluno)
function dadosDoPortal(usuario) {
  const a = carregarAlunos(usuario.aluno_id)[0];
  if (!a) throw new ErroHttp(404, "Cadastro do aluno não encontrado.");
  // tira o que é de uso interno da equipe (observações, saúde, contato de emergência, documento, plano alimentar, notas das avaliações técnicas)
  const proprio = { ...a, obs: "", saude: {}, emergencia: {}, documento: "", plano: null, avaliacoesTecnicas: [], telefone: a.telefone, email: a.email,
    avaliacoes: a.avaliacoes.map((v) => ({ ...v, obs: "" })), exames: a.exames.map((e) => ({ ...e, obs: "" })) };
  if (proprio.mensalidade) proprio.mensalidade = { ...proprio.mensalidade, obs: "" };
  const aulas = db().prepare(`SELECT a.*, p.status AS meu FROM presencas p JOIN aulas a ON a.id = p.aula_id WHERE p.aluno_id = ? ORDER BY a.data, a.horario`).all(a.id)
    .map((r) => ({ id: r.id, data: r.data, horario: r.horario || "", turma: r.turma || "", turmaId: r.turma_id || "", tipo: r.tipo || "", treinoId: "", obs: "",
      presencas: { [a.id]: r.meu } }));
  const ct = lerConfig("ct", { nomeCt: "CT Manager", cidade: "", telefone: "" });
  return {
    alunos: [proprio], aulas, treinos: [], mensalidades: carregarMensalidades().filter((m) => m.alunoId === a.id).map((m) => ({ ...m, obs: "" })),
    despesas: [], turmas: carregarTurmas().filter((t) => (a.turmas || []).includes(t.id)).map((t) => ({ ...t, obs: "" })),
    banco: db().prepare("SELECT dados FROM banco_itens WHERE colecao = 'golpe'").all().map((r) => json(r.dados, null)).filter(Boolean),
    config: { nomeCt: ct.nomeCt, cidade: ct.cidade, telefone: ct.telefone, endereco: ct.endereco, chavePix: ct.chavePix },
    graduacoes: lerConfig("graduacoes", null), versao: banco.versao(), usuario: seg.usuarioPublico(usuario),
  };
}
rota("GET", /^\/api\/portal$/, ({ usuario }) => {
  if (usuario.perfil !== perm.PERFIL_ALUNO) throw new ErroHttp(403, "Área exclusiva dos alunos.");
  return dadosDoPortal(usuario);
}, { aluno: true });

rota("DELETE", /^\/api\/alunos\/([\w-]+)$/, ({ usuario, params }) => {
  const r = db().prepare("SELECT nome FROM alunos WHERE id = ?").get(params[0]);
  if (!r) throw new ErroHttp(404, "Aluno não encontrado.");
  alterar(usuario, "Aluno excluído", r.nome, () => db().prepare("DELETE FROM alunos WHERE id = ?").run(params[0]));
  return { ok: true, versao: banco.versao() };
}, { permissao: "alunos.excluir" });

rota("PUT", /^\/api\/aulas\/([\w-]+)$/, ({ usuario, corpo, params }) => {
  const a = val.aula({ ...corpo, id: params[0] });
  alterar(usuario, "Chamada salva", `${a.data} ${a.turma}`, () => gravarAula(a));
  return { ok: true, versao: banco.versao() };
}, { permissao: "aulas" });

rota("DELETE", /^\/api\/aulas\/([\w-]+)$/, ({ usuario, params }) => {
  alterar(usuario, "Aula excluída", params[0], () => db().prepare("DELETE FROM aulas WHERE id = ?").run(params[0]));
  return { ok: true, versao: banco.versao() };
}, { permissao: "aulas" });

rota("PUT", /^\/api\/turmas\/([\w-]+)$/, ({ usuario, corpo, params }) => {
  const t = val.turma({ ...corpo, id: params[0] });
  alterar(usuario, "Turma salva", t.nome, () => gravarTurma(t));
  return { ok: true, versao: banco.versao() };
}, { permissao: "turmas" });

rota("DELETE", /^\/api\/turmas\/([\w-]+)$/, ({ usuario, params }) => {
  const t = db().prepare("SELECT nome FROM turmas WHERE id = ?").get(params[0]);
  if (!t) throw new ErroHttp(404, "Turma não encontrada.");
  alterar(usuario, "Turma excluída", t.nome, () => {
    db().prepare("DELETE FROM turmas WHERE id = ?").run(params[0]);
    db().prepare("UPDATE aulas SET turma_id = NULL WHERE turma_id = ?").run(params[0]);   // o histórico de aulas é mantido
    for (const r of db().prepare("SELECT id, dados FROM alunos").all()) {
      const a = json(r.dados, {});
      if ((a.turmas || []).includes(params[0])) {
        a.turmas = a.turmas.filter((x) => x !== params[0]);
        db().prepare("UPDATE alunos SET dados = ? WHERE id = ?").run(JSON.stringify(a), r.id);
      }
    }
  });
  return { ok: true, versao: banco.versao() };
}, { permissao: "turmas" });

rota("PUT", /^\/api\/treinos\/([\w-]+)$/, ({ usuario, corpo, params }) => {
  const t = val.treino({ ...corpo, id: params[0] });
  alterar(usuario, "Treino salvo", t.titulo, () => gravarTreino(t));
  return { ok: true, versao: banco.versao() };
}, { permissao: "treinos" });

rota("DELETE", /^\/api\/treinos\/([\w-]+)$/, ({ usuario, params }) => {
  alterar(usuario, "Treino excluído", params[0], () => db().prepare("DELETE FROM treinos WHERE id = ?").run(params[0]));
  return { ok: true, versao: banco.versao() };
}, { permissao: "treinos" });

rota("PUT", /^\/api\/banco\/([\w-]+)$/, ({ usuario, corpo, params }) => {
  const i = val.itemBanco({ ...corpo, id: params[0] });
  alterar(usuario, "Item do banco salvo", i.nome, () => gravarItemBanco(i));
  return { ok: true, versao: banco.versao() };
}, { permissao: "banco" });

rota("DELETE", /^\/api\/banco\/([\w-]+)$/, ({ usuario, params }) => {
  alterar(usuario, "Item do banco excluído", params[0], () => db().prepare("DELETE FROM banco_itens WHERE id = ?").run(params[0]));
  return { ok: true, versao: banco.versao() };
}, { permissao: "banco" });

rota("PUT", /^\/api\/config\/ct$/, ({ usuario, corpo }) => {
  const c = val.configCt(corpo);
  alterar(usuario, "Dados do CT alterados", c.nomeCt, () => gravarConfig("ct", c));
  return { ok: true, versao: banco.versao() };
}, { permissao: "config" });

rota("PUT", /^\/api\/config\/graduacoes$/, ({ usuario, corpo }) => {
  const g = val.sistemaGraduacao(corpo);
  alterar(usuario, "Sistema de graduação alterado", `${g.lista.length} graduações`, () => gravarConfig("graduacoes", g));
  return { ok: true, versao: banco.versao() };
}, { permissao: "graduacoes" });

// ---------------------------------------------------------- exportações e backup
rota("GET", /^\/api\/exportar\/mensalidades\.csv$/, ({ usuario }) => {
  banco.log(usuario.login, "Exportação CSV", "mensalidades");
  const nome = new Map(carregarAlunos().map((a) => [a.id, a.nome]));
  const st = { aberta: "Em aberto", paga: "Paga", isenta: "Isenta", cancelada: "Cancelada" };
  const conteudo = csv([["Aluno", "Competência", "Vencimento", "Valor", "Desconto", "Situação", "Pago em", "Valor pago", "Forma", "Observação"],
    ...carregarMensalidades().map((m) => [nome.get(m.alunoId), m.competencia, m.vencimento, numBr(m.valor), numBr(m.desconto), st[m.status], m.pagoEm,
      numBr(m.valorPago), m.forma, m.obs])]);
  return { arquivo: { nome: `mensalidades-${val.hoje()}.csv`, tipo: "text/csv; charset=utf-8", conteudo } };
}, { permissao: "financeiro" });

rota("GET", /^\/api\/exportar\/(alunos|avaliacoes|presencas)\.csv$/, ({ params, usuario }) => {
  banco.log(usuario.login, "Exportação CSV", params[0]);
  return { arquivo: { nome: `${params[0]}-${val.hoje()}.csv`, tipo: "text/csv; charset=utf-8", conteudo: exportarCsv(params[0]) } };
});

rota("GET", /^\/api\/backup$/, ({ usuario }) => {
  banco.log(usuario.login, "Backup baixado");
  const dados = { app: "pfc-web", versao: 3, exportadoEm: agora(), ...todosOsDados(usuario) };
  return { arquivo: { nome: `backup-pfc-${val.hoje()}.json`, tipo: "application/json", conteudo: JSON.stringify(dados, null, 1) } };
}, { permissao: "backup" });

rota("POST", /^\/api\/backup\/restaurar$/, ({ usuario, corpo }) => ({ ok: true, ...restaurar(usuario, corpo) }), { permissao: "backup", limite: 30 * 1024 * 1024 });

rota("POST", /^\/api\/backup\/agora$/, ({ usuario }) => {
  const arq = backupAutomatico("manual");
  banco.log(usuario.login, "Backup do banco criado", path.basename(arq));
  return { ok: true, arquivo: path.basename(arq) };
}, { permissao: "backup" });

rota("GET", /^\/api\/logs$/, () => ({ logs: db().prepare("SELECT * FROM logs ORDER BY id DESC LIMIT 300").all() }), { permissao: "logs" });

// ---------------------------------------------------------- usuários (equipe; as contas dos alunos ficam na ficha de cada aluno)
const contarAdminsAtivos = (exceto) => db().prepare("SELECT COUNT(*) AS n FROM usuarios WHERE perfil = 'Administrador' AND ativo = 1 AND id <> ?").get(exceto).n;
const usuarioDaEquipe = (id) => db().prepare("SELECT * FROM usuarios WHERE id = ? AND perfil <> 'Aluno'").get(id);

rota("GET", /^\/api\/usuarios$/, () => {
  const sessoes = new Map(db().prepare("SELECT usuario_id, COUNT(*) AS n FROM sessoes WHERE expira_em > ? GROUP BY usuario_id").all(agora()).map((r) => [r.usuario_id, r.n]));
  return {
    usuarios: db().prepare("SELECT * FROM usuarios WHERE perfil <> 'Aluno' ORDER BY nome").all().map((u) => ({ ...seg.usuarioPublico(u), sessoes: sessoes.get(u.id) || 0, criadoEm: u.criado_em })),
    catalogo: perm.CATALOGO, perfis: perm.PERFIS,
  };
}, { permissao: "usuarios" });

rota("POST", /^\/api\/usuarios$/, ({ usuario, corpo }) => {
  const u = val.usuario(corpo, true);
  const erro = seg.validarNovaSenha(u.senha, { perfil: u.perfil, login: u.login });
  if (erro) throw new ErroHttp(400, erro);
  if (db().prepare("SELECT 1 FROM usuarios WHERE login = ?").get(u.login)) throw new ErroHttp(409, "Já existe um usuário com este login.");
  alterar(usuario, "Usuário criado", `${u.login} (${u.perfil})`, () => db().prepare(
    "INSERT INTO usuarios (nome, login, senha_hash, perfil, ativo, deve_trocar_senha, permissoes_extra) VALUES (?, ?, ?, ?, ?, 1, ?)")
    .run(u.nome, u.login, seg.hashSenha(u.senha), u.perfil, u.ativo ? 1 : 0, JSON.stringify(u.extras)));
  return { ok: true };
}, { permissao: "usuarios" });

rota("PUT", /^\/api\/usuarios\/(\d+)$/, ({ usuario, corpo, params }) => {
  const idU = Number(params[0]);
  const atual = usuarioDaEquipe(idU);
  if (!atual) throw new ErroHttp(404, "Usuário não encontrado.");
  const u = val.usuario(corpo, false);
  if (db().prepare("SELECT 1 FROM usuarios WHERE login = ? AND id <> ?").get(u.login, idU)) throw new ErroHttp(409, "Já existe um usuário com este login.");
  const deixaDeSerAdmin = atual.perfil === "Administrador" && (u.perfil !== "Administrador" || !u.ativo);
  if (deixaDeSerAdmin && contarAdminsAtivos(idU) === 0) throw new ErroHttp(400, "É preciso manter pelo menos um administrador ativo.");
  if (idU === usuario.id && !u.ativo) throw new ErroHttp(400, "Você não pode desativar o seu próprio usuário.");
  if (idU === usuario.id && u.perfil !== usuario.perfil) throw new ErroHttp(400, "Você não pode alterar o seu próprio perfil.");
  const mudouAcesso = atual.perfil !== u.perfil || JSON.stringify(perm.lerExtras(atual.permissoes_extra)) !== JSON.stringify(u.extras);
  alterar(usuario, "Usuário alterado", `${u.login} (${u.perfil})${mudouAcesso ? " — permissões alteradas" : ""}`, () => {
    db().prepare("UPDATE usuarios SET nome = ?, login = ?, perfil = ?, ativo = ?, permissoes_extra = ? WHERE id = ?")
      .run(u.nome, u.login, u.perfil, u.ativo ? 1 : 0, JSON.stringify(u.extras), idU);
    if (!u.ativo || mudouAcesso) seg.encerrarSessoesDoUsuario(idU);   // a pessoa entra de novo já com as permissões novas
  });
  return { ok: true };
}, { permissao: "usuarios" });

rota("POST", /^\/api\/usuarios\/(\d+)\/senha$/, ({ usuario, corpo, params }) => {
  const idU = Number(params[0]);
  const alvo = usuarioDaEquipe(idU);
  if (!alvo) throw new ErroHttp(404, "Usuário não encontrado.");
  const erro = seg.validarNovaSenha(corpo.senha, { perfil: alvo.perfil, login: alvo.login });
  if (erro) throw new ErroHttp(400, erro);
  alterar(usuario, "Senha redefinida", alvo.login, () => {
    db().prepare("UPDATE usuarios SET senha_hash = ?, deve_trocar_senha = 1 WHERE id = ?").run(seg.hashSenha(corpo.senha), idU);
    seg.encerrarSessoesDoUsuario(idU);
  });
  return { ok: true };
}, { permissao: "usuarios" });

rota("POST", /^\/api\/usuarios\/(\d+)\/encerrar-sessoes$/, ({ usuario, params }) => {
  const idU = Number(params[0]);
  const alvo = usuarioDaEquipe(idU);
  if (!alvo) throw new ErroHttp(404, "Usuário não encontrado.");
  if (idU === usuario.id) throw new ErroHttp(400, "Para sair da sua própria conta, use o botão Sair.");
  banco.log(usuario.login, "Sessões encerradas", alvo.login);
  seg.encerrarSessoesDoUsuario(idU);
  return { ok: true };
}, { permissao: "usuarios" });

rota("DELETE", /^\/api\/usuarios\/(\d+)$/, ({ usuario, params }) => {
  const idU = Number(params[0]);
  if (idU === usuario.id) throw new ErroHttp(400, "Você não pode excluir o seu próprio usuário.");
  const alvo = usuarioDaEquipe(idU);
  if (!alvo) throw new ErroHttp(404, "Usuário não encontrado.");
  if (alvo.perfil === "Administrador" && contarAdminsAtivos(idU) === 0) throw new ErroHttp(400, "É preciso manter pelo menos um administrador ativo.");
  alterar(usuario, "Usuário excluído", alvo.login, () => db().prepare("DELETE FROM usuarios WHERE id = ?").run(idU));
  return { ok: true };
}, { permissao: "usuarios" });

// ---------------------------------------------------------- modo demonstração: contas para entrada rápida na tela de login
rota("GET", /^\/api\/demo$/, () => {
  if (!config.MODO_DEMO) return { demo: false };
  const demo = require("./demo");
  const alunos = [1, 4, 12].map((n) => db().prepare("SELECT nome, status, numero FROM alunos WHERE numero = ?").get(n)).filter(Boolean)
    .map((a) => ({ rotulo: `Aluno — ${a.nome}${a.status === "Pausado" ? " (matrícula pausada)" : ""}`, login: String(a.numero), senha: seg.senhaPadraoAluno(a.nome),
      descricao: `Portal do aluno: login pela matrícula nº ${a.numero}, senha “${seg.senhaPadraoAluno(a.nome)}”` }));
  return { demo: true, contas: demo.CONTAS.concat(alunos) };
}, { publica: true });

module.exports = { rotas, ErroHttp, backupAutomatico, exigir, repositorio: { gravarAluno, gravarAula, gravarTurma, gravarConfig, gravarMensalidade, gravarDespesa, gerarMensalidades, carregarMensalidades } };
