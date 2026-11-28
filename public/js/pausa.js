"use strict";
/* =========================================================================
   PAUSA DE MATRÍCULA — regras puras (usadas pelo servidor e pelo navegador)
   Enquanto a matrícula está pausada não há cobrança. Ao retomar, os dias já pagos "correm":
   o próximo vencimento é empurrado pela quantidade de dias que o aluno ficou fora.
   Ex.: pagou a mensalidade que vence dia 10/12 e pausou em 20/11 → ao voltar em 04/01 (45 dias fora),
   o próximo vencimento passa de 10/12 para 24/01.
   ========================================================================= */
const MOTIVOS_PAUSA = ["Doença ou lesão", "Viagem", "Trabalho ou estudos", "Questões financeiras", "Outro"];

const p2 = (n) => String(n).padStart(2, "0");
const isoData = (iso) => new Date(String(iso).slice(0, 10) + "T12:00:00");
const dataIso = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
function somarDias(iso, n) { const d = isoData(iso); d.setDate(d.getDate() + n); return dataIso(d); }
function dias_entre(a, b) { return Math.round((isoData(b) - isoData(a)) / 86400000); }
function proximaCompetencia(c) { const [y, m] = c.split("-").map(Number); return m === 12 ? `${y + 1}-01` : `${y}-${p2(m + 1)}`; }
function vencimentoDaCompetencia(comp, dia) {
  const [y, m] = comp.split("-").map(Number), ultimo = new Date(y, m, 0).getDate();
  return `${comp}-${p2(Math.min(Number(dia) || 10, ultimo))}`;
}
function somarMeses(iso, n) {
  const [y, m, d] = iso.split("-").map(Number), alvo = new Date(y, m - 1 + n, 1), ultimo = new Date(alvo.getFullYear(), alvo.getMonth() + 1, 0).getDate();
  return `${alvo.getFullYear()}-${p2(alvo.getMonth() + 1)}-${p2(Math.min(d, ultimo))}`;
}

/* o que acontece com a cobrança quando o aluno volta da pausa */
function planoRetomada({ aluno, mensalidades, inicio, retorno }) {
  const p = aluno.mensalidade || {};
  const dias = Math.max(0, dias_entre(inicio, retorno));
  const base = { dias, inicio, retorno, cobranca: false, origem: null, proximoVencimento: null, diasPagosRestantes: 0, alteracoes: [], novoDia: null, apartirDe: null };
  if (!p || p.isento || !(Number(p.valor) > 0)) return base;
  const lista = (mensalidades || []).filter((m) => m.alunoId === aluno.id);
  const dia = Number(p.dia) || 10;
  const futuras = lista.filter((m) => m.status === "aberta" && m.vencimento >= inicio).sort((x, y) => x.vencimento.localeCompare(y.vencimento));
  const ultimaComp = lista.reduce((mx, m) => (m.competencia > mx ? m.competencia : mx), "");

  let origem = null;
  if (futuras.length) origem = futuras[0].vencimento;
  else if (ultimaComp) {
    let c = proximaCompetencia(ultimaComp), v = vencimentoDaCompetencia(c, dia);
    while (v < inicio) { c = proximaCompetencia(c); v = vencimentoDaCompetencia(c, dia); }
    origem = v;
  }
  if (!origem) {   // nunca foi cobrado: a cobrança começa no primeiro vencimento depois da volta
    let c = retorno.slice(0, 7), v = vencimentoDaCompetencia(c, dia);
    if (v < retorno) { c = proximaCompetencia(c); v = vencimentoDaCompetencia(c, dia); }
    return { ...base, cobranca: true, proximoVencimento: v, novoDia: Math.min(28, Number(v.slice(8))), apartirDe: v.slice(0, 7) };
  }
  if (!dias) return { ...base, cobranca: true, origem, proximoVencimento: origem, diasPagosRestantes: Math.max(0, dias_entre(inicio, origem)) };

  const proximo = somarDias(origem, dias);
  const usadas = new Set(lista.filter((m) => !futuras.includes(m)).map((m) => m.competencia));
  const alteracoes = futuras.map((m, i) => {
    const venc = i === 0 ? proximo : somarMeses(proximo, i);
    let comp = venc.slice(0, 7);
    while (usadas.has(comp)) comp = proximaCompetencia(comp);
    usadas.add(comp);
    return { id: m.id, de: { vencimento: m.vencimento, competencia: m.competencia }, para: { vencimento: venc, competencia: comp } };
  });
  return { ...base, cobranca: true, origem, proximoVencimento: proximo, diasPagosRestantes: Math.max(0, dias_entre(inicio, origem)), alteracoes,
    novoDia: Math.min(28, Number(proximo.slice(8))), apartirDe: proximo.slice(0, 7) };
}

/* dias que o aluno ficou pausado dentro do intervalo [desde, ate] (para não contar o tempo parado na graduação) */
function diasPausados(aluno, desde, ate) {
  const periodos = (aluno.pausas || []).map((x) => [x.inicio, x.fim]);
  if (aluno.pausa && aluno.pausa.inicio) periodos.push([aluno.pausa.inicio, ate]);
  return periodos.reduce((s, [i, f]) => {
    const ini = desde && desde > i ? desde : i, fim = f > ate ? ate : f;
    return s + Math.max(0, dias_entre(ini, fim));
  }, 0);
}

if (typeof module !== "undefined") {
  module.exports = Object.assign(module.exports || {}, { MOTIVOS_PAUSA, somarDias, dias_entre, proximaCompetencia, vencimentoDaCompetencia, planoRetomada, diasPausados });
}
