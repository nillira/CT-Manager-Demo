"use strict";
/* Validação e normalização dos dados recebidos pela API (nunca confiar no navegador) */
const permissoes = require("./permissoes");
class ErroValidacao extends Error {
  constructor(msg) { super(msg); this.status = 400; }
}
const falhar = (msg) => { throw new ErroValidacao(msg); };

const ID = /^[A-Za-z0-9_-]{1,64}$/;
const DATA = /^\d{4}-\d{2}-\d{2}$/;

function id(v, campo = "id") { if (typeof v !== "string" || !ID.test(v)) falhar(`${campo} inválido.`); return v; }
function texto(v, max, campo, obrigatorio = false) {
  if (v === undefined || v === null || v === "") { if (obrigatorio) falhar(`${campo} é obrigatório.`); return ""; }
  if (typeof v !== "string" && typeof v !== "number") falhar(`${campo} inválido.`);
  const s = String(v).trim();
  if (obrigatorio && !s) falhar(`${campo} é obrigatório.`);
  if (s.length > max) falhar(`${campo} excede ${max} caracteres.`);
  return s;
}
function data(v, campo, obrigatorio = false) {
  if (!v) { if (obrigatorio) falhar(`${campo} é obrigatória.`); return ""; }
  if (typeof v !== "string" || !DATA.test(v) || isNaN(new Date(v + "T12:00:00"))) falhar(`${campo} inválida.`);
  return v;
}
function numero(v, min, max, campo) {
  if (v === undefined || v === null || v === "") return null;
  const n = Number(v);
  if (!Number.isFinite(n) || n < min || n > max) falhar(`${campo} deve estar entre ${min} e ${max}.`);
  return n;
}
function umDe(v, opcoes, campo, padrao) {
  if (v === undefined || v === null || v === "") return padrao;
  if (!opcoes.includes(v)) falhar(`${campo} inválido.`);
  return v;
}
function lista(v, max, campo) {
  if (v === undefined || v === null) return [];
  if (!Array.isArray(v)) falhar(`${campo} deve ser uma lista.`);
  if (v.length > max) falhar(`${campo}: máximo de ${max} itens.`);
  return v;
}
function objetoJson(v, maxBytes, campo) {
  if (v === undefined || v === null) return null;
  if (typeof v !== "object" || Array.isArray(v)) falhar(`${campo} inválido.`);
  if (JSON.stringify(v).length > maxBytes) falhar(`${campo} muito grande.`);
  return v;
}
function hoje() { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; }
function naoFutura(v, campo) { if (v && v > hoje()) falhar(`${campo} não pode ser no futuro.`); return v; }

/* ------------------------------------------------------------------ entidades */
function pausaAtual(v) {
  if (v === undefined || v === null || v === "") return null;
  const o = objetoJson(v, 1500, "Pausa");
  return { inicio: data(o.inicio, "Início da pausa", true), motivo: texto(o.motivo, 60, "Motivo da pausa"), obs: texto(o.obs, 300, "Observação da pausa"),
    previsao: data(o.previsao, "Previsão de retorno") };
}
function pausaEncerrada(v) {
  const o = objetoJson(v, 1500, "Pausa") || {};
  return { id: id(o.id, "Pausa"), inicio: data(o.inicio, "Início da pausa", true), fim: data(o.fim, "Fim da pausa", true),
    dias: numero(o.dias, 0, 5000, "Dias de pausa") || 0, motivo: texto(o.motivo, 60, "Motivo da pausa"), obs: texto(o.obs, 300, "Observação da pausa"),
    proximoVencimento: data(o.proximoVencimento, "Próximo vencimento") };
}

function aluno(b) {
  const a = {
    id: id(b.id), nome: texto(b.nome, 120, "Nome", true), apelido: texto(b.apelido, 60, "Apelido"),
    nascimento: naoFutura(data(b.nascimento, "Data de nascimento"), "Data de nascimento"),
    sexo: umDe(b.sexo, ["Masculino", "Feminino", "Outro", "Prefiro não informar"], "Sexo", ""),
    telefone: texto(b.telefone, 20, "Telefone"), email: texto(b.email, 120, "E-mail"),
    matricula: data(b.matricula, "Data de matrícula"), status: umDe(b.status, ["Ativo", "Inativo", "Pausado"], "Situação", "Ativo"),
    nivel: numero(b.nivel, 1, 4, "Nível") || 1, graduacaoId: b.graduacaoId ? id(b.graduacaoId, "Graduação") : "",
    graduacao: texto(b.graduacao, 80, "Graduação"), dataGraduacao: data(b.dataGraduacao, "Data da graduação"),
    objetivo: texto(b.objetivo, 40, "Objetivo"), treinosSemana: numero(b.treinosSemana, 0, 14, "Treinos por semana"),
    peso: numero(b.peso, 20, 300, "Peso"), altura: numero(b.altura, 0.8, 2.5, "Altura"),
    restricoes: lista(b.restricoes, 10, "Restrições").map((r) => texto(r, 20, "Restrição")),
    alergias: texto(b.alergias, 200, "Alergias"),
    saude: objetoJson(b.saude, 4000, "Saúde") || {}, emergencia: objetoJson(b.emergencia, 1000, "Contato de emergência") || {},
    obs: texto(b.obs, 2000, "Observações"),
    tecnicas: objetoJson(b.tecnicas, 8000, "Técnicas") || {}, plano: objetoJson(b.plano, 60000, "Plano alimentar"),
    habilidades: objetoJson(b.habilidades, 8000, "Habilidades") || {},
    avaliacoesTecnicas: lista(b.avaliacoesTecnicas, 300, "Avaliações técnicas").map((t) => objetoJson(t, 12000, "Avaliação técnica")),
    sparring: objetoJson(b.sparring, 500, "Sparring") || { liberado: false },
    mensalidade: objetoJson(b.mensalidade, 500, "Mensalidade") || null,
    pausa: pausaAtual(b.pausa), pausas: lista(b.pausas, 100, "Pausas").map(pausaEncerrada),
    numero: numero(b.numero, 1, 999999, "Número de matrícula"), documento: texto(b.documento, 20, "Documento"),
    turmas: lista(b.turmas, 12, "Turmas").map((t) => id(t, "Turma")),
    aulasAnteriores: numero(b.aulasAnteriores, 0, 5000, "Aulas anteriores (crédito)") || 0,
    tipoSanguineo: umDe(b.tipoSanguineo, ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"], "Tipo sanguíneo", ""),
    foto: b.foto ? (typeof b.foto === "string" && b.foto.length < 250000 && /^data:image\/(jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(b.foto) ? b.foto : falhar("Foto inválida ou muito grande.")) : "",
    criadoEm: typeof b.criadoEm === "string" ? b.criadoEm.slice(0, 30) : new Date().toISOString(),
  };
  if (a.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(a.email)) falhar("E-mail inválido.");
  for (const [k, v] of Object.entries(a.tecnicas)) { id(k, "Técnica"); if (!["A", "D"].includes(v)) falhar("Status de técnica inválido."); }
  for (const [k, v] of Object.entries(a.habilidades)) { id(k, "Habilidade"); if (![1, 2, 3].includes(v)) falhar("Nota de habilidade inválida."); }
  if (a.mensalidade) {
    const p = a.mensalidade;
    a.mensalidade = { valor: numero(p.valor, 0, 10000, "Valor da mensalidade") || 0, dia: numero(p.dia, 1, 28, "Dia de vencimento") || 10,
      inicio: p.inicio ? (/^\d{4}-\d{2}$/.test(p.inicio) ? p.inicio : falhar("Início da cobrança inválido.")) : "",
      apartirDe: p.apartirDe ? (/^\d{4}-\d{2}$/.test(p.apartirDe) ? p.apartirDe : falhar("Retomada da cobrança inválida.")) : "", isento: !!p.isento, obs: texto(p.obs, 120, "Observação da mensalidade") };
  }
  a.avaliacoes = lista(b.avaliacoes, 600, "Avaliações").map((v) => ({
    id: id(v.id, "Avaliação"), data: naoFutura(data(v.data, "Data da avaliação", true), "Data da avaliação"),
    peso: numero(v.peso, 20, 300, "Peso"), cintura: numero(v.cintura, 30, 250, "Cintura"), gordura: numero(v.gordura, 2, 70, "% de gordura"),
    altura: numero(v.altura, 0.8, 2.5, "Altura"), obs: texto(v.obs, 300, "Observação da avaliação"),
    medidas: Object.fromEntries(Object.entries(objetoJson(v.medidas, 2000, "Medidas") || {})
      .filter(([k]) => MEDIDAS.includes(k)).map(([k, x]) => [k, numero(x, 10, 250, "Medida")]).filter(([, x]) => x !== null)),
  }));
  a.exames = lista(b.exames, 200, "Exames").map((e) => ({
    id: id(e.id, "Exame"), data: naoFutura(data(e.data, "Data do exame", true), "Data do exame"),
    graduacaoId: e.graduacaoId ? id(e.graduacaoId, "Graduação do exame") : "", graduacaoNome: texto(e.graduacaoNome, 80, "Graduação do exame", true),
    resultado: umDe(e.resultado, ["Aprovado", "Reavaliar", "Não aprovado"], "Resultado", null) || falhar("Resultado do exame é obrigatório."),
    professor: texto(e.professor, 80, "Professor"), obs: texto(e.obs, 500, "Observação do exame"),
  }));
  return a;
}

function aula(b) {
  const presencas = objetoJson(b.presencas, 60000, "Presenças") || {};
  for (const [k, v] of Object.entries(presencas)) { id(k, "Aluno da chamada"); if (!["P", "F", "J"].includes(v)) falhar("Status de presença inválido."); }
  return {
    id: id(b.id), data: naoFutura(data(b.data, "Data da aula", true), "Data da aula"),
    horario: b.horario ? (/^\d{2}:\d{2}$/.test(b.horario) ? b.horario : falhar("Horário inválido.")) : "",
    turma: texto(b.turma, 60, "Turma"), turmaId: b.turmaId ? id(b.turmaId, "Turma") : "", tipo: texto(b.tipo, 40, "Tipo de aula"),
    treinoId: b.treinoId ? id(b.treinoId, "Treino") : "",
    obs: texto(b.obs, 200, "Observações"), presencas, criadoEm: typeof b.criadoEm === "string" ? b.criadoEm.slice(0, 30) : new Date().toISOString(),
  };
}

function treino(b) {
  objetoJson(b, 200000, "Treino");
  if (!Array.isArray(b.blocos) || !b.blocos.length) falhar("Treino sem blocos.");
  return { ...b, id: id(b.id), alunoId: b.alunoId ? id(b.alunoId, "Aluno") : null, titulo: texto(b.titulo, 150, "Título", true),
    criadoEm: typeof b.criadoEm === "string" ? b.criadoEm.slice(0, 30) : new Date().toISOString() };
}

function itemBanco(b) {
  objetoJson(b, 20000, "Item");
  return { ...b, id: id(b.id), colecao: umDe(b.colecao, ["golpe", "alongamento", "aquecimento"], "Coleção", null) || falhar("Coleção obrigatória."),
    nome: texto(b.nome, 80, "Nome", true), nivel: numero(b.nivel, 1, 4, "Nível") || 1, desc: texto(b.desc, 800, "Execução", true) };
}

function configCt(b) {
  return { nomeCt: texto(b.nomeCt, 60, "Nome do CT", true), cidade: texto(b.cidade, 60, "Cidade"), telefone: texto(b.telefone, 20, "Telefone"),
    endereco: texto(b.endereco, 120, "Endereço"), chavePix: texto(b.chavePix, 80, "Chave Pix"),
    valorPadrao: numero(b.valorPadrao, 0, 10000, "Mensalidade padrão"), diaPadrao: numero(b.diaPadrao, 1, 28, "Dia de vencimento padrão") };
}

const MEDIDAS = ["torax", "abdomen", "quadril", "pescoco", "bracoD", "bracoE", "bracoContraidoD", "bracoContraidoE", "antebracoD", "antebracoE",
  "coxaD", "coxaE", "panturrilhaD", "panturrilhaE"];
const FORMAS = ["Pix", "Dinheiro", "Cartão de débito", "Cartão de crédito", "Transferência", "Outro"];

function mensalidade(b) {
  const m = { id: id(b.id), alunoId: id(b.alunoId, "Aluno"), competencia: /^\d{4}-\d{2}$/.test(b.competencia || "") ? b.competencia : falhar("Competência inválida."),
    vencimento: data(b.vencimento, "Vencimento", true), valor: numero(b.valor, 0, 10000, "Valor") ?? falhar("Valor obrigatório."),
    desconto: numero(b.desconto, 0, 10000, "Desconto") || 0, status: umDe(b.status, ["aberta", "paga", "isenta", "cancelada"], "Situação", "aberta"),
    pagoEm: data(b.pagoEm, "Data do pagamento"), valorPago: numero(b.valorPago, 0, 100000, "Valor pago"),
    forma: b.forma ? umDe(b.forma, FORMAS, "Forma de pagamento", "") : "", obs: texto(b.obs, 200, "Observação") };
  if (m.desconto > m.valor) falhar("O desconto não pode ser maior que o valor.");
  if (m.status === "paga") {
    if (!m.pagoEm) falhar("Informe a data do pagamento.");
    naoFutura(m.pagoEm, "Data do pagamento");
    if (m.valorPago === null) m.valorPago = m.valor - m.desconto;
  } else { m.pagoEm = ""; m.valorPago = null; m.forma = ""; }
  return m;
}

function despesa(b) {
  return { id: id(b.id), data: naoFutura(data(b.data, "Data", true), "Data"), descricao: texto(b.descricao, 120, "Descrição", true),
    categoria: texto(b.categoria, 40, "Categoria"), valor: numero(b.valor, 0.01, 1000000, "Valor") ?? falhar("Valor obrigatório."), obs: texto(b.obs, 200, "Observação") };
}

function sistemaGraduacao(b) {
  const l = lista(b.lista, 40, "Graduações");
  if (!l.length) falhar("O sistema precisa de pelo menos uma graduação.");
  const cor = (c, campo) => (typeof c === "string" && /^#[0-9A-Fa-f]{6}$/.test(c) ? c.toUpperCase() : falhar(`${campo} inválida.`));
  const ids = new Set();
  return { lista: l.map((g, i) => {
    const gid = id(g.id, "Graduação");
    if (ids.has(gid)) falhar("Graduação repetida."); ids.add(gid);
    return { id: gid, ordem: i + 1, nome: texto(g.nome, 80, "Nome da graduação", true), cor: cor(g.cor, "Cor"),
      ponta: g.ponta ? cor(g.ponta, "Cor da ponta") : null, khan: texto(g.khan, 30, "Khan"),
      mesesMin: numero(g.mesesMin, 0, 120, "Tempo mínimo") || 0, aulasMin: numero(g.aulasMin, 0, 5000, "Aulas mínimas") || 0,
      tecnicas: lista(g.tecnicas, 80, "Habilidades").map((t) => id(t, "Habilidade")) };
  }) };
}

const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;
function turma(b) {
  const t = { id: id(b.id), nome: texto(b.nome, 60, "Nome da turma", true), ativa: b.ativa === undefined ? true : !!b.ativa,
    nivel: numero(b.nivel, 0, 4, "Nível da turma") || 0, professor: texto(b.professor, 80, "Professor"), local: texto(b.local, 60, "Local"),
    capacidade: numero(b.capacidade, 1, 500, "Capacidade"), tipo: texto(b.tipo, 40, "Tipo de aula"), cor: b.cor && /^#[0-9A-Fa-f]{6}$/.test(b.cor) ? b.cor : "#1F4E9C",
    obs: texto(b.obs, 300, "Observações"),
    horarios: lista(b.horarios, 21, "Horários").map((h) => {
      const dia = numero(h.dia, 0, 6, "Dia da semana");
      if (dia === null) falhar("Escolha o dia da semana.");
      if (!HORA.test(h.inicio || "") || !HORA.test(h.fim || "")) falhar("Horário inválido (use HH:MM).");
      if (h.fim <= h.inicio) falhar("O horário de término deve ser depois do início.");
      return { dia, inicio: h.inicio, fim: h.fim };
    }) };
  if (!t.horarios.length) falhar("Cadastre pelo menos um dia e horário para a turma.");
  return t;
}

function usuario(b, novo) {
  const u = { nome: texto(b.nome, 80, "Nome", true), login: texto(b.login, 40, "Login", true).toLowerCase(),
    perfil: umDe(b.perfil, permissoes.PERFIS_EQUIPE, "Perfil", null) || falhar("Perfil obrigatório."),
    ativo: b.ativo === undefined ? true : !!b.ativo };
  if (!/^[a-z0-9._-]{3,40}$/.test(u.login)) falhar("Login: use de 3 a 40 letras minúsculas, números, ponto, hífen ou sublinhado.");
  if (!/[a-z]/.test(u.login)) falhar("O login precisa ter pelo menos uma letra (logins só com números são os dos alunos).");
  // permissões a mais ou a menos que o perfil (o Administrador sempre tem tudo e não aceita ajustes)
  const e = b.extras && typeof b.extras === "object" ? b.extras : {};
  const so = (l) => Array.from(new Set(lista(l, 30, "Permissões").map((p) => (permissoes.DELEGAVEIS.includes(p) ? p : falhar("Permissão desconhecida.")))));
  const mais = so(e.mais), menos = so(e.menos);
  u.extras = u.perfil === "Administrador" ? { mais: [], menos: [] } : { mais: mais.filter((p) => !menos.includes(p)), menos };
  if (novo) u.senha = typeof b.senha === "string" ? b.senha : "";
  return u;
}

module.exports = { ErroValidacao, falhar, id, data, texto, aluno, aula, treino, itemBanco, configCt, sistemaGraduacao, usuario, hoje, mensalidade, despesa, FORMAS, turma };
