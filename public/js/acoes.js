"use strict";
/* =========================================================================
   AÇÕES, EVENTOS E INICIALIZAÇÃO
   ========================================================================= */
const slug = (t) => String(t || "arquivo").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-|-$/g, "").toLowerCase().slice(0, 50) || "arquivo";

function ir(view, extra = {}) {
  Object.assign(estado, extra);
  estado.view = view;
  render();
  window.scrollTo(0, 0);
}

function renderMantendoFoco() {
  const a = document.activeElement;
  const chave = a && a.dataset ? a.dataset.filtro : null;
  let pos = null;
  try { pos = a.selectionStart; } catch (e) { pos = null; }
  render();
  if (chave) {
    const el = document.querySelector(`[data-filtro="${chave}"]`);
    if (el) { el.focus(); try { if (pos != null) el.setSelectionRange(pos, pos); } catch (e) { /* select */ } }
  }
}

function numOuNull(v) {
  const s = String(v ?? "").trim().replace(",", ".");
  if (!s) return null;
  const n = Number(s);
  return isNaN(n) ? NaN : n;
}

/* ------------------------------------------------------------------ alunos */
function abrirFormAluno(aluno = null) {
  abrirModal({
    titulo: aluno ? `Editar ${aluno.nome}` : "Cadastrar aluno", form: "aluno", largura: 860,
    corpo: formAlunoHtml(aluno || {}) + (aluno ? `<input type="hidden" name="id" value="${esc(aluno.id)}">` : ""),
    rodape: `<button type="button" class="btn" data-acao="fecharModal">Cancelar</button><button type="submit" class="btn prim">${ic("salvar")} ${aluno ? "Salvar alterações" : "Cadastrar aluno"}</button>`,
  });
}

function lerFormAluno(f) {
  const fd = new FormData(f);
  const v = (k) => String(fd.get(k) ?? "").trim();
  const erros = [];
  const nome = v("nome");
  if (nome.length < 3) erros.push("Informe o nome completo do aluno.");
  const peso = numOuNull(v("peso")), altura = numOuNull(v("altura")), treinos = numOuNull(v("treinosSemana"));
  if (peso !== null && (isNaN(peso) || peso < 20 || peso > 300)) erros.push("Peso deve estar entre 20 e 300 kg.");
  const h = altura !== null && !isNaN(altura) ? alturaMetros(altura) : null;
  if (altura !== null && (isNaN(altura) || !h || h < 0.8 || h > 2.5)) erros.push("Altura deve estar entre 0,80 e 2,50 m (ou 80 a 250 cm).");
  if (treinos !== null && (isNaN(treinos) || treinos < 0 || treinos > 14)) erros.push("Treinos por semana: de 0 a 14.");
  if (v("nascimento") && v("nascimento") > hojeISO()) erros.push("A data de nascimento não pode ser no futuro.");
  if (v("email") && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v("email"))) erros.push("E-mail inválido.");
  return { erros, dados: {
    nome, apelido: v("apelido"), nascimento: v("nascimento"), sexo: v("sexo"), telefone: v("telefone"), email: v("email"),
    matricula: v("matricula"), status: v("status") || "Ativo", nivel: Number(v("nivel")) || 1, graduacaoId: v("graduacaoId"),
    graduacao: (estado.sistemaGrad.find((g) => g.id === v("graduacaoId")) || {}).nome || "", dataGraduacao: v("dataGraduacao"),
    objetivo: v("objetivo"), treinosSemana: treinos === null ? null : treinos, peso: peso, altura: h ? Math.round(h * 100) / 100 : null,
    restricoes: fd.getAll("restricoes"), alergias: v("alergias"),
    saude: { liberacao: v("liberacao"), parq: fd.get("parq") === "on", condicoes: v("condicoes"), lesoes: v("lesoes"), medicacao: v("medicacao") },
    emergencia: { nome: v("emerg_nome"), parentesco: v("emerg_parentesco"), telefone: v("emerg_telefone") },
    obs: v("obs"), documento: v("documento"), turmas: fd.getAll("turmas"),
    aulasAnteriores: Math.max(0, Math.min(5000, Number(v("aulasAnteriores")) || 0)), tipoSanguineo: v("tipoSanguineo"), foto: v("foto"),
    ...(f.querySelector("[name=mens_valor]") ? { mensalidade: { valor: Number(v("mens_valor")) || 0, dia: Math.min(28, Math.max(1, Number(v("mens_dia")) || 10)),
      inicio: v("mens_inicio"), isento: fd.get("mens_isento") === "on" } } : {}),
  }, id: v("id") };
}

async function salvarFormAluno(f) {
  const { erros, dados, id } = lerFormAluno(f);
  const caixa = $("#erro-aluno");
  if (erros.length) { caixa.textContent = erros.join(" "); caixa.hidden = false; caixa.scrollIntoView({ block: "nearest" }); return; }
  const existente = id ? alunoPorId(id) : null;
  const aluno = Object.assign({}, existente || { id: uid("a"), criadoEm: new Date().toISOString(), avaliacoes: [], numero: proximoNumeroMatricula() }, dados);
  if (!aluno.numero) aluno.numero = proximoNumeroMatricula();
  if (!existente && dados.peso) aluno.avaliacoes = [{ id: uid("v"), data: hojeISO(), peso: dados.peso, cintura: null, gordura: null, obs: "Cadastro inicial" }];
  try { await Store.salvar("alunos", aluno); } catch (e) { return; }
  fecharModal();
  toast(existente ? "Cadastro atualizado." : `Aluno cadastrado — matrícula nº ${String(aluno.numero).padStart(4, "0")}.`);
  if (aluno.mensalidade) gerarMensalidadesSilencioso();
  if (existente && estado.view !== "aluno") render(); else ir("aluno", { alunoId: aluno.id, abaAluno: "resumo" });
}

async function excluirAluno(id) {
  const a = alunoPorId(id);
  if (!a) return;
  const treinos = estado.treinos.filter((t) => t.alunoId === id);
  const ok = await confirmar(`Excluir ${a.nome}? O cadastro, as avaliações e o plano alimentar serão apagados${treinos.length ? `, junto com ${treinos.length} treino(s) salvo(s) do aluno` : ""}. Esta ação não pode ser desfeita.`,
    { textoOk: "Excluir aluno", perigo: true, titulo: "Excluir aluno" });
  if (!ok) return;
  try {
    for (const t of treinos) await Store.remover("treinos", t.id);
    await Store.remover("alunos", id);
  } catch (e) { render(); return; }
  toast("Aluno excluído.");
  ir("alunos");
}

async function salvarAvaliacao(f) {
  const a = alunoPorId(f.dataset.id);
  if (!a) return;
  const fd = new FormData(f);
  const data = String(fd.get("data") || "");
  const peso = numOuNull(fd.get("peso")), cintura = numOuNull(fd.get("cintura")), gordura = numOuNull(fd.get("gordura"));
  const erro = !data ? "Informe a data." : data > hojeISO() ? "A data não pode ser no futuro."
    : [peso, cintura, gordura].some((x) => x !== null && isNaN(x)) ? "Use apenas números nas medidas."
    : peso === null && cintura === null && gordura === null ? "Informe ao menos peso, cintura ou % de gordura."
    : peso !== null && (peso < 20 || peso > 300) ? "Peso deve estar entre 20 e 300 kg."
    : cintura !== null && (cintura < 30 || cintura > 250) ? "Cintura deve estar entre 30 e 250 cm."
    : gordura !== null && (gordura < 2 || gordura > 70) ? "% de gordura deve estar entre 2 e 70." : null;
  if (erro) { toast(erro, true); return; }
  const aval = { id: uid("v"), data, peso, cintura, gordura, obs: String(fd.get("obs") || "").trim() };
  const novo = Object.assign({}, a, { avaliacoes: (a.avaliacoes || []).concat([aval]) });
  const maisRecente = novo.avaliacoes.slice().sort((x, y) => String(x.data).localeCompare(String(y.data))).filter((x) => x.peso).pop();
  if (maisRecente) novo.peso = maisRecente.peso;
  try { await Store.salvar("alunos", novo); } catch (e) { return; }
  toast(mensagemNovaAvaliacao(a, aval));
  render();
}

function mensagemNovaAvaliacao(aluno, nova) {
  const anteriores = (aluno.avaliacoes || []).filter((v) => String(v.data) <= String(nova.data))
    .sort((x, y) => String(x.data).localeCompare(String(y.data)));
  const ant = anteriores.filter((v) => v.peso != null).pop();
  const nome = String(aluno.nome).split(" ")[0];
  if (nova.peso != null && ant) {
    const d = Math.round((nova.peso - ant.peso) * 10) / 10;
    if (Math.abs(d) < 0.1) return `${nome}: peso igual ao da avaliação de ${fmtData(ant.data)} (${numBr(nova.peso, 1)} kg).`;
    return `${nome}: ${d < 0 ? "perdeu" : "ganhou"} ${numBr(Math.abs(d), 1)} kg desde ${fmtData(ant.data)} (${numBr(ant.peso, 1)} → ${numBr(nova.peso, 1)} kg).`;
  }
  const antC = anteriores.filter((v) => v.cintura != null).pop();
  if (nova.cintura != null && antC) {
    const d = Math.round((nova.cintura - antC.cintura) * 10) / 10;
    return `${nome}: cintura ${d < 0 ? "diminuiu" : d > 0 ? "aumentou" : "igual,"} ${d ? numBr(Math.abs(d), 1) + " cm" : ""} desde ${fmtData(antC.data)}.`;
  }
  return "Avaliação registrada. A comparação aparece a partir da próxima.";
}

/* ------------------------------------------------------------------ chamada */
async function salvarChamada() {
  const aula = estado.chamada.aula;
  if (!aula) return;
  if (!aula.data) { toast("Informe a data da aula.", true); return; }
  if (aula.data > hojeISO()) { toast("A data da aula não pode ser no futuro.", true); return; }
  const marcados = Object.keys(aula.presencas).length;
  if (!marcados && !(await confirmar("Nenhum aluno foi marcado. Salvar a aula mesmo assim?", { textoOk: "Salvar sem presenças" }))) return;
  const dado = Object.assign({}, aula, { id: aula.id || uid("u"), criadoEm: aula.criadoEm || new Date().toISOString() });
  try { await Store.salvar("aulas", dado); } catch (e) { return; }
  estado.chamada.aula = limparObjeto(dado);
  const n = contarPresencas(dado.presencas);
  toast(`Chamada salva: ${n.P} presente(s), ${n.F} falta(s)${n.J ? `, ${n.J} justificada(s)` : ""}.`);
  render();
}

function alunosVisiveisChamada() {
  const c = estado.chamada, termo = c.busca.trim().toLowerCase();
  return estado.alunos.filter((a) => emAtividade(a) && (!c.nivel || Number(a.nivel) === c.nivel) &&
    (!termo || [a.nome, a.apelido].some((v) => String(v || "").toLowerCase().includes(termo))));
}

async function excluirAvaliacao(alunoId, avId) {
  const a = alunoPorId(alunoId);
  if (!a || !(await confirmar("Excluir esta avaliação?", { textoOk: "Excluir", perigo: true }))) return;
  const novo = Object.assign({}, a, { avaliacoes: (a.avaliacoes || []).filter((v) => v.id !== avId) });
  try { await Store.salvar("alunos", novo); } catch (e) { return; }
  render();
}

/* ------------------------------------------------------------------ treinos */
function montarTreino(seed) {
  const g = estado.gerador, a = alunoPorId(g.alunoId);
  const corpo = a ? analiseCorporal(a, ultimaAvaliacao(a)) : null;
  const extra = a ? { adaptacao: corpo.adaptacao, imc: corpo.imc, sparringLiberado: situacaoSparring(a, estado.aulas).liberado } : {};
  const opcoes = Object.assign({}, g, extra, { seed: seed || novaSemente(), alunoId: a ? a.id : null, alunoNome: a ? a.nome : "", alunos: Number(g.alunos) || (a ? 1 : 0) });
  estado.treinoAtual = g.modalidade === "funcional" ? gerarTreinoFuncional(opcoes)
    : ajustarPorAlunos(gerarTreino(opcoes, { golpes: golpesTodos(), alongamentos: alongTodos(), aquecimentos: aquecTodos() }), opcoes.alunos);
  estado.treinoSalvo = false;
  render();
  if (window.innerWidth < 1100) $("#resultado-treino")?.scrollIntoView({ behavior: "smooth", block: "start" });
}

function selecionarAlunoGerador(id) {
  const g = estado.gerador, a = alunoPorId(id);
  g.alunoId = a ? a.id : "";
  if (a) {
    g.nivel = clamp(Number(a.nivel) || 1, 1, 4);
    if (OBJETIVOS.includes(a.objetivo)) g.objetivo = a.objetivo;
    if (g.foco === "clinch" && g.nivel === 1) g.foco = "misto";
  }
}

/* ------------------------------------------------------------------ alimentação */
function calcularPlano(novaCarta = true) {
  const d = dadosNutriAtuais();
  const r = calcularNutricao(d);
  estado.nutri.resultado = r;
  estado.nutri.cardapio = r.ok && novaCarta ? gerarCardapio(r, estado.nutri.restricoes) : null;
  render();
  if (r.ok) $(".nutri-resumo")?.scrollIntoView({ behavior: "smooth", block: "start" });
}

function planoAtual(origem) {
  if (origem === "aluno") {
    const a = alunoPorId(estado.alunoId);
    return a && a.plano ? { r: a.plano.nutri, c: a.plano.cardapio, nome: a.nome } : null;
  }
  const n = estado.nutri, a = alunoPorId(n.alunoId);
  return n.resultado && n.cardapio ? { r: n.resultado, c: n.cardapio, nome: a ? a.nome : "" } : null;
}

function cardapioDocumento(p) {
  return documentoHtml("Plano alimentar", `<p style="margin:0;font-weight:700">${esc(estado.config.nomeCt)}</p><h1 style="margin:4px 0 6px">Plano alimentar de referência</h1>
    <p>${esc(p.nome || "")} ${p.nome ? "· " : ""}${numBr(p.r.kcal)} kcal/dia · Proteínas ${p.r.proteina} g · Carboidratos ${p.r.carbo} g · Gorduras ${p.r.gordura} g · Água ≈ ${numBr(p.r.agua / 1000, 1)} L/dia</p>
    ${p.c.refeicoes.map((rf) => `<h3>${esc(rf.nome)} — ${esc(rf.hora)}</h3><table>${rf.itens.map((i) => `<tr><td>${esc(i.nome)}</td><td>${esc(i.texto)}</td><td>${i.kcal} kcal</td></tr>`).join("")}</table>`).join("")}
    <p style="margin-top:22px;font-size:12px">Plano de referência calculado por fórmulas (valores aproximados). Não substitui acompanhamento com nutricionista.</p>`);
}

/* ------------------------------------------------------------------ bancos personalizados */
function abrirFormItemBanco(tipo, item = null) {
  const nomes = { golpe: "golpe", alongamento: "alongamento", aquecimento: "aquecimento" };
  abrirModal({
    titulo: item ? `Editar ${nomes[tipo]}` : `Adicionar ${nomes[tipo]}`, form: "itemBanco", largura: 720,
    corpo: formItemBancoHtml(tipo, item || {}) + `<input type="hidden" name="colecao" value="${tipo}"><input type="hidden" name="id" value="${esc(item ? item.id : "")}">
      <p id="erro-item" role="alert" style="color:var(--verm);font-weight:600;margin:14px 0 0" hidden></p>`,
    rodape: `<button type="button" class="btn" data-acao="fecharModal">Cancelar</button><button type="submit" class="btn prim">${ic("salvar")} Salvar</button>`,
  });
}

async function salvarItemBanco(f) {
  const fd = new FormData(f);
  const v = (k) => String(fd.get(k) ?? "").trim();
  const colecao = v("colecao");
  if (v("nome").length < 2 || !v("desc") || (colecao === "alongamento" && !v("regiao"))) {
    const e = $("#erro-item"); e.textContent = "Preencha os campos obrigatórios (*)."; e.hidden = false; return;
  }
  const linhas = (k) => v(k).split("\n").map((x) => x.trim()).filter(Boolean);
  const item = { id: v("id") || uid("b"), colecao, nome: v("nome"), nivel: Number(v("nivel")) || 1, desc: v("desc") };
  if (colecao === "golpe") Object.assign(item, { thai: v("thai"), cat: v("cat"), dicas: linhas("dicas"), erros: linhas("erros"),
    ataque: ["soco", "chute", "teep", "joelho", "cotovelo"].includes(v("cat")), curto: v("nome").toLowerCase() });
  else if (colecao === "alongamento") Object.assign(item, { regiao: v("regiao"), tipo: v("tipo"), dose: v("dose"), cuidados: v("cuidados") });
  else Object.assign(item, { tipo: v("tipo"), dose: v("dose"), dicas: v("dicas"), equip: fd.get("corda") === "on" ? "corda" : null });
  try { await Store.salvar("banco", item); } catch (e) { return; }
  fecharModal();
  toast("Item salvo no banco do CT.");
  render();
}

/* ------------------------------------------------------------------ backup */
async function importarBackup(arquivo) {
  let dados;
  try { dados = JSON.parse(await arquivo.text()); } catch (e) { toast("O arquivo não é um backup válido.", true); return; }
  if (!dados || dados.app !== "pfc-web" || !Array.isArray(dados.alunos)) { toast("O arquivo não é um backup deste sistema.", true); return; }
  const ok = await confirmar(`Restaurar o backup com ${dados.alunos.length} aluno(s), ${(dados.aulas || []).length} aula(s) e ${(dados.treinos || []).length} treino(s)? ` +
    "TODOS os dados atuais do sistema serão substituídos. O servidor guarda uma cópia do banco atual antes de restaurar.", { textoOk: "Substituir e restaurar", perigo: true });
  if (!ok) return;
  try {
    const r = await Api.req("POST", "/api/backup/restaurar", dados);
    await Store.carregar();
    toast(`Backup restaurado: ${r.alunos} aluno(s), ${r.aulas} aula(s). Cópia anterior: ${r.copiaAnterior}`);
    render();
  } catch (e) { Store.tratarErro(e); }
}

/* importa os dados da versão antiga (arquivo único que salvava no navegador) */
async function gravarLote(dados, total) {
  let feitos = 0;
  try {
    for (const col of COLECOES) {
      for (const item of dados[col] || []) {
        if (!item || !item.id || !/^[A-Za-z0-9_-]{1,64}$/.test(item.id)) continue;
        await Store.salvar(col, item);
        feitos++;
        if (feitos % 10 === 0) toast(`Enviando… ${feitos} de ${total}`);
      }
    }
    if (dados.config && dados.config.nomeCt) await Store.salvarConfig(dados.config);
  } catch (e) { render(); return false; }
  toast(`${feitos} registro(s) enviados ao servidor.`);
  render();
  return true;
}

/* ------------------------------------------------------------------ tema */
function aplicarTema() {
  let t = "auto";
  try { t = localStorage.getItem("pfc-tema") || "auto"; } catch (e) { /* ok */ }
  if (t === "auto") delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = t;
}

/* ------------------------------------------------------------------ mapa de ações (cliques) */
const ACOES = {
  ir: (el) => ir(el.dataset.view),
  novoAluno: () => abrirFormAluno(),
  editarAluno: (el) => abrirFormAluno(alunoPorId(el.dataset.id)),
  abrirAluno: (el) => ir("aluno", { alunoId: el.dataset.id, abaAluno: "resumo" }),
  abaAluno: (el) => { estado.abaAluno = el.dataset.aba; render(); },
  excluirAluno: (el) => excluirAluno(el.dataset.id),
  excluirAvaliacao: (el) => excluirAvaliacao(el.dataset.id, el.dataset.av),
  filtroAlunosNivel: (el) => { estado.filtroAlunos.nivel = Number(el.dataset.n); render(); },
  treinoDoAluno: (el) => { selecionarAlunoGerador(el.dataset.id); ir("treinos", { abaTreinos: "montar", treinoAtual: null, treinoSalvo: false }); },
  nutriDoAluno: (el) => {
    const a = alunoPorId(el.dataset.id);
    Object.assign(estado.nutri, { alunoId: a ? a.id : "", restricoes: a ? (a.restricoes || []).slice() : [], resultado: null, cardapio: null });
    ir("alimentacao");
  },

  gerNivel: (el) => { estado.gerador.nivel = Number(el.dataset.n); if (estado.gerador.nivel === 1 && estado.gerador.foco === "clinch") estado.gerador.foco = "misto"; render(); },
  gerDuracao: (el) => { estado.gerador.duracao = Number(el.dataset.m); render(); },
  gerFoco: (el) => { estado.gerador.foco = el.dataset.f; render(); },
  abaTreinos: (el) => { estado.abaTreinos = el.dataset.aba; render(); },
  irTreinosSalvos: () => ir("treinos", { abaTreinos: "salvos" }),
  filtroTreinosNivel: (el) => { estado.filtroTreinos.nivel = Number(el.dataset.n); render(); },
  abrirTreino: (el) => {
    const t = estado.treinos.find((x) => x.id === el.dataset.id);
    if (t) ir("treinos", { abaTreinos: "montar", treinoAtual: limparObjeto(t), treinoSalvo: true });
  },
  salvarTreino: async () => {
    const t = estado.treinoAtual;
    if (!t) return;
    try { await Store.salvar("treinos", t); } catch (e) { return; }
    estado.treinoSalvo = true;
    toast(t.alunoNome ? `Treino salvo na ficha de ${t.alunoNome}.` : "Treino salvo.");
    render();
  },
  outroTreino: () => {
    const t = estado.treinoAtual;
    if (t) Object.assign(estado.gerador, { nivel: t.nivel, duracao: t.blocos.filter((b) => b.tipo !== "grupo").reduce((s, b) => s + b.min, 0), foco: FOCOS[t.foco] ? t.foco : estado.gerador.foco,
      objetivo: t.objetivo, equip: Object.assign({}, estado.gerador.equip, t.equip), alunoId: t.alunoId || "", organizacao: t.organizacao || "individual",
      modalidade: t.modalidade === "funcional" ? "funcional" : "muaythai", alunos: t.alunos || estado.gerador.alunos });
    montarTreino();
  },
  excluirTreino: async (el) => {
    if (!(await confirmar("Excluir este treino salvo?", { textoOk: "Excluir", perigo: true }))) return;
    try { await Store.remover("treinos", el.dataset.id); } catch (e) { return; }
    estado.treinoAtual = null; estado.treinoSalvo = false; estado.abaTreinos = "salvos";
    toast("Treino excluído."); render();
  },
  copiarTreino: () => estado.treinoAtual && copiarTexto(treinoTexto(estado.treinoAtual, estado.config.nomeCt), "Copiar treino"),
  baixarTreino: () => { const t = estado.treinoAtual; if (t) baixarArquivo(`treino-${slug(t.alunoNome || "turma")}-${hojeISO()}.html`, documentoHtml(t.titulo, fichaTreinoDocumento(t))); },
  imprimirTreino: () => estado.treinoAtual && imprimirHtml(fichaTreinoDocumento(estado.treinoAtual)),
  cronRounds: () => { const t = estado.treinoAtual; if (t) Relogio.abrir(fasesRounds(t), `${nivelNome(t.nivel)} · rounds`); },
  cronCircuito: () => { const t = estado.treinoAtual; if (t) Relogio.abrir(fasesCircuito(t), "Circuito"); },
  cronPreset: (el) => { const p = PRESETS_CRON[Number(el.dataset.i)]; Relogio.abrir(fasesLivres(p.rounds, p.min, p.desc), p.nome); },
  relogioFechar: () => Relogio.fechar(),
  relogioPausar: () => Relogio.pausar(),
  relogioPular: () => Relogio.pular(),
  relogioVoltar: () => Relogio.voltar(),

  nutriRestricao: (el) => {
    const r = el.dataset.r, l = estado.nutri.restricoes;
    estado.nutri.restricoes = l.includes(r) ? l.filter((x) => x !== r) : l.concat([r]);
    if (estado.nutri.cardapio && estado.nutri.resultado && estado.nutri.resultado.ok) estado.nutri.cardapio = gerarCardapio(estado.nutri.resultado, estado.nutri.restricoes);
    render();
  },
  outroCardapio: () => { const n = estado.nutri; if (n.resultado && n.resultado.ok) { n.cardapio = gerarCardapio(n.resultado, n.restricoes); render(); } },
  salvarPlano: async () => {
    const n = estado.nutri, a = alunoPorId(n.alunoId);
    if (!a || !n.resultado || !n.cardapio) return;
    try { await Store.salvar("alunos", Object.assign({}, a, { plano: { nutri: n.resultado, cardapio: n.cardapio, salvoEm: new Date().toISOString() } })); } catch (e) { return; }
    toast(`Plano salvo na ficha de ${a.nome}.`);
  },
  copiarCardapio: (el) => { const p = planoAtual(el.dataset.origem); if (p) copiarTexto(cardapioTexto(p.r, p.c, p.nome), "Copiar plano alimentar"); },
  baixarCardapio: (el) => { const p = planoAtual(el.dataset.origem); if (p) baixarArquivo(`plano-alimentar-${slug(p.nome || "aluno")}-${hojeISO()}.html`, cardapioDocumento(p)); },

  sortear: () => {
    const s = estado.sorteio;
    s.combo = comboTexto(gerarCombinacao(s.nivel, s.foco, criarRng(novaSemente()), golpesTodos()));
    render();
  },
  filtroGolpesCat: (el) => { estado.filtroGolpes.cat = el.dataset.c; render(); },
  filtroAlongTipo: (el) => { estado.filtroAlong.tipo = el.dataset.t; render(); },
  filtroAquecTipo: (el) => { estado.filtroAquec.tipo = el.dataset.t; render(); },
  novoItemBanco: (el) => abrirFormItemBanco(el.dataset.tipo),
  editarItemBanco: (el) => { const it = estado.banco.find((b) => b.id === el.dataset.id); if (it) abrirFormItemBanco(it.colecao, it); },
  excluirItemBanco: async (el) => {
    if (!(await confirmar("Excluir este item do banco do CT?", { textoOk: "Excluir", perigo: true }))) return;
    try { await Store.remover("banco", el.dataset.id); } catch (e) { return; }
    render();
  },

  tema: (el) => { try { localStorage.setItem("pfc-tema", el.dataset.t); } catch (e) { /* ok */ } aplicarTema(); render(); },
  sair: async () => {
    try { await Api.req("POST", "/api/logout"); } catch (e) { /* encerra localmente mesmo assim */ }
    if (window.Facial) Facial.limparCache();
    mostrarLogin();
  },
  enviarLocal: async () => {
    const local = estado.localPendente;
    estado.localPendente = null;
    const total = (local.alunos || []).length + (local.treinos || []).length + (local.banco || []).length + (local.aulas || []).length;
    if (await gravarLote(local, total)) { try { localStorage.removeItem(CHAVE_LOCAL); } catch (e) { /* ok */ } }
  },
  descartarLocal: () => { estado.localPendente = null; render(); },
  novaChamada: () => { estado.chamada.aula = novaAula(); render(); },
  chamadaNivel: (el) => { estado.chamada.nivel = Number(el.dataset.n); render(); },
  marcarPresenca: (el) => {
    const p = estado.chamada.aula.presencas, id = el.dataset.id, s = el.dataset.s;
    if (p[id] === s) delete p[id]; else p[id] = s;
    render();
  },
  todosPresentes: () => { alunosVisiveisChamada().forEach((a) => { if (!estado.chamada.aula.presencas[a.id]) estado.chamada.aula.presencas[a.id] = "P"; }); render(); },
  limparChamada: () => { estado.chamada.aula.presencas = {}; render(); },
  abrirAula: (el) => {
    const x = estado.aulas.find((a) => a.id === el.dataset.id);
    if (x) { estado.chamada.aula = limparObjeto(Object.assign({ presencas: {} }, x)); render(); window.scrollTo(0, 0); }
  },
  excluirAula: async (el) => {
    if (!(await confirmar("Excluir esta aula e todas as presenças dela? A frequência dos alunos será recalculada.", { textoOk: "Excluir aula", perigo: true }))) return;
    try { await Store.remover("aulas", el.dataset.id); } catch (e) { return; }
    estado.chamada.aula = novaAula();
    toast("Aula excluída."); render();
  },
  chamadaDoTreino: () => {
    const t = estado.treinoAtual;
    if (!t) return;
    const tipo = { tecnica: "Técnico", misto: "Misto" };
    estado.chamada.aula = novaAula({ treinoId: estado.treinoSalvo ? t.id : "", tipo: t.foco === "clinch" ? "Clinch" : t.objetivo === "Condicionamento" ? "Condicionamento" : "Técnico",
      obs: estado.treinoSalvo ? "" : t.titulo });
    if (t.alunoId) estado.chamada.aula.presencas[t.alunoId] = "P";
    ir("chamada");
  },
  filtroAcompStatus: (el) => {
    estado.filtroAcomp.status = el.dataset.s;
    if (el.dataset.ir) ir("acompanhamento"); else render();
  },
  filtroAcompNivel: (el) => { estado.filtroAcomp.nivel = Number(el.dataset.n); render(); },
  abrirEvolucao: (el) => ir("aluno", { alunoId: el.dataset.id, abaAluno: "evolucao" }),
  fecharModal: () => fecharModal(false),
  confirmarModal: () => fecharModal(true),
};

/* ------------------------------------------------------------------ formulários (submit) */
const FORMS = {
  aluno: salvarFormAluno,
  avaliacao: salvarAvaliacao,
  chamada: salvarChamada,
  itemBanco: salvarItemBanco,
  gerador: () => montarTreino(),
  nutri: () => calcularPlano(),
  cronometro: (f) => {
    const fd = new FormData(f);
    const rounds = clamp(Math.round(Number(fd.get("rounds")) || 0), 1, 30);
    const roundMin = clamp(Number(String(fd.get("roundMin")).replace(",", ".")) || 0, 0.5, 10);
    const descanso = clamp(Math.round(Number(fd.get("descanso")) || 0), 0, 300);
    Object.assign(estado.cron, { rounds, roundMin, descanso });
    Relogio.abrir(fasesLivres(rounds, roundMin, descanso), "Personalizado");
  },
  config: async (f) => {
    const fd = new FormData(f);
    const nomeCt = String(fd.get("nomeCt") || "").trim();
    if (nomeCt.length < 2) { toast("Informe o nome do CT.", true); return; }
    try { await Store.salvarConfig({ nomeCt, cidade: String(fd.get("cidade") || "").trim(), telefone: String(fd.get("telefone") || "").trim() }); } catch (e) { return; }
    toast("Dados do CT salvos.");
    render();
  },
};

/* ------------------------------------------------------------------ eventos */
document.addEventListener("click", (e) => {
  if (e.target.matches("[data-fundo]")) { fecharModal(false); return; }
  const el = e.target.closest("[data-acao]");
  if (!el || el.disabled) return;
  const fn = ACOES[el.dataset.acao];
  if (fn) { e.preventDefault(); fn(el, e); }
});

document.addEventListener("submit", (e) => {
  const f = e.target.closest("[data-form]");
  if (!f) return;
  e.preventDefault();
  const fn = FORMS[f.dataset.form];
  if (fn) fn(f);
});

document.addEventListener("input", (e) => {
  const el = e.target;
  if (el.dataset.filtro && el.type === "search") {
    const [grupo, campo] = el.dataset.filtro.split(".");
    const alvo = { alunos: estado.filtroAlunos, treinos: estado.filtroTreinos, golpes: estado.filtroGolpes, along: estado.filtroAlong, aquec: estado.filtroAquec,
      chamada: estado.chamada, acomp: estado.filtroAcomp, grad: estado.filtroGrad, fin: estado.filtroFin }[grupo];
    if (alvo) { alvo[campo] = el.value; renderMantendoFoco(); }
  } else if (el.dataset.manual) {
    estado.nutri.manual[el.dataset.manual] = el.value;
  } else if (el.dataset.chamada && estado.chamada.aula) {
    estado.chamada.aula[el.dataset.chamada] = el.value;
  }
});

document.addEventListener("change", (e) => {
  const el = e.target;
  if (el.dataset.filtro && el.tagName === "SELECT") {
    const [grupo, campo] = el.dataset.filtro.split(".");
    const alvo = { alunos: estado.filtroAlunos, golpes: estado.filtroGolpes }[grupo];
    if (alvo) { alvo[campo] = campo === "nivel" ? Number(el.value) : el.value; render(); }
  } else if (el.dataset.gerador) {
    if (el.dataset.gerador === "alunoId") selecionarAlunoGerador(el.value);
    else estado.gerador[el.dataset.gerador] = el.value;
    render();
  } else if (el.dataset.equip) {
    estado.gerador.equip[el.dataset.equip] = el.checked;
  } else if (el.dataset.nutri) {
    if (el.dataset.nutri === "alunoId") {
      const a = alunoPorId(el.value);
      Object.assign(estado.nutri, { alunoId: el.value, restricoes: a ? (a.restricoes || []).slice() : estado.nutri.restricoes, resultado: null, cardapio: null });
    } else estado.nutri[el.dataset.nutri] = Number(el.value);
    render();
  } else if (el.dataset.manual) {
    estado.nutri.manual[el.dataset.manual] = el.value;
  } else if (el.dataset.chamada && estado.chamada.aula) {
    estado.chamada.aula[el.dataset.chamada] = el.value;
  } else if (el.dataset.comp) {
    estado.compAval[el.dataset.comp] = el.value;
    render();
  } else if (el.dataset.sorteio) {
    estado.sorteio[el.dataset.sorteio] = el.dataset.sorteio === "nivel" ? Number(el.value) : el.value;
    if (estado.sorteio.nivel === 1 && estado.sorteio.foco === "clinch") estado.sorteio.foco = "misto";
    estado.sorteio.combo = null;
    render();
  } else if (el.matches("[data-importar]") && el.files && el.files[0]) {
    importarBackup(el.files[0]);
    el.value = "";
  }
});

document.addEventListener("keydown", (e) => {
  if ($("#relogio-raiz .voz")) {
    if (e.key === " " || e.code === "Space") { e.preventDefault(); Voz.pausar(); }
    else if (e.key === "ArrowRight") Voz.pularFase();
    else if (e.key === "Escape") Voz.encerrar();
    return;
  }
  if ($("#relogio-raiz").innerHTML) {
    if (e.key === " " || e.code === "Space") { e.preventDefault(); Relogio.pausar(); }
    else if (e.key === "ArrowRight") Relogio.pular();
    else if (e.key === "ArrowLeft") Relogio.voltar();
    else if (e.key === "Escape") Relogio.fechar();
    return;
  }
  if (e.key === "Escape" && $("#modal").innerHTML) { fecharModal(false); return; }
  if (e.key === "Enter" && e.target.matches("tr[data-acao]")) ACOES[e.target.dataset.acao]?.(e.target, e);
});

/* ------------------------------------------------------------------ início */
/* ------------------------------------------------------------------ login e início */
function mostrarLogin(mensagem = "") {
  clearInterval(Store.timer);
  estado.usuario = null;
  Relogio.fechar();
  fecharModal(false);
  $(".app").hidden = true;
  $("#portal").hidden = true; $("#portal").innerHTML = "";
  const tela = $("#tela-login");
  tela.hidden = false;
  tela.innerHTML = `<form class="login-card" data-form="login" novalidate>
      <div class="marca" style="padding:0 0 6px"><span class="marca-selo" aria-hidden="true">CT</span>
        <span class="marca-nome">CT<span>MANAGER</span></span></div>
      <div class="cordas" aria-hidden="true" style="margin:0 0 18px"><i></i><i></i><i></i></div>
      <h1 style="font-size:32px;margin-bottom:6px">Entrar</h1>
      <p class="mudo" style="margin:0 0 20px">Sistema de gestão do CT de Muay Thai.</p>
      <label class="campo"><span>Usuário ou nº da matrícula</span><input class="inp" name="login" autocomplete="username" autocapitalize="none" required autofocus></label>
      <label class="campo" style="margin-top:14px"><span>Senha</span><input class="inp" type="password" name="senha" autocomplete="current-password" required></label>
      <p class="erro-login" role="alert">${esc(mensagem)}</p>
      <button class="btn prim" type="submit" style="width:100%;margin-top:6px">Entrar</button>
      ${demoContasHtml()}
      <p class="mudo pequeno" style="margin:18px 0 0">Muay Thai • Disciplina • Técnica • Evolução</p>
    </form>`;
  setTimeout(() => $("#tela-login [name=login]")?.focus(), 50);
}

function mostrarTrocaSenha() {
  $(".app").hidden = true;
  const tela = $("#tela-login");
  tela.hidden = false;
  tela.innerHTML = `<form class="login-card" data-form="trocaSenha" novalidate>
      <h1 style="font-size:30px;margin-bottom:6px">Defina sua senha</h1>
      <p class="mudo" style="margin:0 0 20px">Por segurança, troque a senha provisória antes de continuar.</p>
      <label class="campo"><span>Senha atual</span><input class="inp" type="password" name="atual" autocomplete="current-password" required></label>
      <label class="campo" style="margin-top:14px"><span>Nova senha (mínimo ${estado.usuario && estado.usuario.perfil === "Aluno" ? 6 : 8} caracteres)</span><input class="inp" type="password" name="nova" autocomplete="new-password" required></label>
      <label class="campo" style="margin-top:14px"><span>Repita a nova senha</span><input class="inp" type="password" name="confirma" autocomplete="new-password" required></label>
      <p class="erro-login" role="alert"></p>
      <button class="btn prim" type="submit" style="width:100%;margin-top:6px">Salvar nova senha</button>
      <button class="btn fant" type="button" data-acao="sair" style="width:100%;margin-top:8px">Sair</button>
    </form>`;
  setTimeout(() => $("#tela-login [name=atual]")?.focus(), 50);
}

async function entrarNoSistema() {
  if (estado.usuario && estado.usuario.perfil === "Aluno") return entrarNoPortal();
  try { await Store.carregar(); }
  catch (e) {
    if (e.trocarSenha) { mostrarTrocaSenha(); return; }
    if (e.status === 401) { mostrarLogin(); return; }
    mostrarLogin(e.message); return;
  }
  $("#tela-login").hidden = true;
  $("#tela-login").innerHTML = "";
  $(".app").hidden = false;
  const antigo = Store.lerLocal();
  if (antigo && (antigo.alunos || []).length && !estado.alunos.length && pode("alunos.editar")) estado.localPendente = antigo;
  Store.iniciarSincronizacao();
  gerarMensalidadesSilencioso();
  render();
}


FORMS.login = async (f) => {
  const fd = new FormData(f);
  const erro = $(".erro-login", f);
  erro.textContent = "";
  try {
    const r = await Api.req("POST", "/api/login", { login: String(fd.get("login") || "").trim(), senha: String(fd.get("senha") || "") });
    estado.usuario = r.usuario;
    if (r.usuario.deveTrocarSenha) mostrarTrocaSenha(); else entrarNoSistema();
  } catch (e) { erro.textContent = e.message; $("[name=senha]", f).value = ""; }
};

FORMS.trocaSenha = async (f) => {
  const fd = new FormData(f), erro = $(".erro-login", f);
  if (fd.get("nova") !== fd.get("confirma")) { erro.textContent = "As senhas novas não conferem."; return; }
  try {
    await Api.req("POST", "/api/senha", { atual: fd.get("atual"), nova: fd.get("nova") });
    toast("Senha alterada.");
    entrarNoSistema();
  } catch (e) { erro.textContent = e.message; }
};

function iniciar() {
  aplicarTema();
  // versão de demonstração? (mostra as contas de teste no login e a faixa de aviso)
  Api.req("GET", "/api/demo").then((d) => { if (d && d.demo) { estado.demo = d; mostrarFaixaDemo(); if (!estado.usuario) mostrarLogin(); } }).catch(() => {});
  Api.req("GET", "/api/eu")
    .then((r) => { estado.usuario = r.usuario; if (r.usuario.deveTrocarSenha) mostrarTrocaSenha(); else entrarNoSistema(); })
    .catch((e) => mostrarLogin(e.status === 401 ? "" : e.message));
}
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", iniciar);
else iniciar();
