"use strict";
/* =========================================================================
   MODO DEMONSTRAÇÃO (MODO_DEMO=1)
   - o banco fica só na memória e é preenchido com dados 100% fictícios a cada inicialização;
   - nada é gravado em disco; ao reiniciar, tudo volta ao estado inicial;
   - as sessões são assinadas (cookie), então funcionam mesmo em hospedagem sem estado (ex.: Vercel).
   ========================================================================= */
const crypto = require("node:crypto");
const banco = require("./banco");
const config = require("./config");
const seg = require("./seguranca");
const perm = require("./permissoes");
const Grad = require("../public/js/graduacao.js");

/* contas de demonstração (login → senha). Os alunos entram com o nº da matrícula e "primeiro nome + 123". */
const CONTAS = [
  { rotulo: "Administrador", login: "admin", senha: "demo1234", descricao: "Acesso total: financeiro, usuários, configurações" },
  { rotulo: "Professor", login: "professor", senha: "demo1234", descricao: "Alunos, aulas, treinos, graduações e turmas" },
  { rotulo: "Recepção", login: "recepcao", senha: "demo1234", descricao: "Cadastros, pausas, turmas e financeiro" },
  { rotulo: "Instrutor", login: "instrutor", senha: "demo1234", descricao: "Chamada, treinos e cadastro de alunos" },
];

/* ---- números repetíveis (mesma demonstração toda vez) */
function sorteio(semente) {
  let s = semente >>> 0;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const somar = (d, n) => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 12); return x; };

/* nome, graduação (1-10), meses de matrícula, frequência, turmas, mensalidade, situação */
const ALUNOS = [
  ["Rafael Monteiro", "M", 1992, 5, 26, 0.92, ["t1", "t3"], 180, 10, "ok", "Condicionamento", 74, 1.78],
  ["Camila Duarte", "F", 1996, 4, 14, 0.88, ["t1", "t2"], 150, 5, "ok", "Emagrecer", 63, 1.65],
  ["Bruno Albuquerque", "M", 1988, 8, 40, 0.8, ["t3", "t1"], 180, 15, "ok", "Competir", 82, 1.82],
  ["Larissa Nogueira", "F", 2001, 3, 10, 0.95, ["t2"], 150, 10, "ok", "Defesa pessoal", 58, 1.62],
  ["Thiago Prado", "M", 1999, 2, 6, 0.7, ["t1"], 150, 20, "atraso", "Condicionamento", 77, 1.75],
  ["Fernanda Lacerda", "F", 1985, 6, 30, 0.85, ["t2", "t1"], 150, 5, "ok", "Saúde", 66, 1.68],
  ["Gustavo Ribeiro", "M", 2006, 1, 3, 0.9, ["t1"], 120, 10, "ok", "Aprender a lutar", 61, 1.7],
  ["Aline Cavalcante", "F", 1994, 2, 8, 0.6, ["t2"], 150, 15, "ok", "Emagrecer", 71, 1.6],
  ["Diego Fontana", "M", 1990, 7, 34, 0.78, ["t3"], 180, 10, "ok", "Competir", 79, 1.8],
  ["Patrícia Moura", "F", 1982, 1, 2, 0.75, ["t2"], 150, 25, "ok", "Saúde", 69, 1.63],
  ["Lucas Teixeira", "M", 2008, 1, 5, 0.83, ["t1"], 120, 5, "ok", "Aprender a lutar", 56, 1.68],
  ["Marina Sales", "F", 1998, 3, 12, 0.9, ["t1", "t2"], 150, 10, "pausa", "Condicionamento", 60, 1.66],
  ["Eduardo Vasconcelos", "M", 1987, 4, 18, 0.72, ["t3", "t1"], 180, 20, "atraso", "Condicionamento", 88, 1.84],
  ["Júlia Ramos", "F", 2003, 2, 7, 0.82, ["t2"], 0, 10, "bolsa", "Defesa pessoal", 55, 1.58],
  ["Henrique Barros", "M", 1993, 3, 15, 0.4, ["t1"], 150, 10, "inativo", "Emagrecer", 90, 1.77],
  ["Beatriz Campos", "F", 2000, 5, 22, 0.93, ["t3", "t2"], 150, 15, "ok", "Competir", 59, 1.64],
];

const TURMAS = [
  { id: "t1", nome: "Muay Thai — Noite", nivel: 0, professor: "Mestre Sandro", local: "Tatame principal", capacidade: 25, tipo: "Técnico", cor: "#1F4E9C", obs: "",
    horarios: [{ dia: 1, inicio: "19:00", fim: "20:30" }, { dia: 3, inicio: "19:00", fim: "20:30" }, { dia: 5, inicio: "19:00", fim: "20:30" }] },
  { id: "t2", nome: "Condicionamento — Manhã", nivel: 0, professor: "Prof. Marcela", local: "Tatame principal", capacidade: 20, tipo: "Condicionamento", cor: "#1E8E5A", obs: "",
    horarios: [{ dia: 2, inicio: "07:00", fim: "08:00" }, { dia: 4, inicio: "07:00", fim: "08:00" }] },
  { id: "t3", nome: "Equipe de competição", nivel: 3, professor: "Mestre Sandro", local: "Tatame principal", capacidade: 12, tipo: "Sparring", cor: "#C8102E", obs: "Somente alunos liberados pelo professor.",
    horarios: [{ dia: 2, inicio: "20:00", fim: "21:30" }, { dia: 4, inicio: "20:00", fim: "21:30" }, { dia: 6, inicio: "09:00", fim: "10:30" }] },
];

const DESPESAS = [["Aluguel do espaço", "Aluguel", 2800], ["Energia elétrica", "Energia", 460], ["Água", "Água", 120], ["Internet", "Internet", 130], ["Reposição de luvas e aparadores", "Equipamentos", 540], ["Material de limpeza", "Limpeza", 95]];

function semear(api) {
  const rnd = sorteio(2026);
  const hoje = new Date(); hoje.setHours(12, 0, 0, 0);
  const hojeIso = iso(hoje);
  const sistema = Grad.SISTEMA_PADRAO;
  const { gravarAluno, gravarAula, gravarTurma, gravarConfig, gravarMensalidade, gravarDespesa, gerarMensalidades, carregarMensalidades } = api;
  const lote = (fn) => banco.transacao(fn);

  lote(() => {
    gravarConfig("ct", { nomeCt: "CT Demonstração", cidade: "Cidade Exemplo – UF", telefone: "(11) 90000-0000", endereco: "Rua Exemplo, 123 — Centro",
      chavePix: "pix@ctdemonstracao.exemplo", whatsapp: "11900000000" });
    TURMAS.forEach(gravarTurma);

    const lista = ALUNOS.map((x, i) => {
      const [nome, sexo, nasc, grad, meses, freq, turmas, valor, dia, sit, objetivo, peso, altura] = x;
      const id = `demo-a${String(i + 1).padStart(2, "0")}`;
      const g = sistema[grad - 1], seguinte = sistema[grad] || null;
      const matricula = iso(somar(hoje, -Math.round(meses * 30.4)));
      const habilidades = {};
      sistema.slice(0, grad).forEach((gr) => gr.tecnicas.forEach((t) => { habilidades[t] = 3; }));
      if (seguinte) seguinte.tecnicas.forEach((t) => { habilidades[t] = rnd() < 0.55 ? 3 : rnd() < 0.6 ? 2 : 1; });
      const nivel = grad <= 2 ? 1 : grad <= 5 ? 2 : grad <= 8 ? 3 : 4;
      const dataGrad = iso(somar(hoje, -Math.round(30 + rnd() * 120)));
      const a = {
        id, numero: i + 1, nome, apelido: nome.split(" ")[0], sexo: sexo === "M" ? "Masculino" : "Feminino", nascimento: `${nasc}-${String(1 + (i * 5) % 12).padStart(2, "0")}-${String(3 + (i * 7) % 25).padStart(2, "0")}`,
        telefone: `(11) 9${String(1000 + i * 37).padStart(4, "0")}-${String(2000 + i * 53).padStart(4, "0")}`, email: `${nome.split(" ")[0].toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")}@exemplo.com`,
        matricula, status: sit === "inativo" ? "Inativo" : "Ativo", nivel, graduacaoId: g.id, graduacao: g.nome, dataGraduacao: dataGrad,
        objetivo, treinosSemana: turmas.length >= 2 ? 3 : 2, peso, altura, restricoes: [], alergias: "", saude: { liberacao: "", parq: true, condicoes: "", lesoes: "", medicacao: "" },
        emergencia: { nome: "Contato de exemplo", parentesco: "Familiar", telefone: "(11) 90000-1111" }, obs: "", tecnicas: {}, habilidades, avaliacoesTecnicas: [],
        sparring: { liberado: grad >= 4 }, plano: null, documento: "", turmas, aulasAnteriores: meses > 12 ? 40 : 0, tipoSanguineo: ["O+", "A+", "B+", "O-"][i % 4], foto: "",
        mensalidade: sit === "bolsa" ? { valor: 0, dia, inicio: matricula.slice(0, 7), isento: true } : { valor, dia, inicio: matricula.slice(0, 7), isento: false },
        pausa: null, pausas: [], criadoEm: `${matricula}T12:00:00.000Z`,
      };
      // avaliações físicas: uma a cada ~5 semanas, com evolução leve
      const n = Math.min(4, 1 + Math.floor(meses / 2));
      a.avaliacoes = Array.from({ length: n }, (_, k) => {
        const dias = (n - 1 - k) * 36 + 3;
        const queda = objetivo === "Emagrecer" ? (n - 1 - k) * 1.2 : (n - 1 - k) * 0.3;
        return { id: `${id}-v${k + 1}`, data: iso(somar(hoje, -dias)), peso: Math.round((peso + queda) * 10) / 10, cintura: Math.round((78 + (n - 1 - k) * 0.8 + i % 5) * 10) / 10,
          gordura: Math.round((20 + (n - 1 - k) * 0.6 + (i % 4)) * 10) / 10, altura, obs: "", medidas: {} };
      });
      // histórico de exames de graduação
      a.exames = grad > 1 ? [{ id: `${id}-e1`, data: dataGrad, graduacaoId: g.id, graduacaoNome: g.nome, resultado: "Aprovado", professor: "Mestre Sandro", obs: "" }] : [];
      if (sit === "pausa") {
        a.status = "Pausado";
        a.pausa = { inicio: iso(somar(hoje, -12)), motivo: "Viagem", obs: "Intercâmbio de curta duração", previsao: iso(somar(hoje, 20)) };
        a.pausas = [{ id: "p-demo-1", inicio: iso(somar(hoje, -150)), fim: iso(somar(hoje, -128)), dias: 22, motivo: "Doença ou lesão", obs: "Recuperação de entorse no tornozelo", proximoVencimento: iso(somar(hoje, -100)) }];
      }
      return { a, freq, sit };
    });
    lista.forEach(({ a }) => gravarAluno(a));

    // mensalidades: gera o histórico e marca pagamentos (alguns alunos ficam em atraso de propósito)
    gerarMensalidades();
    const pausado = lista.find((x) => x.sit === "pausa");
    if (pausado) gerarMensalidades(pausado.a.id, iso(somar(hoje, -12)).slice(0, 7));
    const mesAtual = hojeIso.slice(0, 7), formas = ["Pix", "Pix", "Pix", "Dinheiro", "Cartão de débito", "Cartão de crédito"];
    const situacao = new Map(lista.map((x) => [x.a.id, x.sit])), numeros = new Map(lista.map((x) => [x.a.id, x.a.numero]));
    carregarMensalidades().forEach((m) => {
      const sit = situacao.get(m.alunoId);
      let pagar = false;
      if (sit === "atraso") pagar = m.competencia < iso(somar(hoje, -75)).slice(0, 7);          // deve os últimos meses
      else if (m.competencia < mesAtual) pagar = true;
      else if (m.vencimento <= hojeIso) pagar = ![3, 8].includes(numeros.get(m.alunoId));      // mês atual: quase todos pagaram (2 em atraso para mostrar o financeiro)
      else pagar = rnd() < 0.3;                                                                  // ainda não venceu: alguns pagam adiantado
      if (!pagar) return;
      const pagoEm = iso(somar(new Date(m.vencimento + "T12:00:00"), -Math.floor(rnd() * 4)));
      gravarMensalidade({ ...m, status: "paga", pagoEm: pagoEm > hojeIso ? hojeIso : pagoEm, valorPago: m.valor - m.desconto, forma: formas[Math.floor(rnd() * formas.length)] });
    });

    // despesas dos últimos 3 meses
    for (let k = 0; k < 3; k++) {
      DESPESAS.forEach(([descricao, categoria, valor], j) => {
        const d = somar(hoje, -(k * 30 + 3 + j * 2));
        if (j >= 4 && k === 2) return;
        gravarDespesa({ id: `demo-d${k}${j}`, data: iso(d), descricao, categoria, valor: valor + (k === 1 ? 20 : 0), obs: "" });
      });
    }

    // aulas dos últimos ~3 meses, com presenças coerentes com a frequência de cada aluno
    let contador = 0;
    for (let off = -190; off <= 0; off++) {
      const dia = somar(hoje, off), dow = dia.getDay(), dataIso = iso(dia);
      TURMAS.forEach((t) => {
        t.horarios.filter((h) => h.dia === dow).forEach((h) => {
          if (off === 0 && h.inicio > new Date().toTimeString().slice(0, 5)) return;   // aula de hoje que ainda não começou
          const presencas = {};
          lista.forEach(({ a, freq, sit }) => {
            if (!a.turmas.includes(t.id) || dataIso < a.matricula) return;
            if (sit === "inativo" && dataIso > iso(somar(hoje, -45))) return;
            if (a.pausa && dataIso >= a.pausa.inicio) return;
            const r = rnd();
            presencas[a.id] = r < freq ? "P" : r < freq + (1 - freq) * 0.3 ? "J" : "F";
          });
          if (!Object.keys(presencas).length) return;
          gravarAula({ id: `demo-au${++contador}`, data: dataIso, horario: h.inicio, turma: t.nome, turmaId: t.id, tipo: t.tipo, treinoId: "", obs: "", presencas });
        });
      });
    }
    // usuários da equipe (hash leve: é só demonstração, e isso deixa a inicialização instantânea)
    const ins = banco.obter().prepare(`INSERT INTO usuarios (id, nome, login, senha_hash, perfil, ativo, deve_trocar_senha) VALUES (?, ?, ?, ?, ?, 1, 0)`);
    const nomes = { admin: "Administrador (demo)", professor: "Mestre Sandro", recepcao: "Recepção (demo)", instrutor: "Instrutor (demo)" };
    const perfis = { admin: "Administrador", professor: "Professor", recepcao: "Recepção", instrutor: "Instrutor" };
    CONTAS.forEach((c, i) => ins.run(i + 1, nomes[c.login], c.login, seg.hashSenha(c.senha, 1024), perfis[c.login]));
    // contas dos alunos: login = nº da matrícula, senha = primeiro nome + 123
    const insAl = banco.obter().prepare(`INSERT INTO usuarios (id, nome, login, senha_hash, perfil, ativo, deve_trocar_senha, aluno_id) VALUES (?, ?, ?, ?, 'Aluno', 1, 0, ?)`);
    lista.forEach(({ a, sit }, i) => { if (sit !== "inativo") insAl.run(100 + i, a.nome, String(a.numero), seg.hashSenha(seg.senhaPadraoAluno(a.nome), 1024), a.id); });
    banco.incrementarVersao();
  });
  return { alunos: ALUNOS.length };
}

/* ------------------------------------------------------------------ sessão assinada (sem estado no servidor) */
const SEGREDO = crypto.createHash("sha256").update(process.env.DEMO_SEGREDO || "ct-manager-demonstracao").digest();
const assinar = (texto) => crypto.createHmac("sha256", SEGREDO).update(texto).digest("base64url");

function criarSessaoAssinada(usuarioId) {
  const expira = Math.floor(Date.now() / 1000) + config.SESSAO_DIAS * 86400;
  const corpo = `d1.${usuarioId}.${expira}`;
  return `${corpo}.${assinar(corpo)}`;
}

function usuarioDaSessaoAssinada(token) {
  const p = String(token || "").split(".");
  if (p.length !== 4 || p[0] !== "d1") return null;
  const corpo = p.slice(0, 3).join(".");
  const esperado = Buffer.from(assinar(corpo)), recebido = Buffer.from(p[3]);
  if (esperado.length !== recebido.length || !crypto.timingSafeEqual(esperado, recebido)) return null;
  if (Number(p[2]) < Date.now() / 1000) return null;
  const u = banco.obter().prepare("SELECT * FROM usuarios WHERE id = ?").get(Number(p[1]));
  return u && u.ativo ? u : null;
}

/* ------------------------------------------------------------------ o que não funciona na demonstração */
const BLOQUEADAS = [
  ["GET", /^\/api\/backup$/], ["POST", /^\/api\/backup\//],
  ["PUT", /^\/api\/usuarios\//], ["DELETE", /^\/api\/usuarios\//], ["POST", /^\/api\/usuarios\/\d+\//],
  ["POST", /^\/api\/senha$/], ["POST", /^\/api\/alunos\/[\w-]+\/acesso\/senha$/], ["PUT", /^\/api\/alunos\/[\w-]+\/acesso$/],
];
const bloqueada = (metodo, caminho) => BLOQUEADAS.some(([m, r]) => m === metodo && r.test(caminho));

let semeado = false;
function preparar(api) {
  if (semeado) return;
  banco.abrir(":memory:");
  semear(api);
  semeado = true;
}
function reiniciarParaTeste() { semeado = false; }

module.exports = { CONTAS, semear, preparar, reiniciarParaTeste, criarSessaoAssinada, usuarioDaSessaoAssinada, bloqueada };
