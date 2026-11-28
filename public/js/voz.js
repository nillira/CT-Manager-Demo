"use strict";
/* =========================================================================
   TREINO POR VOZ: o sistema fala as combinações como um instrutor, em fases
   (Web Speech API do navegador — funciona offline na maioria dos aparelhos)
   ========================================================================= */
const vozDisponivel = () => typeof window !== "undefined" && "speechSynthesis" in window && typeof SpeechSynthesisUtterance !== "undefined";
const comboVozTexto = (tokens, numeros = false) => tokens.map((t) => (numeros && TOKENS_VOZ[t].num ? TOKENS_VOZ[t].num : TOKENS_VOZ[t].fala)).join(", ");
const comboVozVisual = (tokens, numeros = false) => tokens.map((t) => TOKENS_VOZ[t].fala + (numeros && TOKENS_VOZ[t].num ? ` (${["um", "dois", "três", "quatro", "cinco", "seis"].indexOf(TOKENS_VOZ[t].num) + 1})` : "")).join(" – ");

function configVoz() {
  if (!estado.voz) estado.voz = { nivel: 1, fases: null, roundSeg: 120, descanso: 45, intervalo: 4, taxa: 1, numeros: false, modo: "ensinar", voltas: 1 };
  const v = estado.voz;
  if (!v.fases || v.fases.nivel !== v.nivel) v.fases = { nivel: v.nivel, ativas: FASES_VOZ[v.nivel].map((_, i) => i) };
  return v;
}

function viewVoz() {
  const v = configVoz(), fases = FASES_VOZ[v.nivel];
  const ritmo = v.intervalo <= 3 ? "Rápido" : v.intervalo <= 5 ? "Médio" : "Lento";
  return `
  <div class="topo"><div><h1>Treino por voz</h1><p>Escolha o nível e as fases. O sistema fala as combinações como um instrutor: apresenta cada sequência, repete e depois mistura. Você controla o ritmo e a velocidade da fala.</p></div></div>
  ${vozDisponivel() ? "" : `<div class="aviso" style="margin-bottom:16px">${ic("alerta")}<div>Este navegador não oferece voz. O treino funciona mostrando os comandos na tela com sinais sonoros. Para ouvir a voz, use Chrome, Edge ou Safari.</div></div>`}
  <section class="painel">
    <div class="campo"><span>Nível</span>
      <div class="seletor-nivel" role="group" aria-label="Nível">${NIVEIS.map((n) => `<button type="button" aria-pressed="${v.nivel === n.id}" data-acao="vozNivel" data-n="${n.id}" style="--cor:var(--nv${n.id})"><b>${esc(n.nome === "Básico" ? "Iniciante" : n.nome)}</b><span></span></button>`).join("")}</div></div>
    <h3 style="margin:22px 0 10px">Fases (cada fase é um round)</h3>
    <div class="fases-voz">${fases.map((f, i) => `<label class="fase-voz ${v.fases.ativas.includes(i) ? "ativa" : ""}">
        <input type="checkbox" data-acao="vozFase" data-i="${i}" ${v.fases.ativas.includes(i) ? "checked" : ""}>
        <span><b>Fase ${i + 1}: ${esc(f.nome)}</b><small class="mudo" style="display:block">${esc(f.dica)}</small>
        <span class="combos-voz">${f.combos.map((c) => `<i>${esc(comboVozVisual(c, v.numeros))}</i>`).join("")}</span></span></label>`).join("")}</div>
    <div class="grade-form" style="margin-top:20px">
      <label class="campo"><span>Duração de cada round</span><select class="inp" data-voz="roundSeg">${[[60, "1 min"], [90, "1 min 30 s"], [120, "2 min"], [180, "3 min"]].map(([s, t]) => `<option value="${s}" ${v.roundSeg === s ? "selected" : ""}>${t}</option>`).join("")}</select></label>
      <label class="campo"><span>Descanso entre fases</span><select class="inp" data-voz="descanso">${[[30, "30 s"], [45, "45 s"], [60, "1 min"]].map(([s, t]) => `<option value="${s}" ${v.descanso === s ? "selected" : ""}>${t}</option>`).join("")}</select></label>
      <label class="campo"><span>Voltas (repetir as fases)</span><select class="inp" data-voz="voltas">${[1, 2, 3].map((n) => `<option value="${n}" ${v.voltas === n ? "selected" : ""}>${n}×</option>`).join("")}</select></label>
      <label class="campo"><span>Modo</span><select class="inp" data-voz="modo">
        <option value="ensinar" ${v.modo === "ensinar" ? "selected" : ""}>Ensinar: apresenta, repete e depois mistura</option>
        <option value="livre" ${v.modo === "livre" ? "selected" : ""}>Livre: combinações misturadas</option>
        <option value="sequencia" ${v.modo === "sequencia" ? "selected" : ""}>Sequência: na ordem da lista</option></select></label>
      <label class="campo"><span>Ritmo dos comandos: <b>${ritmo}</b> (a cada ${v.intervalo} s)</span><input type="range" min="2" max="8" step="0.5" value="${v.intervalo}" data-voz="intervalo"></label>
      <label class="campo"><span>Velocidade da fala: <b>${numBr(v.taxa, 1)}×</b></span><input type="range" min="0.7" max="1.6" step="0.1" value="${v.taxa}" data-voz="taxa"></label>
      <label class="check" style="align-self:end;min-height:42px"><input type="checkbox" data-voz="numeros" ${v.numeros ? "checked" : ""}> Falar os números do boxe (1 jab, 2 direto, 3 gancho…)</label>
    </div>
    <div class="acoes" style="margin-top:20px">
      <button class="btn prim" data-acao="vozIniciar" ${v.fases.ativas.length ? "" : "disabled"}>${ic("play")} Iniciar treino por voz</button>
      <button class="btn" data-acao="vozTestar">Testar voz</button>
      <span class="mudo pequeno" style="align-self:center">Duração total: ${minutosTexto(Math.round((v.fases.ativas.length * v.voltas * (v.roundSeg + v.descanso) - v.descanso + 10) / 60))}</span>
    </div>
  </section>
  <section class="painel secao" style="margin-top:22px"><h3 style="margin-bottom:10px">Glossário dos comandos</h3>
    <p class="mudo pequeno" style="margin-top:0">Para aluno destro (base com a perna esquerda à frente). “De esquerda” = membro da frente; sem indicação = de trás (direita).</p>
    <div class="glossario">${[["Socos", ["jab", "direto", "gancho", "ganchoT", "upper", "upperT", "cruzado"]], ["Chutes", ["chuteBaixo", "chuteBaixoF", "chuteMedio", "chuteMedioF", "chuteAlto", "teep", "troca"]],
      ["Joelhos e cotovelos", ["joelho", "joelhoF", "cotovelo", "cotoveloF", "cotoveloSobe", "clinch"]], ["Defesa e movimento", ["bloqueio", "cobre", "aparar", "esquiva", "pendulo", "angulo", "finta"]]]
      .map(([g, ts]) => `<div><b>${g}</b><ul>${ts.map((t) => `<li>${esc(TOKENS_VOZ[t].fala)}${TOKENS_VOZ[t].num ? ` <span class="mudo">(${["um", "dois", "três", "quatro", "cinco", "seis"].indexOf(TOKENS_VOZ[t].num) + 1})</span>` : ""}</li>`).join("")}</ul></div>`).join("")}</div>
    <p class="mudo pequeno" style="margin-bottom:0">Cruzado: soco de trás em arco por cima da guarda (overhand). Gancho: soco curto circular.</p>
  </section>`;
}

/* ------------------------------------------------------------------ motor do treino por voz */
const Voz = {
  plano: [], i: 0, restante: 0, rodando: false, timer: null, ultimo: 0, proximo: 0, fila: [], ultimoCombo: null, ctx: null, cfg: null, falando: false, bloqueioAte: 0,
  falar(texto, rate) {
    this.textoAtual = texto;
    if (!vozDisponivel()) return;
    try {
      const u = new SpeechSynthesisUtterance(texto);
      u.lang = "pt-BR"; u.rate = rate || this.cfg.taxa;
      const voz = speechSynthesis.getVoices().find((x) => /pt[-_]BR/i.test(x.lang)) || speechSynthesis.getVoices().find((x) => /^pt/i.test(x.lang));
      if (voz) u.voice = voz;
      speechSynthesis.speak(u);
    } catch (e) { /* sem voz: segue visual */ }
  },
  tom(freq, dur, quando = 0) {
    try {
      this.ctx = this.ctx || new (window.AudioContext || window.webkitAudioContext)();
      const t0 = this.ctx.currentTime + quando, o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.type = "triangle"; o.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.35, t0 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g).connect(this.ctx.destination); o.start(t0); o.stop(t0 + dur + 0.05);
    } catch (e) { /* sem áudio */ }
  },
  sino() { [0, 0.22, 0.44].forEach((t) => this.tom(1046, 0.45, t)); },
  iniciar(cfg) {
    this.cfg = Object.assign({}, cfg);
    const fases = FASES_VOZ[cfg.nivel];
    this.plano = [{ tipo: "preparo", seg: 10 }];
    for (let v = 0; v < cfg.voltas; v++) cfg.fases.ativas.forEach((fi, k) => {
      this.plano.push({ tipo: "round", fase: fases[fi], numFase: fi + 1, seg: cfg.roundSeg, volta: v + 1 });
      const ultimo = v === cfg.voltas - 1 && k === cfg.fases.ativas.length - 1;
      if (!ultimo) this.plano.push({ tipo: "descanso", seg: cfg.descanso });
    });
    this.i = -1; this.rodando = true;
    if (vozDisponivel()) { try { speechSynthesis.cancel(); } catch (e) { /* ok */ } }
    this.montar(); this.avancar();
    clearInterval(this.timer); this.ultimo = performance.now();
    this.timer = setInterval(() => this.tick(), 150);
    try { navigator.wakeLock?.request("screen").then((w) => { this.wake = w; }).catch(() => {}); } catch (e) { /* opcional */ }
  },
  rounds() { return this.plano.filter((p) => p.tipo === "round").length; },
  avancar() {
    this.i++;
    if (this.i >= this.plano.length) { this.finalizar(); return; }
    const p = this.plano[this.i];
    this.restante = p.seg;
    this.comando = "";
    if (p.tipo === "preparo") {
      const primeira = this.plano.find((x) => x.tipo === "round");
      this.falar(`Treino por voz. ${this.rounds()} rounds. Fase ${primeira.numFase}: ${primeira.fase.nome}. Guarda alta!`);
      this.comando = "Guarda!";
    } else if (p.tipo === "round") {
      this.sino();
      const n = this.plano.slice(0, this.i + 1).filter((x) => x.tipo === "round").length;
      this.falar(`Round ${n}. ${p.fase.dica}`);
      this.fila = this.cfg.modo === "ensinar" ? p.fase.combos.flatMap((c) => [{ c, novo: true }, { c }, { c }])
        : this.cfg.modo === "sequencia" ? p.fase.combos.map((c) => ({ c })) : [];
      this.proximo = Math.min(this.restante - 1, this.restante - 3.5);   // espera a introdução
      this.bloqueioAte = performance.now() + 3500;
      this.comando = p.fase.nome;
    } else {
      [0, 0.6].forEach((t) => this.tom(523, 0.6, t));
      const prox = this.plano.slice(this.i + 1).find((x) => x.tipo === "round");
      this.falar(`Tempo! Descanso.${prox ? ` Próxima fase: ${prox.fase.nome}.` : ""}`);
      this.comando = "Descanso";
    }
    this.atualizar();
  },
  proximoCombo(p) {
    if (!this.fila.length) {
      if (this.cfg.modo === "sequencia") this.fila = p.fase.combos.map((c) => ({ c }));
      else {
        let c; let guarda = 0;
        do { c = p.fase.combos[Math.floor(Math.random() * p.fase.combos.length)]; } while (c === this.ultimoCombo && p.fase.combos.length > 1 && guarda++ < 10);
        this.fila = [{ c }];
      }
    }
    const item = this.fila.shift();
    this.ultimoCombo = item.c;
    return item;
  },
  tick() {
    const agora = performance.now(), dt = (agora - this.ultimo) / 1000;
    this.ultimo = agora;
    if (!this.rodando || this.i >= this.plano.length) return;
    const p = this.plano[this.i];
    const antes = Math.ceil(this.restante);
    this.restante -= dt;
    const seg = Math.ceil(this.restante);
    if (seg !== antes) {
      if (p.tipo === "round" && seg === 10 && p.seg > 30) { this.tom(1500, 0.06); this.tom(1500, 0.06, 0.14); this.falar("Dez segundos! Acelera!"); this.bloqueioAte = agora + 1500; }
      if (p.tipo !== "round" && seg <= 3 && seg >= 1) this.tom(1200, 0.08);
      if (p.tipo === "descanso" && seg === 10) this.falar("Prepare-se.");
    }
    if (p.tipo === "round" && this.restante <= this.proximo && agora >= this.bloqueioAte && this.restante > 1.5) {
      const ocupado = vozDisponivel() && speechSynthesis.speaking;
      if (!ocupado) {
        const item = this.proximoCombo(p);
        const texto = comboVozTexto(item.c, this.cfg.numeros);
        this.falar(item.novo ? `Agora: ${texto}` : texto);
        this.comando = comboVozVisual(item.c, this.cfg.numeros);
        this.proximo = this.restante - this.cfg.intervalo - (item.novo ? 1.5 : 0) - Math.max(0, item.c.length - 2) * 0.5;
        this.atualizar();
      }
    }
    if (this.restante <= 0) this.avancar();
    this.atualizarRelogio();
  },
  montar() {
    $("#relogio-raiz").innerHTML = `<div class="relogio voz" role="dialog" aria-modal="true" aria-label="Treino por voz">
      <div class="relogio-topo"><b>Treino por voz · ${esc(nivelNome(this.cfg.nivel) === "Básico" ? "Iniciante" : nivelNome(this.cfg.nivel))}</b><span id="vz-cont"></span>
        <button class="btn mini" data-acao="vozEncerrar">${ic("x")} Encerrar</button></div>
      <div class="relogio-centro" aria-live="polite">
        <div class="relogio-fase" id="vz-fase"></div>
        <div class="voz-comando" id="vz-comando"></div>
        <div class="relogio-sub"><span id="vz-tempo" class="voz-tempo">0:00</span></div>
      </div>
      <div class="relogio-prog"><i id="vz-prog"></i></div>
      <div class="relogio-botoes">
        <button class="btn" data-acao="vozRitmo" data-d="1">Mais devagar</button>
        <button class="btn prim" data-acao="vozPausar" id="vz-pausa">${ic("pause")} Pausar</button>
        <button class="btn" data-acao="vozRitmo" data-d="-1">Mais rápido</button>
        <button class="btn" data-acao="vozPular">${ic("pular")} Próxima fase</button>
      </div>
      <p class="pequeno" style="text-align:center;opacity:.8;margin:10px 0 0" id="vz-info"></p>
    </div>`;
  },
  atualizar() {
    const raiz = $("#relogio-raiz .relogio");
    if (!raiz) return;
    const p = this.plano[this.i] || { tipo: "fim" };
    raiz.className = "relogio voz " + (p.tipo === "round" ? "round" : p.tipo === "descanso" ? "descanso" : p.tipo === "fim" ? "fim" : "preparo");
    $("#vz-fase").textContent = p.tipo === "round" ? `Fase ${p.numFase}: ${p.fase.nome}` : p.tipo === "descanso" ? "Descanso" : p.tipo === "fim" ? "Treino concluído" : "Prepare-se";
    $("#vz-comando").textContent = this.comando || "";
    const n = this.plano.slice(0, this.i + 1).filter((x) => x.tipo === "round").length;
    $("#vz-cont").textContent = `${Math.min(n, this.rounds())} / ${this.rounds()}`;
    $("#vz-info").textContent = `Ritmo: comando a cada ${numBr(this.cfg.intervalo, 1)} s · fala ${numBr(this.cfg.taxa, 1)}× · espaço pausa`;
    $("#vz-pausa").innerHTML = p.tipo === "fim" ? `${ic("play")} Recomeçar` : this.rodando ? `${ic("pause")} Pausar` : `${ic("play")} Continuar`;
    this.atualizarRelogio();
  },
  atualizarRelogio() {
    const p = this.plano[this.i];
    if (!p || !$("#vz-tempo")) return;
    $("#vz-tempo").textContent = mmss(this.restante);
    $("#vz-prog").style.width = `${clamp(100 - (this.restante / p.seg) * 100, 0, 100)}%`;
  },
  pausar() {
    if (this.i >= this.plano.length) { this.iniciar(this.cfg); return; }
    this.rodando = !this.rodando; this.ultimo = performance.now();
    if (vozDisponivel()) { try { if (this.rodando) speechSynthesis.resume(); else speechSynthesis.cancel(); } catch (e) { /* ok */ } }
    this.atualizar();
  },
  pularFase() {
    if (vozDisponivel()) { try { speechSynthesis.cancel(); } catch (e) { /* ok */ } }
    while (this.i < this.plano.length - 1 && this.plano[this.i + 1].tipo !== "round") this.i++;
    this.avancar();
  },
  ritmo(delta) { this.cfg.intervalo = clamp(this.cfg.intervalo + delta, 1.5, 10); estado.voz.intervalo = this.cfg.intervalo; this.atualizar(); },
  finalizar() {
    this.i = this.plano.length; this.rodando = false;
    [0, 0.6, 1.2].forEach((t) => this.tom(784, 0.55, t));
    this.falar("Treino concluído. Bom trabalho!");
    this.comando = "Bom trabalho!";
    this.atualizar();
  },
  encerrar() {
    clearInterval(this.timer); this.rodando = false;
    if (vozDisponivel()) { try { speechSynthesis.cancel(); } catch (e) { /* ok */ } }
    try { this.wake?.release(); } catch (e) { /* ok */ }
    $("#relogio-raiz").innerHTML = "";
  },
};
