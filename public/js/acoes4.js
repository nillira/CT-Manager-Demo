"use strict";
/* =========================================================================
   AÇÕES: turmas, matrícula, cronograma, visitantes na chamada e aula extra
   ========================================================================= */
function abrirChamadaDe(aula) {
  estado.chamada.aula = aula; estado.chamada.busca = ""; estado.chamada.visitante = "";
  ir("chamada");
}

/* alunos que aparecem na chamada: matriculados da turma + visitantes adicionados + quem já tem presença marcada */
function alunosDaChamada() {
  const aula = estado.chamada.aula, ids = new Set(Object.keys(aula.presencas)), extras = new Set(aula.extras || []);
  const turma = aula.turmaId ? turmaPorId(aula.turmaId) : null;
  const matric = turma ? new Set(alunosDaTurma(turma.id).map((a) => a.id)) : null;
  return estado.alunos.filter((a) => ids.has(a.id) || extras.has(a.id) || (matric ? matric.has(a.id) : emAtividade(a)));
}

function lerHorarios(f) {
  return $$("[data-linha-horario]", f).map((l) => ({ dia: Number($("[name=h_dia]", l).value), inicio: $("[name=h_inicio]", l).value, fim: $("[name=h_fim]", l).value }));
}

Object.assign(ACOES, {
  novaTurma: () => abrirModalForm("Nova turma", "turma", formTurmaHtml({}), "Criar turma", 760),
  editarTurma: (el) => { const t = turmaPorId(el.dataset.id); if (t) abrirModalForm(`Editar ${t.nome}`, "turma", formTurmaHtml(t), "Salvar", 760); },
  abrirTurma: (el) => ir("turma", { turmaId: el.dataset.id }),
  adicionarHorario: () => {
    const box = $("#horarios"), ultima = $$("[data-linha-horario]", box).pop();
    const nova = ultima.cloneNode(true);
    $("[name=h_dia]", nova).value = String((Number($("[name=h_dia]", ultima).value) + 2) % 7);
    $("[name=h_inicio]", nova).value = $("[name=h_inicio]", ultima).value; $("[name=h_fim]", nova).value = $("[name=h_fim]", ultima).value;
    box.appendChild(nova);
  },
  removerHorario: (el) => {
    const linhas = $$("[data-linha-horario]");
    if (linhas.length <= 1) { toast("A turma precisa de pelo menos um horário.", true); return; }
    el.closest("[data-linha-horario]").remove();
  },
  excluirTurma: async (el) => {
    const t = turmaPorId(el.dataset.id);
    if (!t || !(await confirmar(`Excluir a turma ${t.nome}? Os alunos perdem esta matrícula, mas o histórico de aulas e presenças é mantido.`, { textoOk: "Excluir turma", perigo: true }))) return;
    try { await Store.remover("turmas", t.id); } catch (e) { return; }
    estado.alunos.forEach((a) => { if ((a.turmas || []).includes(t.id)) a.turmas = a.turmas.filter((x) => x !== t.id); });
    toast("Turma excluída."); ir("turmas");
  },
  matricularAlunos: (el) => { const t = turmaPorId(el.dataset.id); if (t) abrirModalForm(`Matricular — ${t.nome}`, "matricula", formMatriculaHtml(t), "Salvar matrículas", 640); },
  desmatricular: async (el) => {
    const a = alunoPorId(el.dataset.id), t = turmaPorId(el.dataset.t);
    if (a && t && (await confirmar(`Remover ${a.nome} da turma ${t.nome}?`, { textoOk: "Remover" })))
      salvarAlunoParcial(a.id, { turmas: (a.turmas || []).filter((x) => x !== t.id) }, "Matrícula removida.");
  },
  chamadaSessao: (el) => {
    const t = turmaPorId(el.dataset.id); if (!t) return;
    if (el.dataset.futuro) { toast(`A chamada desta aula fica disponível no dia ${fmtData(el.dataset.data)}.`); return; }
    const data = el.dataset.data || hojeISO(), existente = aulaRegistrada(t.id, data, el.dataset.inicio);
    abrirChamadaDe(existente ? limparObjeto(Object.assign({ presencas: {} }, existente))
      : novaAula({ turmaId: t.id, turma: t.nome, data, horario: el.dataset.inicio, tipo: t.tipo || "Técnico" }));
  },
  chamadaTurmaHoje: (el) => {
    const t = turmaPorId(el.dataset.id); if (!t) return;
    const hoje = (t.horarios || []).filter((h) => h.dia === new Date().getDay()).sort((a, b) => a.inicio.localeCompare(b.inicio));
    const h = hoje.find((x) => !aulaRegistrada(t.id, hojeISO(), x.inicio)) || hoje[0];
    const existente = h && aulaRegistrada(t.id, hojeISO(), h.inicio);
    abrirChamadaDe(existente ? limparObjeto(Object.assign({ presencas: {} }, existente))
      : novaAula({ turmaId: t.id, turma: t.nome, horario: h ? h.inicio : horaAgora(), tipo: t.tipo || "Técnico" }));
  },
  abrirAulaNaChamada: (el) => { const x = estado.aulas.find((a) => a.id === el.dataset.id); if (x) abrirChamadaDe(limparObjeto(Object.assign({ presencas: {} }, x))); },
  addVisitante: (el) => {
    const aula = estado.chamada.aula;
    aula.extras = (aula.extras || []).concat([el.dataset.id]);
    aula.presencas[el.dataset.id] = "P";
    estado.chamada.visitante = "";
    render();
  },
  todosPresentes: () => {
    const c = estado.chamada, termo = c.busca.trim().toLowerCase();
    alunosDaChamada().filter((a) => emAtividade(a) && (!c.nivel || Number(a.nivel) === c.nivel) && (!termo || a.nome.toLowerCase().includes(termo)))
      .forEach((a) => { if (!c.aula.presencas[a.id]) c.aula.presencas[a.id] = "P"; });
    render();
  },
  aulaExtra: (el) => { const a = alunoPorId(el.dataset.id); if (a) abrirModalForm(`Aula extra — ${a.nome}`, "aulaExtra", formAulaExtraHtml(a), "Registrar aula", 640); },
  gerOrg: (el) => { estado.gerador.organizacao = el.dataset.o; render(); },
});

Object.assign(FORMS, {
  turma: async (f) => {
    const fd = new FormData(f), v = (k) => String(fd.get(k) || "").trim();
    if (v("nome").length < 2) return erroForm(f, "Informe o nome da turma.");
    const horarios = lerHorarios(f);
    if (horarios.some((h) => !h.inicio || !h.fim || h.fim <= h.inicio)) return erroForm(f, "Confira os horários: o fim deve ser depois do início.");
    const id = v("id") || uid("tu"), anterior = turmaPorId(id) || {};
    const t = Object.assign({}, anterior, { id, nome: v("nome"), nivel: Number(v("nivel")) || 0, professor: v("professor"), capacidade: v("capacidade") ? Number(v("capacidade")) : null,
      tipo: v("tipo"), local: v("local"), cor: v("cor"), ativa: fd.get("ativa") === "on", obs: v("obs"), horarios });
    try { await Store.salvar("turmas", t); } catch (e) { return; }
    fecharModal(); toast(anterior.id ? "Turma atualizada." : "Turma criada. Agora matricule os alunos.");
    if (!anterior.id) ir("turma", { turmaId: id }); else render();
  },
  matricula: async (f) => {
    const fd = new FormData(f), turmaId = String(fd.get("turmaId")), marcados = new Set(fd.getAll("alunos"));
    const t = turmaPorId(turmaId);
    const alterar = estado.alunos.filter((a) => marcados.has(a.id) !== (a.turmas || []).includes(turmaId));
    if (t && t.capacidade && marcados.size > t.capacidade && !(await confirmar(`A turma tem capacidade para ${t.capacidade} e você marcou ${marcados.size}. Salvar mesmo assim?`, { textoOk: "Salvar" }))) return;
    let ok = 0;
    for (const a of alterar) {
      const turmas = marcados.has(a.id) ? (a.turmas || []).concat([turmaId]) : (a.turmas || []).filter((x) => x !== turmaId);
      try { await Store.salvar("alunos", Object.assign({}, a, { turmas })); ok++; } catch (e) { break; }
    }
    fecharModal(); toast(`${ok} matrícula(s) atualizada(s).`); render();
  },
  aulaExtra: async (f) => {
    const fd = new FormData(f), a = alunoPorId(String(fd.get("alunoId")));
    if (!a) return;
    const data = String(fd.get("data") || ""), turmaId = String(fd.get("turmaId") || ""), t = turmaPorId(turmaId);
    if (!data || data > hojeISO()) return erroForm(f, "Informe a data (não pode ser no futuro).");
    const aula = { id: uid("u"), data, horario: String(fd.get("horario") || ""), turmaId: t ? t.id : "", turma: t ? t.nome : "",
      tipo: String(fd.get("tipo")), treinoId: "", obs: String(fd.get("obs") || "").trim(), presencas: { [a.id]: "P" }, criadoEm: new Date().toISOString() };
    try { await Store.salvar("aulas", aula); } catch (e) { return; }
    fecharModal(); toast(`${aula.tipo} registrada para ${a.nome.split(" ")[0]}.`); render();
  },
});

document.addEventListener("change", (e) => {
  const el = e.target;
  if (el.matches("[data-chamada-turma]") && estado.chamada.aula) {
    const t = turmaPorId(el.value), aula = estado.chamada.aula;
    aula.turmaId = t ? t.id : ""; aula.turma = t ? t.nome : "";
    if (t && t.tipo) aula.tipo = t.tipo;
    render();
  } else if (el.matches("#modal [name=graduacaoId]")) {
    const inp = $("#modal [name=aulasAnteriores]");
    if (inp && (inp.value === "" || Number(inp.value) === Number(inp.dataset.autoValor))) {
      const credito = aulasCreditoFaixa(estado.sistemaGrad, el.value);
      inp.value = credito; inp.dataset.autoValor = credito;
    }
    const exp = $("#credito-explica");
    if (exp) exp.textContent = `${explicarCredito(estado.sistemaGrad, el.value)}. Conta no total e para o sparring — pode ajustar.`;
  }
});
document.addEventListener("input", (e) => {
  const el = e.target;
  if (el.dataset.filtroLocal === "matricula") {
    const termo = el.value.trim().toLowerCase();
    $$(".matricula-item").forEach((x) => { x.hidden = termo && !x.dataset.nome.includes(termo); });
  } else if (el.dataset.filtro === "chamada.visitante") {
    estado.chamada.visitante = el.value;
    const pos = el.selectionStart; render();
    const novo = $("[data-filtro='chamada.visitante']"); if (novo) { novo.focus(); try { novo.setSelectionRange(pos, pos); } catch (er) { /* ok */ } }
  }
});
