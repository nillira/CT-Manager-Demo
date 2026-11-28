"use strict";
/* =========================================================================
   AÇÕES: treino por voz, treino funcional, número de alunos, bloco extra e avaliação rápida
   ========================================================================= */
Object.assign(ACOES, {
  /* ---------------- treino por voz */
  vozNivel: (el) => { configVoz().nivel = Number(el.dataset.n); render(); },
  vozFase: (el) => {
    const v = configVoz(), i = Number(el.dataset.i), a = v.fases.ativas;
    v.fases.ativas = a.includes(i) ? a.filter((x) => x !== i) : a.concat([i]).sort((x, y) => x - y);
    render();
  },
  vozTestar: () => {
    const v = configVoz(); Voz.cfg = Object.assign({}, v);
    if (!vozDisponivel()) { toast("Este navegador não tem voz disponível.", true); return; }
    Voz.falar(`Guarda alta! ${comboVozTexto(FASES_VOZ[v.nivel][0].combos[2] || FASES_VOZ[v.nivel][0].combos[0], v.numeros)}`, v.taxa);
  },
  vozIniciar: () => { const v = configVoz(); if (v.fases.ativas.length) Voz.iniciar(v); },
  vozEncerrar: () => Voz.encerrar(),
  vozPausar: () => Voz.pausar(),
  vozPular: () => Voz.pularFase(),
  vozRitmo: (el) => Voz.ritmo(Number(el.dataset.d)),

  /* ---------------- gerador: modalidade, bloco extra e cronômetro do treino funcional */
  gerModalidade: (el) => { estado.gerador.modalidade = el.dataset.m; render(); },
  addBloco: (el) => {
    const t = estado.treinoAtual; if (!t) return;
    const bloco = blocoGrupoParaTreino(t, el.dataset.o, { golpes: golpesTodos(), alongamentos: alongTodos(), aquecimentos: aquecTodos() });
    const pos = t.blocos.findIndex((b) => b.tipo === "rounds" || b.tipo === "wod");
    t.blocos.splice(pos < 0 ? t.blocos.length - 1 : pos, 0, bloco);
    t.duracao += bloco.min;
    estado.treinoSalvo = false;
    toast(`${bloco.nome} adicionado (+${bloco.min} min).`); render();
  },
  removerBloco: (el) => {
    const t = estado.treinoAtual, i = Number(el.dataset.i);
    if (!t || !t.blocos[i] || t.blocos[i].tipo !== "grupo") return;
    t.duracao -= t.blocos[i].min; t.blocos.splice(i, 1); estado.treinoSalvo = false; render();
  },
  cronWod: () => { const t = estado.treinoAtual, b = t && t.blocos.find((x) => x.tipo === "wod"); if (b) Relogio.abrir(fasesWod(b), b.formato.split(" — ")[0]); },

  /* ---------------- avaliação rápida */
  avalNota: (el) => {
    const s = estado.avalTurma, a = alunoPorId(el.dataset.id), n = Number(el.dataset.n);
    const atual = s.notas[a.id] !== undefined ? s.notas[a.id] : notaHab(a, s.hab);
    const novo = atual === n ? 0 : n;
    if (novo === notaHab(a, s.hab)) delete s.notas[a.id]; else s.notas[a.id] = novo;
    const y = window.scrollY; render(); window.scrollTo(0, y);
  },
  avalNavegar: async (el) => {
    const s = estado.avalTurma;
    if (Object.keys(s.notas).length && !(await confirmar("Há notas não salvas nesta técnica. Salvar antes de trocar?", { textoOk: "Salvar e continuar" }))) return;
    if (Object.keys(s.notas).length) await salvarAvaliacaoTurma();
    const habs = HABILIDADES.filter((h) => h.cat === s.cat), i = habs.findIndex((h) => h.id === s.hab) + Number(el.dataset.d);
    if (habs[i]) { s.hab = habs[i].id; render(); }
  },
  avalSalvar: () => salvarAvaliacaoTurma(),
  avalDescartar: () => { estado.avalTurma.notas = {}; render(); },
});

async function salvarAvaliacaoTurma() {
  const s = estado.avalTurma, nomeHab = (HABILIDADES.find((h) => h.id === s.hab) || {}).nome;
  let ok = 0;
  for (const [id, n] of Object.entries(s.notas)) {
    const a = alunoPorId(id); if (!a) continue;
    const habilidades = Object.assign({}, a.habilidades || {});
    if (n) habilidades[s.hab] = n; else delete habilidades[s.hab];
    const r = resumoHabilidades(Object.assign({}, a, { habilidades, tecnicas: {} }));
    const snaps = (a.avaliacoesTecnicas || []).slice();
    const hoje = snaps.findIndex((t) => t.data === hojeISO() && t.rapida);
    const snap = { id: hoje >= 0 ? snaps[hoje].id : uid("t"), data: hojeISO(), rapida: true, avaliador: (estado.usuario || {}).nome || "", geral: r.geral,
      resumo: Object.fromEntries(r.porCat.map((c) => [c.id, c.pct])), obs: "Avaliação rápida da turma" };
    if (hoje >= 0) snaps[hoje] = snap; else snaps.push(snap);
    try { await Store.salvar("alunos", Object.assign({}, a, { habilidades, tecnicas: {}, avaliacoesTecnicas: snaps.slice(-300) })); ok++; } catch (e) { break; }
  }
  s.notas = {};
  toast(`${ok} aluno(s) avaliado(s) em ${nomeHab}.`);
  render();
}

document.addEventListener("change", (e) => {
  const el = e.target;
  if (el.dataset.voz) {
    const v = configVoz(), k = el.dataset.voz;
    v[k] = k === "numeros" ? el.checked : k === "modo" ? el.value : Number(el.value);
    render();
  } else if (el.dataset.aval) {
    const s = estado.avalTurma;
    if (Object.keys(s.notas).length && el.dataset.aval !== "turmaId") toast("Notas não salvas foram descartadas.");
    if (el.dataset.aval !== "turmaId") s.notas = {};
    s[el.dataset.aval] = el.value;
    if (el.dataset.aval === "cat") s.hab = "";
    render();
  }
});
document.addEventListener("input", (e) => {
  const el = e.target;
  if (el.dataset.voz === "intervalo" || el.dataset.voz === "taxa") {
    configVoz()[el.dataset.voz] = Number(el.value);
    const rot = el.closest("label").querySelector("b");
    if (rot) rot.textContent = el.dataset.voz === "taxa" ? `${numBr(Number(el.value), 1)}×` : (Number(el.value) <= 3 ? "Rápido" : Number(el.value) <= 5 ? "Médio" : "Lento");
  }
});
