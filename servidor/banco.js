"use strict";
/* Banco de dados SQLite (node:sqlite, nativo do Node 22+): esquema, migrações e utilidades */
const fs = require("node:fs");
const path = require("node:path");
const { DatabaseSync } = require("node:sqlite");
const config = require("./config");

const MIGRACOES = [
  `CREATE TABLE usuarios (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     nome TEXT NOT NULL,
     login TEXT NOT NULL UNIQUE COLLATE NOCASE,
     senha_hash TEXT NOT NULL,
     perfil TEXT NOT NULL CHECK (perfil IN ('Administrador','Professor','Instrutor')),
     ativo INTEGER NOT NULL DEFAULT 1,
     deve_trocar_senha INTEGER NOT NULL DEFAULT 0,
     ultimo_login TEXT,
     criado_em TEXT NOT NULL DEFAULT (datetime('now'))
   );
   CREATE TABLE sessoes (
     token_hash TEXT PRIMARY KEY,
     usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
     expira_em TEXT NOT NULL
   );
   CREATE TABLE alunos (
     id TEXT PRIMARY KEY,
     nome TEXT NOT NULL,
     status TEXT NOT NULL DEFAULT 'Ativo',
     nivel INTEGER NOT NULL DEFAULT 1,
     dados TEXT NOT NULL,
     criado_em TEXT NOT NULL,
     atualizado_em TEXT NOT NULL
   );
   CREATE INDEX idx_alunos_nome ON alunos(nome);
   CREATE TABLE avaliacoes (
     id TEXT PRIMARY KEY,
     aluno_id TEXT NOT NULL REFERENCES alunos(id) ON DELETE CASCADE,
     data TEXT NOT NULL,
     peso REAL, cintura REAL, gordura REAL,
     obs TEXT
   );
   CREATE INDEX idx_avaliacoes_aluno ON avaliacoes(aluno_id, data);
   CREATE TABLE exames (
     id TEXT PRIMARY KEY,
     aluno_id TEXT NOT NULL REFERENCES alunos(id) ON DELETE CASCADE,
     data TEXT NOT NULL,
     graduacao_id TEXT,
     graduacao_nome TEXT NOT NULL,
     resultado TEXT NOT NULL,
     professor TEXT,
     obs TEXT
   );
   CREATE INDEX idx_exames_aluno ON exames(aluno_id, data);
   CREATE TABLE aulas (
     id TEXT PRIMARY KEY,
     data TEXT NOT NULL,
     horario TEXT, turma TEXT, tipo TEXT, treino_id TEXT, obs TEXT,
     criado_em TEXT NOT NULL,
     atualizado_em TEXT NOT NULL
   );
   CREATE INDEX idx_aulas_data ON aulas(data);
   CREATE TABLE presencas (
     aula_id TEXT NOT NULL REFERENCES aulas(id) ON DELETE CASCADE,
     aluno_id TEXT NOT NULL REFERENCES alunos(id) ON DELETE CASCADE,
     status TEXT NOT NULL CHECK (status IN ('P','F','J')),
     PRIMARY KEY (aula_id, aluno_id)
   );
   CREATE INDEX idx_presencas_aluno ON presencas(aluno_id);
   CREATE TABLE treinos (
     id TEXT PRIMARY KEY,
     aluno_id TEXT REFERENCES alunos(id) ON DELETE CASCADE,
     dados TEXT NOT NULL,
     criado_em TEXT NOT NULL
   );
   CREATE TABLE banco_itens (
     id TEXT PRIMARY KEY,
     colecao TEXT NOT NULL CHECK (colecao IN ('golpe','alongamento','aquecimento')),
     dados TEXT NOT NULL
   );
   CREATE TABLE configuracoes (chave TEXT PRIMARY KEY, valor TEXT NOT NULL);
   CREATE TABLE logs (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     data TEXT NOT NULL DEFAULT (datetime('now')),
     usuario TEXT, acao TEXT NOT NULL, detalhe TEXT
   );
   CREATE TABLE controle (chave TEXT PRIMARY KEY, valor INTEGER NOT NULL);
   INSERT INTO controle VALUES ('versao', 1);`,

  // 2 — medidas corporais completas, mensalidades e despesas
  `ALTER TABLE avaliacoes ADD COLUMN medidas TEXT;
   CREATE TABLE mensalidades (
     id TEXT PRIMARY KEY,
     aluno_id TEXT NOT NULL REFERENCES alunos(id) ON DELETE CASCADE,
     competencia TEXT NOT NULL,
     vencimento TEXT NOT NULL,
     valor REAL NOT NULL,
     desconto REAL NOT NULL DEFAULT 0,
     status TEXT NOT NULL CHECK (status IN ('aberta','paga','isenta','cancelada')),
     pago_em TEXT, valor_pago REAL, forma TEXT, obs TEXT,
     criado_em TEXT NOT NULL, atualizado_em TEXT NOT NULL,
     UNIQUE (aluno_id, competencia)
   );
   CREATE INDEX idx_mensalidades_venc ON mensalidades(vencimento);
   CREATE TABLE despesas (
     id TEXT PRIMARY KEY, data TEXT NOT NULL, descricao TEXT NOT NULL, categoria TEXT,
     valor REAL NOT NULL, obs TEXT, criado_em TEXT NOT NULL
   );`,

  // 3 — novo sistema de faixas (sem roxa e marrom); técnicas antigas viram habilidades do checklist
  (d) => {
    const { SISTEMA_PADRAO } = require("../public/js/graduacao.js");
    const cfg = d.prepare("SELECT valor FROM configuracoes WHERE chave = 'graduacoes'").get();
    const antigo = cfg && /Roxa|Marrom/.test(cfg.valor);
    if (antigo) d.prepare("UPDATE configuracoes SET valor = ? WHERE chave = 'graduacoes'").run(JSON.stringify({ lista: SISTEMA_PADRAO }));
    const mapa = { gr8: "gr8", gr9: "gr8", gr10: "gr8", gr11: "gr8", gr12: "gr8", gr13: "gr9", gr14: "gr10" };
    const nomes = Object.fromEntries(SISTEMA_PADRAO.map((g) => [g.id, g.nome]));
    for (const r of d.prepare("SELECT id, dados FROM alunos").all()) {
      const a = JSON.parse(r.dados);
      if ((antigo || !cfg) && mapa[a.graduacaoId]) { a.graduacaoId = mapa[a.graduacaoId]; a.graduacao = nomes[a.graduacaoId]; }
      if (a.tecnicas && !a.habilidades) {
        a.habilidades = {};
        for (const [k, v] of Object.entries(a.tecnicas)) a.habilidades[k] = v === "A" ? 3 : 2;
      }
      d.prepare("UPDATE alunos SET dados = ? WHERE id = ?").run(JSON.stringify(a), r.id);
    }
  },

  // 4 — turmas, cronograma e vínculo da aula com a turma
  `CREATE TABLE turmas (
     id TEXT PRIMARY KEY, nome TEXT NOT NULL, ativa INTEGER NOT NULL DEFAULT 1,
     dados TEXT NOT NULL, criado_em TEXT NOT NULL, atualizado_em TEXT NOT NULL
   );
   ALTER TABLE aulas ADD COLUMN turma_id TEXT;
   CREATE INDEX idx_aulas_turma ON aulas(turma_id, data);`,

  // 5 — alunos já cadastrados numa faixa recebem as aulas creditadas (soma das faixas até a atual)
  (d) => {
    const { SISTEMA_PADRAO } = require("../public/js/graduacao.js");
    const cfg = d.prepare("SELECT valor FROM configuracoes WHERE chave = 'graduacoes'").get();
    const lista = ((cfg && JSON.parse(cfg.valor).lista) || SISTEMA_PADRAO).slice().sort((a, b) => a.ordem - b.ordem);
    for (const r of d.prepare("SELECT id, dados FROM alunos").all()) {
      const a = JSON.parse(r.dados);
      if (a.aulasAnteriores) continue;
      let i = lista.findIndex((g) => g.id === a.graduacaoId);
      if (i < 0 && a.graduacao) i = lista.findIndex((g) => g.nome === a.graduacao);
      if (i <= 0) continue;
      a.aulasAnteriores = lista.slice(0, i + 1).reduce((s, g) => s + (Number(g.aulasMin) || 0), 0);
      d.prepare("UPDATE alunos SET dados = ? WHERE id = ?").run(JSON.stringify(a), r.id);
    }
  },

  // 6 — número de matrícula único (login do aluno), novos perfis (Recepção e Aluno), permissões por usuário e sessões com origem
  (d) => {
    // quem não tem número recebe o próximo; números repetidos são renumerados (vale o do cadastro mais antigo)
    const alunos = d.prepare("SELECT id, dados FROM alunos ORDER BY criado_em, id").all().map((r) => ({ id: r.id, a: JSON.parse(r.dados) }));
    let maior = alunos.reduce((m, o) => Math.max(m, Number(o.a.numero) || 0), 0);
    const usados = new Set();
    for (const o of alunos) {
      const n = Number(o.a.numero) || 0;
      if (!n || usados.has(n)) { o.a.numero = ++maior; d.prepare("UPDATE alunos SET dados = ? WHERE id = ?").run(JSON.stringify(o.a), o.id); }
      usados.add(Number(o.a.numero));
    }
    d.exec(`ALTER TABLE alunos ADD COLUMN numero INTEGER GENERATED ALWAYS AS (json_extract(dados, '$.numero')) VIRTUAL;
      CREATE UNIQUE INDEX idx_alunos_numero ON alunos(numero) WHERE numero IS NOT NULL;`);
    d.exec(`CREATE TABLE usuarios_novo (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        nome TEXT NOT NULL,
        login TEXT NOT NULL UNIQUE COLLATE NOCASE,
        senha_hash TEXT NOT NULL,
        perfil TEXT NOT NULL CHECK (perfil IN ('Administrador','Professor','Instrutor','Recepção','Aluno')),
        ativo INTEGER NOT NULL DEFAULT 1,
        deve_trocar_senha INTEGER NOT NULL DEFAULT 0,
        ultimo_login TEXT,
        criado_em TEXT NOT NULL DEFAULT (datetime('now')),
        aluno_id TEXT REFERENCES alunos(id) ON DELETE CASCADE,
        permissoes_extra TEXT
      );
      INSERT INTO usuarios_novo (id, nome, login, senha_hash, perfil, ativo, deve_trocar_senha, ultimo_login, criado_em)
        SELECT id, nome, login, senha_hash, perfil, ativo, deve_trocar_senha, ultimo_login, criado_em FROM usuarios;
      DROP TABLE usuarios;
      ALTER TABLE usuarios_novo RENAME TO usuarios;
      CREATE UNIQUE INDEX idx_usuarios_aluno ON usuarios(aluno_id) WHERE aluno_id IS NOT NULL;
      ALTER TABLE sessoes ADD COLUMN criado_em TEXT;
      ALTER TABLE sessoes ADD COLUMN ip TEXT;`);
  },
];

let db = null;

function abrir(arquivo = config.BANCO) {
  if (arquivo !== ":memory:") fs.mkdirSync(path.dirname(arquivo), { recursive: true });
  db = new DatabaseSync(arquivo);
  db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;");
  db.exec("CREATE TABLE IF NOT EXISTS migracoes (numero INTEGER PRIMARY KEY, aplicada_em TEXT NOT NULL DEFAULT (datetime('now')))");
  const feitas = new Set(db.prepare("SELECT numero FROM migracoes").all().map((r) => r.numero));
  MIGRACOES.forEach((sql, i) => {
    if (feitas.has(i + 1)) return;
    transacao(() => {
      if (typeof sql === "function") sql(db); else db.exec(sql);
      db.prepare("INSERT INTO migracoes (numero) VALUES (?)").run(i + 1);
    });
  });
  return db;
}

function obter() {
  if (!db) throw new Error("Banco de dados não aberto.");
  return db;
}

function fechar() { if (db) { db.close(); db = null; } }

/* executa fn dentro de uma transação (rollback em caso de erro) */
function transacao(fn) {
  db.exec("BEGIN IMMEDIATE");
  try { const r = fn(); db.exec("COMMIT"); return r; }
  catch (e) { try { db.exec("ROLLBACK"); } catch (_) { /* já revertida */ } throw e; }
}

/* contador de versão: muda a cada alteração para os navegadores saberem quando recarregar */
function versao() { return obter().prepare("SELECT valor FROM controle WHERE chave = 'versao'").get().valor; }
function incrementarVersao() { obter().prepare("UPDATE controle SET valor = valor + 1 WHERE chave = 'versao'").run(); }

function log(usuario, acao, detalhe = "") {
  obter().prepare("INSERT INTO logs (usuario, acao, detalhe) VALUES (?, ?, ?)").run(usuario || null, acao, String(detalhe).slice(0, 500));
}

/* cópia consistente do banco (VACUUM INTO) */
function copiarPara(destino) {
  fs.mkdirSync(path.dirname(destino), { recursive: true });
  if (fs.existsSync(destino)) fs.unlinkSync(destino);
  obter().prepare("VACUUM INTO ?").run(destino);
  return destino;
}

module.exports = { abrir, obter, fechar, transacao, versao, incrementarVersao, log, copiarPara };
