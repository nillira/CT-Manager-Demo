/* =========================================================================
   LÓGICA (sem acesso à página): gerador de treinos, nutrição, utilidades
   ========================================================================= */

/* ------------------------------------------------------------------ utilidades */
function criarRng(seed) {
  let a = (seed >>> 0) || 1;
  const rnd = () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  rnd.int = (min, max) => min + Math.floor(rnd() * (max - min + 1));
  rnd.pick = (lista) => lista[Math.floor(rnd() * lista.length)];
  rnd.shuffle = (lista) => {
    const c = lista.slice();
    for (let i = c.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [c[i], c[j]] = [c[j], c[i]]; }
    return c;
  };
  rnd.sample = (lista, n) => rnd.shuffle(lista).slice(0, Math.max(0, n));
  return rnd;
}

function novaSemente() { return Math.floor(Math.random() * 1e9) + 1; }
function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }
function nivelNome(n) { return (NIVEIS.find((x) => x.id === Number(n)) || NIVEIS[0]).nome; }

function idadeDe(nascimento, hoje = new Date()) {
  if (!nascimento) return null;
  const d = new Date(nascimento + "T12:00:00");
  if (isNaN(d)) return null;
  let i = hoje.getFullYear() - d.getFullYear();
  const m = hoje.getMonth() - d.getMonth();
  if (m < 0 || (m === 0 && hoje.getDate() < d.getDate())) i--;
  return i >= 0 && i < 120 ? i : null;
}

function alturaMetros(h) {
  const v = Number(h);
  if (!v || v <= 0) return null;
  return v > 3 ? v / 100 : v;
}

function calcularImc(peso, altura) {
  const h = alturaMetros(altura);
  if (!peso || !h) return null;
  return Math.round((Number(peso) / (h * h)) * 10) / 10;
}

function classificarImc(imc) {
  if (imc == null) return "";
  if (imc < 18.5) return "Abaixo do peso";
  if (imc < 25) return "Peso adequado";
  if (imc < 30) return "Sobrepeso";
  if (imc < 35) return "Obesidade grau I";
  if (imc < 40) return "Obesidade grau II";
  return "Obesidade grau III";
}

function mmss(seg) {
  seg = Math.max(0, Math.round(seg));
  return `${Math.floor(seg / 60)}:${String(seg % 60).padStart(2, "0")}`;
}

function minutosTexto(min) {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60), m = min % 60;
  return m ? `${h}h${String(m).padStart(2, "0")}` : `${h}h`;
}

/* ------------------------------------------------------------------ parâmetros por nível */
const PARAMS_NIVEL = {
  1: { roundMin: 2, descanso: 1, combo: [2, 3], maxRounds: 5, cond: { voltas: 3, trab: 30, desc: 30, n: 4 }, sparring: 0, clinch: false },
  2: { roundMin: 3, descanso: 1, combo: [3, 4], maxRounds: 6, cond: { voltas: 3, trab: 40, desc: 20, n: 5 }, sparring: 0, clinch: true },
  3: { roundMin: 3, descanso: 1, combo: [3, 5], maxRounds: 8, cond: { voltas: 4, trab: 40, desc: 20, n: 5 }, sparring: 2, clinch: true },
  4: { roundMin: 3, descanso: 1, combo: [4, 6], maxRounds: 10, cond: { voltas: 4, trab: 45, desc: 15, n: 6 }, sparring: 3, clinch: true },
};

const FOCOS = {
  misto: { nome: "Misto (todas as armas)", cats: ["soco", "chute", "teep", "joelho", "cotovelo"] },
  socos: { nome: "Socos e boxe thai", cats: ["soco"] },
  chutes: { nome: "Chutes e teeps", cats: ["chute", "teep"] },
  curta: { nome: "Joelhos e cotovelos", cats: ["joelho", "cotovelo"] },
  clinch: { nome: "Clinch", cats: ["joelho", "cotovelo"] },
  defesa: { nome: "Defesa e contra-ataque", cats: ["soco", "chute", "teep", "joelho"] },
};

/* ------------------------------------------------------------------ combinações */
function poolAtaque(nivel, cats, banco = GOLPES) {
  return banco.filter((g) => g.ataque && g.nivel <= nivel && cats.includes(g.cat));
}

function gerarCombinacao(nivel, foco, rnd, banco = GOLPES) {
  const p = PARAMS_NIVEL[nivel];
  const cats = (FOCOS[foco] || FOCOS.misto).cats;
  let pool = poolAtaque(nivel, cats, banco);
  const geral = poolAtaque(nivel, ["soco", "chute", "teep", "joelho", "cotovelo"], banco);
  if (!pool.length) pool = geral;
  const abridores = geral.filter((g) => ["g-jab", "g-teep", "g-direto"].includes(g.id));
  const tamanho = rnd.int(p.combo[0], p.combo[1]);
  const seq = [];
  if (foco === "defesa") {
    const defesas = banco.filter((g) => g.cat === "defesa" && g.nivel <= nivel);
    if (defesas.length) seq.push(rnd.pick(defesas));
  }
  if (foco === "clinch") {
    const pegada = banco.find((g) => g.id === "g-clinch-pegada");
    if (pegada) seq.push(pegada);
  }
  if (!seq.length && abridores.length && (foco === "misto" || foco === "socos" || foco === "curta" || rnd() < 0.6)) {
    seq.push(rnd.pick(foco === "chutes" ? abridores.filter((g) => g.id !== "g-direto") : abridores));
  }
  let guarda = 0;
  while (seq.filter((g) => g.ataque).length < tamanho && guarda++ < 40) {
    const anterior = seq[seq.length - 1];
    const candidato = rnd.pick(pool);
    if (anterior && candidato.id === anterior.id && candidato.id !== "g-jab") continue;
    if (candidato.nivel >= 4 && seq.some((g) => g.nivel >= 4)) continue; // no máximo um golpe giratório
    seq.push(candidato);
  }
  const ultimo = seq[seq.length - 1];
  if (foco === "misto" && ultimo && !["chute", "joelho"].includes(ultimo.cat) && rnd() < 0.55) {
    const finais = geral.filter((g) => ["chute", "joelho"].includes(g.cat));
    if (finais.length) seq[seq.length - 1] = rnd.pick(finais);
  }
  return seq;
}

function comboTexto(seq) {
  return seq.map((g) => g.curto || g.nome.toLowerCase()).join(" → ");
}

/* ------------------------------------------------------------------ gerador de treino */
function gerarTreino(opcoes, bancos = {}) {
  const golpes = bancos.golpes || GOLPES;
  const alongamentos = bancos.alongamentos || ALONGAMENTOS;
  const aquecimentos = bancos.aquecimentos || AQUECIMENTOS;
  const nivel = clamp(Number(opcoes.nivel) || 1, 1, 4);
  const duracao = clamp(Number(opcoes.duracao) || 60, 30, 120);
  let foco = FOCOS[opcoes.foco] ? opcoes.foco : "misto";
  if (foco === "clinch" && nivel === 1) foco = "curta"; // clinch é conteúdo a partir do Intermediário
  const objetivo = opcoes.objetivo || "Condicionamento";
  const equip = Object.assign({ saco: true, aparador: true, corda: true, protecao: false }, opcoes.equip || {});
  const seed = opcoes.seed || novaSemente();
  const rnd = criarRng(seed);
  const p = JSON.parse(JSON.stringify(PARAMS_NIVEL[nivel]));
  const observacoes = [];
  // adaptação pelo corpo do aluno (IMC) e pela liberação para sparring
  const adaptacao = opcoes.adaptacao || null;          // "baixo-impacto" | "impacto-moderado" | null
  const IMPACTO_COND = adaptacao === "baixo-impacto" ? /salto|saltado|burpee|sprawl|explosiva|corda|escalador|polichinelo/i
    : adaptacao === "impacto-moderado" ? /salto|saltado|explosiva/i : null;
  const IMPACTO_AQ = adaptacao === "baixo-impacto" ? ["q-corda", "q-corda-dupla", "q-burpee", "q-sprawl", "q-escalador", "q-corda-alt", "q-skipping", "q-polichinelo"]
    : adaptacao === "impacto-moderado" ? ["q-corda-dupla", "q-burpee", "q-sprawl"] : [];
  const golpesSemSalto = adaptacao ? golpes.filter((g) => g.id !== "g-joelho-salto") : golpes;
  const organizacao = ["dupla", "trio"].includes(opcoes.organizacao) ? opcoes.organizacao : "individual";
  if (organizacao !== "individual") {
    observacoes.push(organizacao === "dupla"
      ? "Treino em duplas: forme pares de peso e nível parecidos. Contato controlado (30 a 50% de força) — quem defende também devolve."
      : "Treino em trios: rodízio de funções (ataca, defende/segura o aparador, observa e corrige). Contato controlado.");
  }
  if (adaptacao === "baixo-impacto") {
    p.cond.trab = Math.max(20, p.cond.trab - 10); p.cond.desc += 10;
    observacoes.push(`Adaptado ao IMC ${String(opcoes.imc).replace(".", ",")}: baixo impacto, sem saltos, descansos maiores no circuito. Priorize técnica, postura e controle da respiração.`);
  } else if (adaptacao === "impacto-moderado") {
    observacoes.push(`IMC ${String(opcoes.imc).replace(".", ",")} (sobrepeso): exercícios com salto foram retirados do circuito.`);
  }
  if (objetivo === "Emagrecimento" && nivel >= 2) p.cond.voltas += 1;
  if (objetivo === "Competição" && nivel >= 3) p.maxRounds += 2;

  // ---------- divisão do tempo
  const tAquec = clamp(Math.round(duracao * 0.15), 6, 15);
  const tMob = duracao >= 45 ? 4 : 3;
  const tAlong = clamp(Math.round(duracao * 0.1), 4, 10);
  let restante = duracao - tAquec - tMob - tAlong;
  let condSeg = p.cond.voltas * p.cond.n * (p.cond.trab + p.cond.desc);
  const limiteCond = restante * (objetivo === "Emagrecimento" ? 0.38 : objetivo === "Técnica" ? 0.18 : 0.28) * 60;
  while (condSeg > limiteCond && p.cond.voltas > 1) { p.cond.voltas -= 1; condSeg = p.cond.voltas * p.cond.n * (p.cond.trab + p.cond.desc); }
  const tCond = Math.ceil(condSeg / 60) + 1;
  restante -= tCond;
  const fracTec = objetivo === "Técnica" || objetivo === "Defesa pessoal" ? 0.5 : 0.38;
  let tTec = Math.max(6, Math.round(restante * fracTec));
  const cicloRound = p.roundMin + p.descanso;
  const nRounds = clamp(Math.floor((restante - tTec + p.descanso) / cicloRound), 2, p.maxRounds);
  const tRounds = nRounds * p.roundMin + (nRounds - 1) * p.descanso;
  tTec = duracao - tAquec - tMob - tAlong - tCond - tRounds;

  // ---------- aquecimento
  const elegiveisAq = aquecimentos.filter((a) => a.nivel <= nivel && (!a.equip || equip[a.equip]) && !IMPACTO_AQ.includes(a.id));
  const porTipo = (t) => elegiveisAq.filter((a) => a.tipo === t);
  const aq = [];
  const articular = elegiveisAq.find((a) => a.id === "q-articular");
  if (articular) aq.push(articular);
  const cardio = porTipo("cardio");
  const corda = cardio.filter((a) => a.equip === "corda");
  aq.push(corda.length && rnd() < 0.7 ? rnd.pick(corda) : rnd.pick(cardio.filter((a) => !a.equip)));
  const tecnicos = porTipo("tecnico");
  aq.push(...rnd.sample(tecnicos, tAquec >= 9 ? 2 : 1));
  if (tAquec >= 10 && organizacao === "individual") {
    const extra = rnd.pick([...porTipo("forca"), ...cardio.filter((a) => !aq.includes(a))]);
    if (extra) aq.push(extra);
  }
  if (organizacao !== "individual") {
    const grupoAq = AQUEC_GRUPO.filter((a) => a.grupo === organizacao && a.nivel <= nivel && !(adaptacao === "baixo-impacto" && /flexão|carrinho/i.test(a.nome)));
    const doGrupo = rnd.sample(grupoAq, tAquec >= 9 ? 2 : 1);
    aq.splice(aq.length - 1, 1, ...doGrupo);   // troca um aquecimento individual por exercícios em grupo
  }

  // ---------- mobilidade (alongamento dinâmico)
  const dinamicos = alongamentos.filter((a) => a.tipo === "dinamico" && a.nivel <= nivel);
  const mob = rnd.sample(dinamicos, tMob >= 4 ? 4 : 3);

  // ---------- técnica
  const cats = (FOCOS[foco] || FOCOS.misto).cats;
  const tecnicasFoco = golpes.filter((g) => g.nivel <= nivel && (cats.includes(g.cat) ||
    (foco === "clinch" && g.cat === "clinch") || (foco === "defesa" && g.cat === "defesa")));
  const destaque = rnd.shuffle(tecnicasFoco).sort((a, b) => Math.abs(nivel - a.nivel) - Math.abs(nivel - b.nivel))
    .slice(0, nivel === 1 ? 2 : 3);
  const nCombos = clamp(Math.round(tTec / 4), 2, nivel + 2);
  const combos = [];
  const vistos = new Set();
  for (let i = 0; i < nCombos * 4 && combos.length < nCombos; i++) {
    const c = gerarCombinacao(nivel, foco, rnd, golpesSemSalto);
    const k = comboTexto(c);
    if (!vistos.has(k)) { vistos.add(k); combos.push(c); }
  }
  const reps = [10, 8, 8, 6][nivel - 1];
  const exercicioDefesa = nivel >= 2 || foco === "defesa"
    ? (() => {
      const defs = golpes.filter((g) => g.cat === "defesa" && g.nivel <= nivel);
      const d = rnd.pick(defs);
      const resp = gerarCombinacao(nivel, foco === "defesa" ? "misto" : foco, rnd, golpes).slice(0, 2);
      return d ? `Parceiro ataca → ${d.curto || d.nome.toLowerCase()} → responde com ${comboTexto(resp)}` : null;
    })() : null;

  // ---------- exercícios em dupla / trio: um ataca, o outro defende e devolve
  const drills = [];
  if (organizacao !== "individual") {
    const defesasNivel = (tipo) => (DEFESA_PARA[tipo] || DEFESA_PARA.soco).filter(([, n]) => n <= nivel)
      .map(([id]) => golpes.find((g) => g.id === id)).filter(Boolean);
    const tipoAtaque = (g) => (g.cat === "chute" && g.id === "g-chute-alto" ? "chute-alto" : g.cat);
    const nome = (g) => g.curto || g.nome.toLowerCase();
    const nDrills = clamp(Math.round(tTec / 4), 2, nivel + 1);
    // em dupla/trio o parceiro está perto: sem golpes giratórios, martelo ou saltados
    const RISCO = ["g-backfist", "g-chute-giro", "g-cot-giro", "g-cot-martelo", "g-joelho-salto", "g-overhand"];
    const golpesDrill = golpesSemSalto.filter((g) => !RISCO.includes(g.id));
    const vistosDrill = new Set();
    for (let i = 0; i < nDrills * 5 && drills.length < nDrills; i++) {
      const ataque = gerarCombinacao(nivel, foco === "clinch" ? "curta" : foco, rnd, golpesDrill)
        .filter((g) => g.ataque).slice(0, nivel === 1 ? 2 : nivel === 2 ? 3 : 4);
      if (!ataque.length) continue;
      const ultimo = ataque[ataque.length - 1];
      const defesa = rnd.pick(defesasNivel(tipoAtaque(ultimo)));
      const contra = gerarCombinacao(nivel, "misto", rnd, golpesDrill).filter((g) => g.ataque).slice(0, nivel >= 3 ? 2 : 1);
      const chave = comboTexto(ataque) + "|" + (defesa ? defesa.id : "");
      if (vistosDrill.has(chave)) continue;
      vistosDrill.add(chave);
      drills.push({
        titulo: organizacao === "dupla" ? `Dupla ${drills.length + 1}: ataque, defesa e devolução` : `Trio ${drills.length + 1}: ataque, defesa e devolução`,
        passos: [`A ataca: ${comboTexto(ataque)}`, `B defende: ${defesa ? nome(defesa) : "bloqueia e sai em ângulo"}`, `B devolve: ${comboTexto(contra)}`]
          .concat(organizacao === "trio" ? ["C observa a guarda e o retorno à base de A e B e corrige"] : []),
        dose: organizacao === "dupla" ? `${[8, 8, 10, 10][nivel - 1]} repetições, depois trocam as funções` : "2 min por função, rodízio entre os três",
      });
    }
    if (organizacao === "trio") {
      drills.push({ titulo: "Trio: rodízio no aparador", dose: "2 min por função",
        passos: [`A segura o aparador, B golpeia ${comboTexto(combos[0] || [])}`, "C faz o mesmo na sombra ao lado e assume o aparador na troca"] });
      if (nivel >= 2) {
        const d = rnd.pick(defesasNivel("soco"));
        drills.push({ titulo: "Trio: 2 contra 1 (leve)", dose: "1 min para cada um no meio",
          passos: ["A e B atacam alternadamente com golpes simples (jab, direto, teep)", `C defende (${d ? nome(d) : "cobertura"}) e sai em ângulo — nunca de costas`] });
      }
    }
  }

  // ---------- rounds
  let estacoes = ["Sombra"];
  if (equip.saco) estacoes.push("Saco");
  if (equip.aparador) estacoes.push("Aparador");
  if (organizacao === "dupla") estacoes = ["Dupla: ataque e defesa"].concat(equip.aparador ? ["Dupla: aparador"] : []).concat(equip.saco ? ["Saco"] : []);
  if (organizacao === "trio") estacoes = ["Trio: rodízio"].concat(nivel >= 2 ? ["Trio: 2 contra 1"] : []).concat(equip.aparador ? ["Trio: aparador"] : []);
  const rounds = [];
  let nSparring = equip.protecao && objetivo !== "Emagrecimento" ? Math.min(p.sparring, Math.max(0, nRounds - 2)) : 0;
  if (nSparring && opcoes.sparringLiberado === false) {
    nSparring = 0;
    observacoes.push(`Sem sparring: o aluno ainda não foi liberado (mínimo de 30 aulas e aprovação do instrutor).`);
  } else if (nSparring && opcoes.sparringLiberado == null) {
    observacoes.push("Sparring técnico somente para alunos liberados (30 aulas e aprovação do instrutor). Os demais fazem aparador no lugar.");
  }
  const nClinch = p.clinch && (foco === "clinch" || nivel >= 3) ? (foco === "clinch" ? Math.ceil(nRounds / 3) : 1) : 0;
  for (let i = 0; i < nRounds; i++) {
    let estacao;
    const restantes = nRounds - i;
    if (restantes <= nSparring) estacao = "Sparring técnico";
    else if (restantes <= nSparring + nClinch) estacao = "Clinch";
    else estacao = i === 0 && !equip.saco && !equip.aparador ? "Sombra" : estacoes[(i + (estacoes.length > 1 ? 1 : 0)) % estacoes.length];
    const combo = combos.length ? combos[i % combos.length] : [];
    const textos = {
      "Sombra": [`Em movimento, usando a combinação: ${comboTexto(combo)}`, "Livre: entrada, ataque e saída em ângulo", "Fintas e troca de ritmo a cada 30 s"],
      "Saco": [`${comboTexto(combo)} — repetir com potência, respirando entre as séries`, "20 s de low kick alternado + 40 s de combinações livres", "Chutes médios em volume (10 por lado) e socos no intervalo"],
      "Aparador": [`${comboTexto(combo)} — o segurador chama o ritmo`, "Reação ao comando: defesa e contra-ataque", "Teep + chute médio + joelhada ao sinal"],
      "Clinch": ["Disputa de pegada por dentro e joelhadas curtas", "Desequilíbrio e saída com cotovelada (controle total)", "Postura e joelhadas retas, troca de parceiro a cada 30 s"],
      "Dupla: ataque e defesa": [`A ataca por 1 min (${comboTexto(combo)}), B defende e devolve; trocam no meio do round`,
        "Só chutes: A chuta, B bloqueia com a canela e devolve com chute; troca a cada 30 s", "Jab e direto: A ataca, B apara/esquiva e responde com direto"],
      "Dupla: aparador": [`Um segura, o outro golpeia ${comboTexto(combo)}; troca no meio do round`, "Aparador ao comando: quem segura chama a combinação", "Volume: 30 s de socos, 30 s de chutes; troca"],
      "Trio: rodízio": ["Aparador / ataque / descanso ativo (prancha) — troca a cada 1 min", `Rodízio com a combinação: ${comboTexto(combo)}`, "Quem descansa faz sombra e conta as repetições dos outros"],
      "Trio: 2 contra 1": ["Leve e controlado: dois atacam alternado, um defende e sai em ângulo — troca a cada 1 min", "Só defesa: o do meio não ataca, só bloqueia, esquiva e se desloca"],
      "Trio: aparador": [`Dois seguram aparadores, um ataca alternando os alvos: ${comboTexto(combo)}`, "Troca a cada 1 min — quem sai fica na sombra"],
      "Sparring técnico": ["Leve, com protetores — controle e respeito ao parceiro", "Só chutes e teeps, intensidade leve", "Foco em defesa e contra-ataque, intensidade leve"],
    };
    const opcoesTexto = textos[estacao] || textos.Sombra;
    rounds.push({ numero: i + 1, estacao, tarefa: opcoesTexto[(i + rnd.int(0, 2)) % opcoesTexto.length] });
  }

  // ---------- condicionamento
  const condPool = CONDICIONAMENTO.filter((c) => c.nivel <= nivel && (!c.equip || equip[c.equip]) && !(IMPACTO_COND && IMPACTO_COND.test(c.nome)));
  let condExs = rnd.sample(condPool, Math.min(p.cond.n, condPool.length));
  if (organizacao !== "individual") {
    const grupo = COND_GRUPO.filter((c) => c.grupo === organizacao && c.nivel <= nivel && !(IMPACTO_COND && /carrinho|corre/i.test(c.nome)));
    const qtd = Math.min(grupo.length, Math.ceil(condExs.length / 2));
    condExs = rnd.sample(grupo, qtd).concat(condExs.slice(0, condExs.length - qtd));
  }

  // ---------- alongamento final
  const estaticos = alongamentos.filter((a) => a.tipo === "estatico" && a.nivel <= nivel);
  const essenciais = ["a-quadriceps", "a-posterior", "a-flexor-quadril"];
  const along = [];
  essenciais.forEach((id) => { const a = estaticos.find((x) => x.id === id); if (a && rnd() < 0.8) along.push(a); });
  const regioesUsadas = new Set(along.map((a) => a.regiao));
  for (const a of rnd.shuffle(estaticos)) {
    if (along.length >= (tAlong >= 8 ? 6 : 5)) break;
    if (!along.includes(a) && !regioesUsadas.has(a.regiao)) { along.push(a); regioesUsadas.add(a.regiao); }
  }

  return {
    id: "t" + seed.toString(36) + Date.now().toString(36),
    seed, nivel, duracao, foco, objetivo, equip, organizacao, criadoEm: new Date().toISOString(),
    alunoId: opcoes.alunoId || null, alunoNome: opcoes.alunoNome || "", formato: opcoes.formato || "turma",
    titulo: opcoes.titulo || `Treino ${nivelNome(nivel)} — ${FOCOS[foco].nome}${organizacao === "dupla" ? " · em duplas" : organizacao === "trio" ? " · em trios" : ""}`,
    roundMin: p.roundMin, descanso: p.descanso, observacoes, adaptacao,
    blocos: [
      { tipo: "aquecimento", nome: "Aquecimento", min: tAquec,
        itens: aq.filter(Boolean).map((a) => ({ ref: a.id, nome: a.nome, dose: a.dose, desc: a.desc })) },
      { tipo: "mobilidade", nome: "Mobilidade", min: tMob,
        itens: mob.map((a) => ({ ref: a.id, nome: a.nome, dose: a.dose, desc: a.desc })) },
      { tipo: "tecnica", nome: "Técnica", min: tTec,
        destaques: destaque.map((g) => ({ ref: g.id, nome: g.nome, thai: g.thai || "", dicas: g.dicas || [] })),
        combos: combos.map((c) => comboTexto(c)), reps, defesa: exercicioDefesa, drills },
      { tipo: "rounds", nome: "Rounds", min: tRounds, roundMin: p.roundMin, descanso: p.descanso, rounds },
      { tipo: "condicionamento", nome: "Condicionamento", min: tCond, voltas: p.cond.voltas, trab: p.cond.trab,
        desc: p.cond.desc, itens: condExs.map((c) => ({ nome: c.nome })) },
      { tipo: "alongamento", nome: "Volta à calma", min: tAlong,
        itens: along.map((a) => ({ ref: a.id, nome: a.nome, dose: a.dose, desc: a.desc })) },
    ],
  };
}

/* ------------------------------------------------------------------ cronômetro */
function fasesRounds(treino, preparo = 10) {
  const bloco = treino.blocos.find((b) => b.tipo === "rounds");
  const fases = [{ tipo: "preparo", nome: "Prepare-se", seg: preparo }];
  bloco.rounds.forEach((r, i) => {
    fases.push({ tipo: "round", nome: `Round ${r.numero} de ${bloco.rounds.length}`, sub: `${r.estacao}: ${r.tarefa}`, seg: bloco.roundMin * 60 });
    if (i < bloco.rounds.length - 1) fases.push({ tipo: "descanso", nome: "Descanso", sub: `Próximo: ${bloco.rounds[i + 1].estacao}`, seg: bloco.descanso * 60 });
  });
  return fases;
}

function fasesCircuito(treino, preparo = 10) {
  const b = treino.blocos.find((x) => x.tipo === "condicionamento");
  const fases = [{ tipo: "preparo", nome: "Prepare-se", seg: preparo }];
  for (let v = 1; v <= b.voltas; v++) {
    b.itens.forEach((ex, i) => {
      fases.push({ tipo: "round", nome: ex.nome, sub: `Volta ${v} de ${b.voltas} · exercício ${i + 1} de ${b.itens.length}`, seg: b.trab });
      const ultimo = v === b.voltas && i === b.itens.length - 1;
      if (!ultimo) {
        const prox = b.itens[(i + 1) % b.itens.length].nome;
        fases.push({ tipo: "descanso", nome: "Descanso", sub: `Próximo: ${prox}`, seg: b.desc });
      }
    });
  }
  return fases;
}

function fasesLivres(rounds, roundMin, descansoSeg, preparo = 10) {
  const fases = [{ tipo: "preparo", nome: "Prepare-se", seg: preparo }];
  for (let i = 1; i <= rounds; i++) {
    fases.push({ tipo: "round", nome: `Round ${i} de ${rounds}`, sub: "", seg: Math.round(roundMin * 60) });
    if (i < rounds) fases.push({ tipo: "descanso", nome: "Descanso", sub: "", seg: descansoSeg });
  }
  return fases;
}

/* ------------------------------------------------------------------ texto para WhatsApp */
function treinoTexto(t, nomeCt = "CT Manager") {
  const L = [];
  L.push(`*${nomeCt}*`);
  L.push(`*${t.titulo}*`);
  if (t.alunoNome) L.push(`Aluno: ${t.alunoNome}`);
  L.push(`Nível: ${nivelNome(t.nivel)} · Duração: ${minutosTexto(t.duracao)} · Objetivo: ${t.objetivo}`);
  t.blocos.forEach((b) => {
    L.push("");
    L.push(`*${b.nome.toUpperCase()} (${b.min} min)*`);
    if (b.tipo === "tecnica") {
      b.destaques.forEach((d) => L.push(`• Técnica: ${d.nome}${d.thai ? ` (${d.thai})` : ""}`));
      b.combos.forEach((c, i) => L.push(`${i + 1}) ${c} — ${b.reps}x por lado`));
      (b.drills || []).forEach((d) => { L.push(`*${d.titulo}* (${d.dose})`); d.passos.forEach((x) => L.push(`  - ${x}`)); });
      if (b.defesa) L.push(`• Defesa: ${b.defesa}`);
    } else if (b.tipo === "rounds") {
      L.push(`${b.rounds.length} rounds de ${b.roundMin} min · descanso ${b.descanso} min`);
      b.rounds.forEach((r) => L.push(`R${r.numero} ${r.estacao}: ${r.tarefa}`));
    } else if (b.tipo === "condicionamento") {
      L.push(`${b.voltas} voltas · ${b.trab}s trabalho / ${b.desc}s descanso`);
      b.itens.forEach((e) => L.push(`• ${e.nome}`));
    } else {
      if (b.formato) L.push(b.formato);
      (b.itens || []).forEach((e) => L.push(`• ${e.nome}${e.dose ? ` — ${e.dose}` : ""}`));
      (b.drills || []).forEach((d) => { L.push(`*${d.titulo}* (${d.dose})`); d.passos.forEach((x) => L.push(`  - ${x}`)); });
    }
  });
  L.push("");
  L.push("Muay Thai • Disciplina • Técnica • Evolução");
  return L.join("\n");
}

/* ------------------------------------------------------------------ nutrição */
function fatorAtividade(treinosSemana) {
  const t = Number(treinosSemana) || 0;
  if (t <= 0) return 1.2;
  if (t <= 2) return 1.375;
  if (t <= 4) return 1.55;
  if (t <= 6) return 1.725;
  return 1.9;
}

function calcularNutricao(d) {
  const peso = Number(d.peso), h = alturaMetros(d.altura), idade = Number(d.idade);
  const alertas = [];
  if (!peso || !h || !idade) return { ok: false, erro: "Para calcular, informe peso, altura e data de nascimento do aluno." };
  const cm = h * 100;
  const homem = 10 * peso + 6.25 * cm - 5 * idade + 5;
  const mulher = 10 * peso + 6.25 * cm - 5 * idade - 161;
  const tmb = d.sexo === "Masculino" ? homem : d.sexo === "Feminino" ? mulher : (homem + mulher) / 2;
  const fator = fatorAtividade(d.treinosSemana);
  const get = tmb * fator;
  const imc = calcularImc(peso, h);
  let modo = "manutencao";
  if (d.objetivo === "Emagrecimento") modo = "perda";
  else if (d.objetivo === "Ganho de massa") modo = "ganho";
  else if (d.objetivo === "Competição") modo = "desempenho";
  if (idade < 18 && modo !== "manutencao") {
    alertas.push("Aluno menor de 18 anos: o sistema mostra apenas a referência de manutenção. Qualquer ajuste deve ser feito por nutricionista.");
    modo = "manutencao";
  }
  if (imc != null && imc < 18.5 && modo === "perda") {
    alertas.push("IMC abaixo de 18,5: o objetivo de emagrecimento não foi aplicado. Encaminhe para avaliação com nutricionista.");
    modo = "manutencao";
  }
  const ajuste = { perda: -0.15, manutencao: 0, ganho: 0.1, desempenho: 0.05 }[modo];
  let kcal = get * (1 + ajuste);
  if (kcal < tmb) { kcal = tmb; alertas.push("As calorias foram mantidas no mínimo do gasto em repouso estimado."); }
  kcal = Math.round(kcal / 10) * 10;
  const pesoRef = imc != null && imc > 30 ? 27 * h * h : peso;
  const gkg = { perda: 2.0, manutencao: 1.6, ganho: 1.8, desempenho: 1.8 }[modo];
  const proteina = Math.round(pesoRef * gkg);
  const gordura = Math.round((kcal * 0.27) / 9);
  const carbo = Math.max(0, Math.round((kcal - proteina * 4 - gordura * 9) / 4));
  const duracaoTreino = Number(d.duracaoTreino) || 60;
  const agua = Math.round((35 * peso + 500 * (duracaoTreino / 60)) / 100) * 100;
  const rotulos = { perda: "Emagrecimento (déficit moderado de 15%)", manutencao: "Manutenção", ganho: "Ganho de massa (superávit de 10%)", desempenho: "Desempenho / competição (+5%)" };
  return { ok: true, peso, altura: h, idade, imc, tmb: Math.round(tmb), fator, get: Math.round(get), kcal, proteina, gordura, carbo,
    agua, modo, modoNome: rotulos[modo], alertas };
}

const MODELO_REFEICOES = [
  { id: "cafe", nome: "Café da manhã", hora: "07:00", frac: 0.25, slots: ["cafe", "prot-leve", "fruta"] },
  { id: "lanche", nome: "Lanche da manhã", hora: "10:00", frac: 0.10, slots: ["fruta", "oleag"] },
  { id: "almoco", nome: "Almoço", hora: "12:30", frac: 0.30, slots: ["carbo", "leg", "prot", "veg", "veg", "gord"] },
  { id: "pre", nome: "Pré-treino", hora: "60–90 min antes do treino", frac: 0.15, slots: ["cafe", "fruta"] },
  { id: "jantar", nome: "Jantar / pós-treino", hora: "após o treino", frac: 0.20, slots: ["carbo", "prot", "veg"] },
];

function alimentosPermitidos(restricoes = []) {
  const excluir = new Set();
  restricoes.forEach((r) => { const def = RESTRICOES.find((x) => x.id === r); if (def) def.exclui.forEach((t) => excluir.add(t)); });
  return ALIMENTOS.filter((a) => !a.tags.some((t) => excluir.has(t)));
}

function porcao(alimento, fator) {
  let qtd;
  if (alimento.u === "g" || alimento.u === "ml") {
    qtd = Math.max(10, Math.round((alimento.base * fator) / 10) * 10);
  } else if (alimento.u === "ovos" || alimento.u === "un" && alimento.id === "ovo") {
    qtd = Math.max(1, Math.round(alimento.base * fator));
  } else {
    qtd = Math.max(0.5, Math.round(alimento.base * fator * 2) / 2);
  }
  const r = qtd / alimento.base;
  return { qtd, kcal: alimento.kcal * r, p: alimento.p * r, c: alimento.c * r, g: alimento.gd * r };
}

function qtdTexto(qtd, u) {
  if (u === "g" || u === "ml") return `${qtd} ${u}`;
  const inteiro = Math.floor(qtd), meio = qtd - inteiro >= 0.5;
  const num = inteiro === 0 && meio ? "½" : `${inteiro}${meio ? "½" : ""}`;
  return `${num} ${u}`;
}

function gerarCardapio(nutri, restricoes = [], seed = novaSemente()) {
  const rnd = criarRng(seed);
  const disponiveis = alimentosPermitidos(restricoes);
  const doGrupo = (g) => disponiveis.filter((a) => a.g === g);
  const usados = new Set();
  const refeicoes = MODELO_REFEICOES.map((m) => {
    const alvo = nutri.kcal * m.frac;
    const escolhidos = [];
    m.slots.forEach((slot) => {
      let opcoes = doGrupo(slot).filter((a) => !escolhidos.includes(a));
      if (slot === "prot" && !opcoes.length) opcoes = doGrupo("leg").filter((a) => !escolhidos.includes(a));
      if (slot === "prot-leve" && !opcoes.length) opcoes = doGrupo("oleag");
      if (!opcoes.length) return;
      const preferidas = opcoes.filter((a) => !usados.has(a.id));
      const a = rnd.pick(preferidas.length ? preferidas : opcoes);
      escolhidos.push(a);
      if (["prot", "carbo", "cafe"].includes(a.g)) usados.add(a.id);
    });
    const fixos = escolhidos.filter((a) => a.g === "veg" || a.g === "gord");
    const escalaveis = escolhidos.filter((a) => !fixos.includes(a));
    const kcalFixos = fixos.reduce((s, a) => s + a.kcal, 0);
    const kcalBase = escalaveis.reduce((s, a) => s + a.kcal, 0) || 1;
    const fator = clamp((alvo - kcalFixos) / kcalBase, 0.4, 3);
    const itens = escolhidos.map((a) => {
      const pr = fixos.includes(a) ? porcao(a, 1) : porcao(a, fator);
      return { id: a.id, nome: a.nome, qtd: pr.qtd, unidade: a.u, texto: qtdTexto(pr.qtd, a.u),
        kcal: Math.round(pr.kcal), p: Math.round(pr.p), c: Math.round(pr.c), g: Math.round(pr.g) };
    });
    const soma = (k) => itens.reduce((s, i) => s + i[k], 0);
    return { id: m.id, nome: m.nome, hora: m.hora, alvo: Math.round(alvo), itens,
      total: { kcal: soma("kcal"), p: soma("p"), c: soma("c"), g: soma("g") } };
  });
  const dia = ["kcal", "p", "c", "g"].reduce((o, k) => { o[k] = refeicoes.reduce((s, r) => s + r.total[k], 0); return o; }, {});
  return { seed, refeicoes, dia, restricoes: restricoes.slice(), geradoEm: new Date().toISOString() };
}

/* exporta para testes em Node */
if (typeof module !== "undefined") {
  module.exports = { criarRng, gerarTreino, gerarCombinacao, comboTexto, calcularNutricao, gerarCardapio, fasesRounds,
    fasesCircuito, fasesLivres, treinoTexto, idadeDe, calcularImc, classificarImc, mmss, alimentosPermitidos, PARAMS_NIVEL, FOCOS };
}
