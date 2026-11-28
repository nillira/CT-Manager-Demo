/* =========================================================================
   GRADUAÇÕES: sistema de faixas do CT e progressão do aluno
   Branca até Vermelha ponta Azul-Claro: 50 aulas cada · Azul-Claro até Azul-Escuro: 100 aulas
   Acima: 200 aulas. Além das aulas, o aluno precisa DOMINAR as habilidades exigidas (checklist).
   Tudo é editável em Graduações → Sistema de graduação.
   ========================================================================= */
const RESULTADOS_EXAME = ["Aprovado", "Reavaliar", "Não aprovado"];

const SISTEMA_PADRAO = [
  ["Prajied Branca", "#FFFFFF", null, "Iniciante", 0, []],
  ["Prajied Branca ponta Vermelha", "#FFFFFF", "#C8102E", "1º grau", 50, ["g-guarda", "g-desloc", "g-jab", "g-direto", "g-teep", "g-lowkick", "h-respeito"]],
  ["Prajied Vermelha", "#C8102E", null, "2º grau", 50, ["g-gancho", "g-chute-medio", "g-joelho-reto", "g-bloq-chute", "g-bloq-alto", "h-eq-chute", "h-retorno-guarda"]],
  ["Prajied Vermelha ponta Azul-Claro", "#C8102E", "#4FC3F7", "3º grau", 50, ["g-teep-tras", "g-aparar", "h-combo3", "h-coordenacao", "h-resist-3r", "h-disciplina"]],
  ["Prajied Azul-Claro", "#4FC3F7", null, "4º grau", 100, ["g-upper", "g-chute-alto", "g-angulo", "g-esquiva", "g-cot-horiz", "g-cot-desc", "h-flex"]],
  ["Prajied Azul-Claro ponta Azul-Escuro", "#4FC3F7", "#1A3E8C", "5º grau", 100, ["g-chute-troca", "g-joelho-diag", "g-teep-defesa", "g-pendulo", "g-clinch-pegada", "g-joelho-curto", "h-troca-base", "h-distancia"]],
  ["Prajied Azul-Escuro", "#1A3E8C", null, "6º grau", 100, ["g-clinch-saida", "g-pegar-chute", "h-contra", "h-combo5", "h-eq-clinch", "h-resist-5r", "h-controle-sparring"]],
  ["Prajied Azul-Escuro ponta Preta", "#1A3E8C", "#111111", "7º grau", 200, ["g-teep-lateral", "g-overhand", "g-cot-asc", "g-cot-lanca", "g-clinch-giro", "g-clinch-inside", "h-ritmo", "h-core"]],
  ["Prajied Preta", "#111111", null, "8º grau", 200, ["g-joelho-salto", "g-cot-martelo", "g-backfist", "h-estrategia", "h-potencia", "h-recuperacao", "h-didatica"]],
  ["Prajied Preta ponta Branca", "#111111", "#FFFFFF", "9º grau", 200, ["g-chute-giro", "g-cot-giro", "h-wai-kru"]],
].map(([nome, cor, ponta, khan, aulasMin, tecnicas], i) => ({ id: `gr${i + 1}`, ordem: i + 1, nome, cor, ponta, khan, mesesMin: 0, aulasMin, tecnicas }));

function ordenarSistema(sistema) { return (sistema || []).slice().sort((a, b) => a.ordem - b.ordem); }

function mesesEntre(isoA, isoB) {
  if (!isoA || !isoB) return 0;
  const a = new Date(isoA + "T12:00:00"), b = new Date(isoB + "T12:00:00");
  let m = (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth());
  if (b.getDate() < a.getDate()) m--;
  return Math.max(0, m);
}

function graduacaoDoAluno(aluno, sistema) {
  const lista = ordenarSistema(sistema);
  let i = lista.findIndex((g) => g.id === aluno.graduacaoId);
  if (i < 0 && aluno.graduacao) i = lista.findIndex((g) => g.nome === aluno.graduacao);
  return { lista, indice: i, atual: i >= 0 ? lista[i] : null, proxima: lista[i + 1] || null };
}

/* aulas creditadas para quem já chega numa faixa: soma das aulas exigidas até ela (ex.: Vermelha = 50 + 50 = 100) */
function aulasCreditoFaixa(sistema, graduacaoId) {
  const lista = ordenarSistema(sistema), i = lista.findIndex((g) => g.id === graduacaoId);
  return i < 0 ? 0 : lista.slice(0, i + 1).reduce((s, g) => s + (Number(g.aulasMin) || 0), 0);
}

function explicarCredito(sistema, graduacaoId) {
  const lista = ordenarSistema(sistema), i = lista.findIndex((g) => g.id === graduacaoId);
  if (i <= 0) return "Faixa inicial: sem aulas creditadas.";
  const partes = lista.slice(1, i + 1).map((g) => `${g.nome.replace("Prajied ", "")} ${g.aulasMin}`);
  return `${partes.join(" + ")} = ${aulasCreditoFaixa(sistema, graduacaoId)} aulas`;
}

function nomeHabilidade(id) {
  const h = (typeof HABILIDADES !== "undefined" ? HABILIDADES : []).find((x) => x.id === id);
  if (h) return h.nome;
  const g = (typeof GOLPES !== "undefined" ? GOLPES : []).find((x) => x.id === id);
  return g ? g.nome : id;
}

/* o tempo com a matrícula pausada não conta como tempo de treino: recua a data de referência pelos dias parados */
function descontarPausas(aluno, desde, hojeIso) {
  let dp = 0;
  try { dp = (typeof diasPausados === "function" ? diasPausados : require("./pausa.js").diasPausados)(aluno, desde, hojeIso); } catch (e) { dp = 0; }
  if (!dp) return hojeIso;
  const d = new Date(hojeIso + "T12:00:00"); d.setDate(d.getDate() - dp);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/* progresso para a próxima faixa: aulas desde a última graduação + habilidades dominadas (+ tempo, se configurado) */
function progressoGraduacao(aluno, sistema, aulas, _golpes, hojeIso) {
  const { atual, proxima } = graduacaoDoAluno(aluno, sistema);
  const desde = aluno.dataGraduacao || aluno.matricula || null;
  const aulasFeitas = aulas.filter((a) => (!desde || a.data >= desde) && (a.presencas || {})[aluno.id] === "P").length;
  const meses = desde ? mesesEntre(desde, descontarPausas(aluno, desde, hojeIso)) : 0;
  if (!proxima) {
    return { atual, proxima: null, maximo: true, desde, aulasFeitas, meses, progresso: 100, tecnicas: [], faltando: [], aprovadas: 0,
      mensagem: atual ? "Graduação máxima do sistema." : "Defina a graduação do aluno no cadastro." };
  }
  const nota = (id) => (typeof notaHab === "function" ? notaHab(aluno, id) : ((aluno.habilidades || {})[id] || ((aluno.tecnicas || {})[id] === "A" ? 3 : 0)));
  const tecnicas = (proxima.tecnicas || []).map((id) => ({ id, nome: nomeHabilidade(id), nota: nota(id), status: nota(id) === 3 ? "A" : nota(id) ? "D" : "" }));
  const aprovadas = tecnicas.filter((t) => t.nota === 3).length;
  const cAulas = proxima.aulasMin ? Math.min(1, aulasFeitas / proxima.aulasMin) : 1;
  const cTempo = proxima.mesesMin ? Math.min(1, meses / proxima.mesesMin) : 1;
  const cTec = tecnicas.length ? aprovadas / tecnicas.length : 1;
  const pesos = proxima.mesesMin ? [0.4, 0.2, 0.4] : [0.5, 0, 0.5];
  const progresso = Math.round((pesos[0] * cAulas + pesos[1] * cTempo + pesos[2] * cTec) * 100);
  const faltando = [];
  if (cAulas < 1) faltando.push(`${proxima.aulasMin - aulasFeitas} aula(s)`);
  if (cTempo < 1) faltando.push(`${proxima.mesesMin - meses} mês(es) de tempo mínimo`);
  if (cTec < 1) faltando.push(`dominar ${tecnicas.length - aprovadas} habilidade(s)`);
  return { atual, proxima, maximo: false, desde, aulasFeitas, meses, tecnicas, aprovadas, progresso, faltando,
    componentes: { aulas: Math.round(cAulas * 100), tempo: Math.round(cTempo * 100), tecnicas: Math.round(cTec * 100) },
    requisitosOk: !faltando.length,
    mensagem: faltando.length ? `Faltam: ${faltando.join(", ")}.` : "Requisitos mínimos atingidos — recomendação de avaliação pelo professor." };
}

if (typeof module !== "undefined") {
  module.exports = Object.assign(module.exports || {}, { SISTEMA_PADRAO, progressoGraduacao, graduacaoDoAluno, mesesEntre, ordenarSistema });
}
