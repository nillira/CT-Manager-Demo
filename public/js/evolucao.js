/* =========================================================================
   PRESENÇA E EVOLUÇÃO (lógica pura, sem acesso à página)
   presencas da aula: { alunoId: "P" | "F" | "J" }  (P presente, F falta, J falta justificada)
   ========================================================================= */
const STATUS_PRESENCA = { P: "Presente", F: "Falta", J: "Justificada" };
const MESES_CURTOS = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

function isoDe(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function isoMenosDias(dias, hoje = new Date()) {
  const d = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - dias);
  return isoDe(d);
}
function diasEntre(isoA, isoB) {
  return Math.round((new Date(isoB + "T12:00:00") - new Date(isoA + "T12:00:00")) / 86400000);
}

function estatisticasPresenca(alunoId, aulas, desde = null) {
  let P = 0, F = 0, J = 0, ultimaPresenca = null;
  for (const a of aulas) {
    if (desde && a.data < desde) continue;
    const s = (a.presencas || {})[alunoId];
    if (s === "P") { P++; if (!ultimaPresenca || a.data > ultimaPresenca) ultimaPresenca = a.data; }
    else if (s === "F") F++;
    else if (s === "J") J++;
  }
  const base = P + F;
  return { presencas: P, faltas: F, justificadas: J, registros: P + F + J, pct: base ? Math.round((P * 100) / base) : null, ultimaPresenca };
}

/* presenças seguidas mais recentes (faltas justificadas não interrompem) */
function sequenciaPresencas(alunoId, aulas) {
  const lista = aulas.filter((a) => (a.presencas || {})[alunoId])
    .sort((x, y) => (y.data + (y.horario || "")).localeCompare(x.data + (x.horario || "")));
  let seq = 0;
  for (const a of lista) {
    const s = a.presencas[alunoId];
    if (s === "P") seq++;
    else if (s === "F") break;
  }
  return seq;
}

function frequenciaMensal(alunoId, aulas, meses = 6, hoje = new Date()) {
  const saida = [];
  for (let i = meses - 1; i >= 0; i--) {
    const d = new Date(hoje.getFullYear(), hoje.getMonth() - i, 1);
    const chave = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    let P = 0, F = 0;
    aulas.forEach((a) => {
      if (String(a.data).slice(0, 7) !== chave) return;
      const s = (a.presencas || {})[alunoId];
      if (s === "P") P++; else if (s === "F") F++;
    });
    saida.push({ chave, rotulo: `${MESES_CURTOS[d.getMonth()]}/${String(d.getFullYear()).slice(2)}`, presencas: P, faltas: F,
      pct: P + F ? Math.round((P * 100) / (P + F)) : null });
  }
  return saida;
}

function presencaGeral(aulas, alunosIds, desde) {
  let P = 0, F = 0;
  const ids = new Set(alunosIds);
  aulas.forEach((a) => {
    if (desde && a.data < desde) return;
    Object.entries(a.presencas || {}).forEach(([id, s]) => { if (!ids.has(id)) return; if (s === "P") P++; else if (s === "F") F++; });
  });
  return P + F ? Math.round((P * 100) / (P + F)) : null;
}

function avaliacoesOrdenadas(aluno) {
  return (aluno.avaliacoes || []).slice().sort((x, y) => String(x.data).localeCompare(String(y.data)));
}

function diferenca(de, para, campo) {
  const a = de ? Number(de[campo]) : NaN, b = para ? Number(para[campo]) : NaN;
  if (!de || !para || de[campo] == null || para[campo] == null || isNaN(a) || isNaN(b)) return null;
  return { de: a, para: b, dif: Math.round((b - a) * 10) / 10, pct: a ? Math.round(((b - a) / a) * 1000) / 10 : null };
}

/* compara duas avaliações (a primeira deve ser a mais antiga) */
function compararAvaliacoes(de, para, altura) {
  if (!de || !para) return null;
  const imcDe = calcularImc(de.peso, altura), imcPara = calcularImc(para.peso, altura);
  return {
    de: de.data, para: para.data, dias: diasEntre(de.data, para.data),
    peso: diferenca(de, para, "peso"), cintura: diferenca(de, para, "cintura"), gordura: diferenca(de, para, "gordura"),
    imc: imcDe != null && imcPara != null ? { de: imcDe, para: imcPara, dif: Math.round((imcPara - imcDe) * 10) / 10 } : null,
  };
}

/* primeira e última avaliação que tenham o campo informado */
function extremosCampo(lista, campo) {
  const com = lista.filter((v) => v[campo] != null && v[campo] !== "");
  return com.length >= 2 ? [com[0], com[com.length - 1]] : null;
}

function kg(n) { return `${Math.abs(n).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} kg`; }
function cm(n) { return `${Math.abs(n).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} cm`; }
function dataCurta(iso) { const [a, m, d] = String(iso).split("-"); return `${d}/${m}/${a}`; }

/* análise completa do aluno: compara avaliações e frequência e gera mensagens claras */
function analisarEvolucao(aluno, aulas, hoje = new Date()) {
  const lista = avaliacoesOrdenadas(aluno);
  const objetivo = aluno.objetivo || "";
  const msgs = [];
  const add = (tipo, texto, forte = false) => msgs.push({ tipo, texto, forte });

  // ---------------------------------------------------------- peso (período completo)
  const ext = extremosCampo(lista, "peso");
  const peso = ext ? diferenca(ext[0], ext[1], "peso") : null;
  if (peso) {
    const desde = `desde ${dataCurta(ext[0].data)} (${kg(peso.de).replace(" kg", "")} → ${kg(peso.para)})`;
    const pct = peso.pct != null ? ` · ${Math.abs(peso.pct).toLocaleString("pt-BR")}%` : "";
    if (objetivo === "Ganho de massa") {
      if (peso.dif >= 0.5) add("bom", `Ganhou ${kg(peso.dif)}${pct} ${desde}`);
      else if (peso.dif <= -0.5) add("atencao", `Perdeu ${kg(peso.dif)}${pct} ${desde} — objetivo é ganho de massa`, true);
      else add("neutro", `Peso estável ${desde}`);
    } else if (objetivo === "Emagrecimento") {
      if (peso.dif <= -0.5) add("bom", `Perdeu ${kg(peso.dif)}${pct} ${desde}`);
      else if (peso.dif >= 0.5) add("atencao", `Ganhou ${kg(peso.dif)}${pct} ${desde} — objetivo é emagrecimento`, true);
      else add("neutro", `Peso estável ${desde}`);
    } else if (Math.abs(peso.pct || 0) <= 3) {
      add("bom", `Peso estável ${desde}`);
    } else {
      add("neutro", `${peso.dif < 0 ? "Perdeu" : "Ganhou"} ${kg(peso.dif)}${pct} ${desde}`);
    }
    const imcAtual = calcularImc(peso.para, aluno.altura);
    if (imcAtual != null && imcAtual < 18.5 && peso.dif < 0) add("atencao", "IMC abaixo de 18,5 com perda de peso — acompanhe com profissional de saúde", true);
  }

  // ---------------------------------------------------------- última mudança
  const comPeso = lista.filter((v) => v.peso != null);
  const recente = comPeso.length >= 3 ? diferenca(comPeso[comPeso.length - 2], comPeso[comPeso.length - 1], "peso") : null;
  if (recente && Math.abs(recente.dif) >= 0.3) {
    add("neutro", `Na última avaliação: ${recente.dif < 0 ? "−" : "+"}${kg(recente.dif)} em relação à anterior`);
  }

  // ---------------------------------------------------------- cintura e gordura
  const extC = extremosCampo(lista, "cintura");
  const cintura = extC ? diferenca(extC[0], extC[1], "cintura") : null;
  if (cintura) {
    if (cintura.dif <= -1) add("bom", `Reduziu ${cm(cintura.dif)} de cintura desde ${dataCurta(extC[0].data)}`);
    else if (cintura.dif >= 1) add(objetivo === "Ganho de massa" ? "neutro" : "atencao", `Aumentou ${cm(cintura.dif)} de cintura desde ${dataCurta(extC[0].data)}`);
  }
  const extG = extremosCampo(lista, "gordura");
  const gordura = extG ? diferenca(extG[0], extG[1], "gordura") : null;
  if (gordura) {
    if (gordura.dif <= -0.5) add("bom", `Percentual de gordura caiu ${Math.abs(gordura.dif).toLocaleString("pt-BR")} pontos`);
    else if (gordura.dif >= 0.5) add("atencao", `Percentual de gordura subiu ${gordura.dif.toLocaleString("pt-BR")} pontos`);
  }

  // ---------------------------------------------------------- frequência
  const freq30 = estatisticasPresenca(aluno.id, aulas, isoMenosDias(30, hoje));
  const freqTotal = estatisticasPresenca(aluno.id, aulas);
  const sequencia = sequenciaPresencas(aluno.id, aulas);
  if (freq30.presencas + freq30.faltas >= 4) {
    if (freq30.pct >= 75) add("bom", `Frequência de ${freq30.pct}% nos últimos 30 dias (${freq30.presencas} aulas)`);
    else if (freq30.pct < 60) add("atencao", `Frequência baixa: ${freq30.pct}% nos últimos 30 dias (${freq30.faltas} faltas)`);
    else add("neutro", `Frequência de ${freq30.pct}% nos últimos 30 dias`);
  } else if (freq30.registros) {
    add("neutro", `${freq30.presencas} presença(s) nos últimos 30 dias`);
  } else if (freqTotal.registros) {
    add("atencao", `Sem presença registrada nos últimos 30 dias${freqTotal.ultimaPresenca ? ` (última em ${dataCurta(freqTotal.ultimaPresenca)})` : ""}`);
  }
  if (sequencia >= 5) add("bom", `${sequencia} presenças seguidas`);

  // ---------------------------------------------------------- avaliação atrasada
  const ultima = lista[lista.length - 1];
  const diasUltima = ultima ? diasEntre(ultima.data, isoDe(hoje)) : null;
  if (emAtividade(aluno) && (diasUltima == null || diasUltima > 90)) {
    add("atencao", ultima ? `Última avaliação há ${diasUltima} dias — hora de reavaliar` : "Ainda não tem avaliação registrada");
  }

  const bons = msgs.filter((m) => m.tipo === "bom").length, atencoes = msgs.filter((m) => m.tipo === "atencao").length;
  const temDados = !!(peso || cintura || gordura || freqTotal.registros);
  let status = "estavel";
  if (!temDados) status = "sem-dados";
  else if (msgs.some((m) => m.forte) || atencoes > bons) status = "atencao";
  else if (bons > 0) status = "evoluindo";
  else if (atencoes) status = "atencao";
  const titulos = { evoluindo: "Evoluindo", estavel: "Estável", atencao: "Precisa de atenção", "sem-dados": "Sem dados suficientes" };
  return { status, titulo: titulos[status], mensagens: msgs, peso, cintura, gordura, recente, freq30, freqTotal, sequencia,
    avaliacoes: lista, ultima, diasUltima, pesoAtual: (comPeso[comPeso.length - 1] || {}).peso ?? aluno.peso ?? null };
}

if (typeof module !== "undefined") {
  module.exports = Object.assign(module.exports || {}, { estatisticasPresenca, sequenciaPresencas, frequenciaMensal, presencaGeral,
    compararAvaliacoes, analisarEvolucao, isoMenosDias });
}
