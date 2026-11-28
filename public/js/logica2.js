/* =========================================================================
   LÓGICA 2: treino funcional/livre (crossfit, agilidade, corrida),
   ajuste pelo número de alunos e bloco extra em dupla/trio
   ========================================================================= */

/* orientações conforme o tamanho da turma */
function orientacaoGrupo(n, organizacao) {
  const obs = [];
  n = Number(n) || 0;
  if (!n) return { obs, porte: "medio" };
  const porte = n <= 4 ? "pequeno" : n >= 10 ? "grande" : "medio";
  if (porte === "pequeno") obs.push(`Grupo pequeno (${n} aluno${n > 1 ? "s" : ""}): o professor segura aparador para cada um, combinações mais longas e correção individual.`);
  if (porte === "grande") obs.push(`Turma grande (${n} alunos): organize em fileiras ou estações, todos fazem o mesmo exercício ao comando/apito; combinações curtas para manter o controle da turma.`);
  if (organizacao === "dupla" && n % 2) obs.push("Número ímpar de alunos: forme um trio ou o professor completa a dupla.");
  if (organizacao === "trio" && n % 3) obs.push(`Com ${n} alunos sobram ${n % 3} para os trios: forme ${n % 3 === 1 ? "uma dupla com o professor" : "uma dupla"}.`);
  return { obs, porte };
}

/* aplica o porte da turma a um treino de Muay Thai já gerado */
function ajustarPorAlunos(t, n) {
  const { obs, porte } = orientacaoGrupo(n, t.organizacao);
  t.alunos = Number(n) || null;
  t.observacoes = (t.observacoes || []).concat(obs);
  const tec = t.blocos.find((b) => b.tipo === "tecnica"), rd = t.blocos.find((b) => b.tipo === "rounds");
  if (porte === "grande") {
    const limite = Math.min(3, t.nivel + 1);
    tec.combos = tec.combos.map((c) => c.split(" → ").slice(0, limite).join(" → "));
    tec.combos = [...new Set(tec.combos)];
    if (tec.drills) tec.drills = tec.drills.slice(0, 2);
    const unica = rd.rounds.some((r) => r.estacao.startsWith("Dupla")) ? "Dupla: ataque e defesa" : rd.rounds.some((r) => r.estacao.startsWith("Trio")) ? "Trio: rodízio" : "Sombra";
    rd.rounds.forEach((r, i) => {
      if (r.estacao === "Sparring técnico" || r.estacao === "Clinch") return;
      r.estacao = unica === "Sombra" ? "Todos juntos" : unica;
      r.tarefa = unica === "Sombra" ? `Em fileiras, ao comando: ${tec.combos[i % tec.combos.length] || "jab → direto"} — o professor conta as repetições` : r.tarefa;
    });
  } else if (porte === "pequeno" && t.equip && t.equip.aparador) {
    rd.rounds.forEach((r, i) => {
      if (i % 2 === 0 && !["Sparring técnico", "Clinch"].includes(r.estacao)) {
        r.estacao = "Aparador com o professor";
        r.tarefa = `Cada aluno 1 min com o professor: ${tec.combos[i % tec.combos.length] || "combinações livres"}; os outros fazem sombra ou saco`;
      }
    });
  }
  return t;
}

/* ------------------------------------------------------------------ treino funcional / livre */
const FORMATOS_WOD = {
  amrap: (min) => ({ nome: `AMRAP ${min} min`, explica: `O máximo de voltas possível em ${min} minutos, no próprio ritmo.`, timer: { tipo: "amrap", min } }),
  emom: (min) => ({ nome: `EMOM ${min} min`, explica: "A cada minuto, no início do minuto, faça o exercício da vez; descanse o que sobrar.", timer: { tipo: "emom", min } }),
  tabata: () => ({ nome: "Tabata (8 × 20 s / 10 s)", explica: "8 rodadas de 20 s forte e 10 s de descanso por exercício.", timer: { tipo: "tabata", trab: 20, desc: 10, rodadas: 8 } }),
  estacoes: (min, n) => ({ nome: `Circuito em ${n} estações`, explica: `Grupos de 2 ou 3 alunos por estação, 1 min em cada, troca ao apito (${min} min).`, timer: { tipo: "estacoes", n, min } }),
  intervalado: (min) => ({ nome: `Intervalado ${min} min`, explica: "40 s de trabalho e 20 s de descanso, passando pelos exercícios em sequência.", timer: { tipo: "intervalado", trab: 40, desc: 20, min } }),
};

function gerarTreinoFuncional(opcoes) {
  const nivel = clamp(Number(opcoes.nivel) || 1, 1, 4);
  const duracao = clamp(Number(opcoes.duracao) || 60, 30, 120);
  const n = Number(opcoes.alunos) || 0;
  const organizacao = ["dupla", "trio"].includes(opcoes.organizacao) ? opcoes.organizacao : "individual";
  const equip = Object.assign({ saco: true, corda: true, bambole: false, chapeu: false, cone: false, espaco: false }, opcoes.equip || {});
  const seed = opcoes.seed || novaSemente(), rnd = criarRng(seed);
  const baixoImpacto = opcoes.adaptacao === "baixo-impacto";
  const temEquip = (x) => !x.equip || equip[x.equip];
  const ok = (x) => x.nivel <= nivel && temEquip(x) && !(baixoImpacto && x.impacto);
  const { obs, porte } = orientacaoGrupo(n, organizacao);
  const observacoes = obs.slice();
  if (baixoImpacto) observacoes.push(`Adaptado ao IMC ${String(opcoes.imc).replace(".", ",")}: sem saltos, corrida trocada por caminhada ativa.`);

  const tAquec = clamp(Math.round(duracao * 0.15), 6, 14), tCalma = clamp(Math.round(duracao * 0.1), 4, 10);
  const tCore = duracao >= 45 ? 6 : 4;
  let restante = duracao - tAquec - tCalma - tCore;
  const tAgil = Math.round(restante * 0.4), tWod = restante - tAgil;

  // aquecimento: articular + corrida/trote (se houver espaço) + 1 em grupo
  const aq = [AQUECIMENTOS.find((a) => a.id === "q-articular")];
  if (equip.espaco) aq.push({ id: "f-trote", nome: baixoImpacto ? "Caminhada rápida pelo espaço" : "Trote leve pelo espaço", dose: "3 min", desc: "Ritmo de conversa, braços soltos, variando a direção." });
  else aq.push(rnd.pick(AQUECIMENTOS.filter((a) => a.tipo === "cardio" && a.nivel <= nivel && (!a.equip || equip[a.equip]) && !(baixoImpacto && ["q-corda", "q-polichinelo", "q-skipping", "q-burpee", "q-corda-dupla", "q-escalador", "q-sprawl", "q-corda-alt"].includes(a.id)))));
  if (organizacao !== "individual") aq.push(rnd.pick(AQUEC_GRUPO.filter((a) => a.grupo === organizacao && a.nivel <= nivel)));
  aq.push(...rnd.sample(ALONGAMENTOS.filter((a) => a.tipo === "dinamico" && a.nivel <= nivel), 2));

  // agilidade / corrida / grupo
  const agil = FUNCIONAL.filter((x) => ["agilidade", "corrida"].includes(x.tipo) && ok(x));
  const preferidos = agil.filter((x) => x.equip);   // prioriza o material disponível (chapéu, cone, bambolê, espaço)
  let blocoAgil = rnd.sample(preferidos, Math.min(preferidos.length, porte === "grande" ? 2 : 3));
  if (blocoAgil.length < 3) blocoAgil = blocoAgil.concat(rnd.sample(agil.filter((x) => !blocoAgil.includes(x)), (porte === "grande" ? 2 : 3) - blocoAgil.length));
  if (baixoImpacto && equip.espaco) blocoAgil = blocoAgil.filter((x) => x.tipo !== "corrida").concat([FUNCIONAL.find((x) => x.id === "f-caminhada-ativa")]).slice(0, 3);
  if (organizacao !== "individual") {
    const grupo = FUNCIONAL.filter((x) => x.tipo === "grupo" && x.grupo === organizacao && ok(x));
    if (grupo.length) blocoAgil.splice(blocoAgil.length - 1, 1, rnd.pick(grupo));
  }

  // WOD: formato pelo tamanho da turma e nível
  let formato;
  if (porte === "grande") formato = FORMATOS_WOD.estacoes(tWod, clamp(Math.ceil(n / 3), 4, 8));
  else if (nivel === 1 || baixoImpacto) formato = rnd() < 0.5 ? FORMATOS_WOD.intervalado(tWod) : FORMATOS_WOD.emom(tWod);
  else formato = rnd.pick([FORMATOS_WOD.amrap(Math.min(tWod, 20)), FORMATOS_WOD.emom(tWod), FORMATOS_WOD.tabata(), FORMATOS_WOD.intervalado(tWod)]);
  const qtdEx = formato.timer.tipo === "estacoes" ? formato.timer.n : formato.timer.tipo === "tabata" ? Math.min(4, Math.floor(tWod / 4)) : porte === "pequeno" ? 5 : 4;
  const poolWod = FUNCIONAL.filter((x) => x.tipo === "wod" && ok(x));
  const comMaterial = poolWod.filter((x) => x.equip);
  const familia = (x) => x.nome.split(" ")[0].toLowerCase();   // evita "Burpee" e "Burpee sem salto" juntos
  const wod = [];
  for (const x of rnd.shuffle(comMaterial).concat(rnd.shuffle(poolWod.filter((y) => !y.equip)))) {
    if (wod.length >= qtdEx) break;
    if (wod.filter((y) => y.equip).length >= Math.ceil(qtdEx / 2) && x.equip) continue;
    if (!wod.some((y) => familia(y) === familia(x))) wod.push(x);
  }
  const core = rnd.sample(FUNCIONAL.filter((x) => x.tipo === "core" && ok(x)), 2);
  const calma = rnd.sample(ALONGAMENTOS.filter((a) => a.tipo === "estatico" && a.nivel <= nivel), tCalma >= 8 ? 5 : 4);

  const item = (x) => ({ ref: x.id, nome: x.nome, dose: x.dose || (x.reps ? String(x.reps[nivel - 1]) + (typeof x.reps[0] === "number" ? " repetições" : "") : ""), desc: x.desc || "" });
  const titulos = { individual: "", dupla: " · em duplas", trio: " · em trios" };
  return {
    id: "t" + seed.toString(36) + Date.now().toString(36), seed, modalidade: "funcional", nivel, duracao, foco: "funcional", objetivo: opcoes.objetivo || "Condicionamento",
    equip, organizacao, alunos: n || null, criadoEm: new Date().toISOString(), alunoId: opcoes.alunoId || null, alunoNome: opcoes.alunoNome || "",
    titulo: opcoes.titulo || `Treino funcional ${nivelNome(nivel)}${titulos[organizacao]}`, observacoes, roundMin: 3, descanso: 1,
    blocos: [
      { tipo: "aquecimento", nome: "Aquecimento", min: tAquec, itens: aq.filter(Boolean).map(item) },
      { tipo: "agilidade", nome: "Agilidade e deslocamento", min: tAgil, itens: blocoAgil.filter(Boolean).map(item) },
      { tipo: "wod", nome: "Treino principal", min: tWod, formato: `${formato.nome} — ${formato.explica}`, timer: formato.timer,
        itens: wod.map(item) },
      { tipo: "core", nome: "Core", min: tCore, itens: core.map(item) },
      { tipo: "alongamento", nome: "Volta à calma", min: tCalma, itens: calma.map((a) => ({ ref: a.id, nome: a.nome, dose: a.dose, desc: a.desc })) },
    ],
  };
}

/* cronômetro para o treino principal funcional */
function fasesWod(bloco, preparo = 10) {
  const t = bloco.timer || {}, ex = bloco.itens || [], fases = [{ tipo: "preparo", nome: "Prepare-se", seg: preparo }];
  if (t.tipo === "amrap") fases.push({ tipo: "round", nome: `AMRAP ${t.min} min`, sub: ex.map((e) => e.nome).join(" · "), seg: t.min * 60 });
  else if (t.tipo === "emom") for (let m = 0; m < t.min; m++) fases.push({ tipo: "round", nome: `Minuto ${m + 1} de ${t.min}`, sub: `${ex[m % ex.length].nome} — ${ex[m % ex.length].dose}`, seg: 60 });
  else if (t.tipo === "tabata") ex.forEach((e, i) => { for (let r = 1; r <= t.rodadas; r++) {
    fases.push({ tipo: "round", nome: e.nome, sub: `Tabata ${i + 1}/${ex.length} · rodada ${r} de ${t.rodadas}`, seg: t.trab });
    if (!(i === ex.length - 1 && r === t.rodadas)) fases.push({ tipo: "descanso", nome: "Descanso", sub: r === t.rodadas ? `Próximo: ${ex[i + 1].nome}` : "", seg: r === t.rodadas ? 60 : t.desc });
  } });
  else if (t.tipo === "estacoes") for (let m = 0; m < t.min; m++) fases.push({ tipo: m % (t.n + 1) === t.n ? "descanso" : "round", nome: m % (t.n + 1) === t.n ? "Água e troca" : `Estação ${(m % (t.n + 1)) + 1}`,
    sub: m % (t.n + 1) === t.n ? "" : ex[(m % (t.n + 1)) % ex.length].nome, seg: 60 });
  else { const ciclos = Math.floor((t.min * 60) / (t.trab + t.desc)); for (let c = 0; c < ciclos; c++) {
    fases.push({ tipo: "round", nome: ex[c % ex.length].nome, sub: `${c + 1} de ${ciclos}`, seg: t.trab });
    if (c < ciclos - 1) fases.push({ tipo: "descanso", nome: "Descanso", sub: `Próximo: ${ex[(c + 1) % ex.length].nome}`, seg: t.desc });
  } }
  return fases;
}

/* acrescenta um bloco de trabalho em dupla ou trio a um treino já montado */
function blocoGrupoParaTreino(t, organizacao, bancos = {}) {
  const base = gerarTreino({ nivel: t.nivel, duracao: 60, foco: FOCOS[t.foco] ? t.foco : "misto", objetivo: t.objetivo, equip: t.equip, organizacao,
    adaptacao: t.adaptacao, imc: 30, seed: novaSemente() }, bancos);
  const tec = base.blocos.find((b) => b.tipo === "tecnica"), aq = base.blocos[0].itens.filter((i) => (i.ref || "").startsWith(organizacao === "dupla" ? "qd-" : "qt-"));
  return { tipo: "grupo", nome: organizacao === "dupla" ? "Trabalho em dupla" : "Trabalho em trio", min: 10, organizacao,
    itens: aq, drills: tec.drills.slice(0, 3) };
}

if (typeof module !== "undefined") module.exports = Object.assign(module.exports || {}, { gerarTreinoFuncional, ajustarPorAlunos, orientacaoGrupo, fasesWod });
