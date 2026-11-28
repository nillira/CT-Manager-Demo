"use strict";
/* =========================================================================
   CHAMADA POR FOTO — reconhecimento facial
   Tudo roda no navegador (face-api + TensorFlow.js). A foto da turma NÃO é enviada
   ao servidor nem guardada: só as presenças confirmadas pelo professor são salvas.
   Os alunos são reconhecidos pela foto do cadastro.
   ========================================================================= */
const Facial = {
  LIMITE: 0.42,          // distância máxima para propor "é esse aluno" (0 = idêntico; 0.6 é o padrão da biblioteca, mais frouxo)
  ALTA: 0.34,            // até aqui a correspondência já vem marcada; acima (confiança média) o professor precisa marcar
  LIMITE_SUGESTAO: 0.62, // abaixo disso, sugere o aluno mais parecido para o professor conferir
  MAX_LADO: 1600,        // fotos maiores são reduzidas antes da análise
  CHAVE_CACHE: "ctm-faces-v1",
  _carga: null,
  _descritores: new Map(),   // alunoId -> { h, d: Float32Array | null }
  sessao: null,

  /* ------------------------------------------------ carregamento (só na primeira vez que usar) */
  carregarScript(src) {
    return new Promise((ok, falha) => {
      const s = document.createElement("script");
      s.src = src; s.async = true;
      s.onload = ok; s.onerror = () => falha(new Error("Não foi possível carregar o reconhecimento facial."));
      document.head.appendChild(s);
    });
  },
  carregar(aviso) {
    if (!this._carga) {
      this._carga = (async () => {
        if (!window.faceapi) { aviso?.("Carregando reconhecimento facial (apenas na primeira vez)…"); await this.carregarScript("/vendor/face-api.js"); }
        const tf = faceapi.tf;
        try { await tf.setBackend("webgl"); await tf.ready(); } catch (e) { await tf.setBackend("cpu"); await tf.ready(); }
        const dir = "/vendor/modelos-face";
        await Promise.all([faceapi.nets.ssdMobilenetv1.loadFromUri(dir), faceapi.nets.faceLandmark68Net.loadFromUri(dir), faceapi.nets.faceRecognitionNet.loadFromUri(dir)]);
      })().catch((e) => { this._carga = null; throw e; });
    }
    return this._carga;
  },

  /* ------------------------------------------------ imagens */
  carregarImagem(src) {
    return new Promise((ok, falha) => {
      const img = new Image();
      img.onload = () => ok(img);
      img.onerror = () => falha(new Error("Não foi possível abrir a imagem."));
      img.src = src;
    });
  },
  /* lê o arquivo, aplica a orientação do celular e reduz o tamanho; devolve um canvas */
  async canvasDoArquivo(arquivo) {
    if (!/^image\//.test(arquivo.type)) throw new Error("Escolha uma imagem (JPG ou PNG).");
    if (arquivo.size > 30 * 1024 * 1024) throw new Error("Imagem muito grande (máximo 30 MB).");
    const dataUrl = await new Promise((ok, falha) => {
      const l = new FileReader();
      l.onload = () => ok(l.result); l.onerror = () => falha(new Error("Não foi possível ler a imagem."));
      l.readAsDataURL(arquivo);
    });
    const img = await this.carregarImagem(dataUrl);
    const k = Math.min(1, this.MAX_LADO / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    return c;
  },
  recorte(canvas, caixa, margem = 0.35) {
    const mx = caixa.width * margem, my = caixa.height * margem;
    const x = Math.max(0, caixa.x - mx), y = Math.max(0, caixa.y - my);
    const w = Math.min(canvas.width - x, caixa.width + 2 * mx), h = Math.min(canvas.height - y, caixa.height + 2 * my);
    const lado = 96, r = document.createElement("canvas");
    r.width = lado; r.height = Math.max(1, Math.round(lado * h / w));
    r.getContext("2d").drawImage(canvas, x, y, w, h, 0, 0, r.width, r.height);
    return r.toDataURL("image/jpeg", 0.8);
  },

  /* ------------------------------------------------ rostos dos alunos (da foto do cadastro) */
  hashFoto(foto) {
    let h = 5381;
    for (let i = 0; i < foto.length; i += 37) h = ((h << 5) + h + foto.charCodeAt(i)) | 0;
    return `${foto.length}:${h}`;
  },
  lerCache() { try { return JSON.parse(localStorage.getItem(this.CHAVE_CACHE) || "{}") || {}; } catch (e) { return {}; } },
  gravarCache() {
    try {
      const o = {};
      this._descritores.forEach((v, id) => { o[id] = { h: v.h, d: v.d ? Array.from(v.d, (n) => Math.round(n * 1e4) / 1e4) : null }; });
      localStorage.setItem(this.CHAVE_CACHE, JSON.stringify(o));
    } catch (e) { /* sem espaço ou bloqueado: continua só em memória */ }
  },
  limparCache() { this._descritores.clear(); try { localStorage.removeItem(this.CHAVE_CACHE); } catch (e) { /* ok */ } },
  opcoes(minimo = 0.5) { return new faceapi.SsdMobilenetv1Options({ minConfidence: minimo, maxResults: 80 }); },

  /* calcula (ou reaproveita) o descritor de cada aluno ativo com foto */
  async prepararAlunos(alunos, progresso) {
    await this.carregar(progresso);
    if (!this._descritores.size) {
      const c = this.lerCache();
      Object.keys(c).forEach((id) => { if (c[id] && c[id].h) this._descritores.set(id, { h: c[id].h, d: c[id].d ? Float32Array.from(c[id].d) : null }); });
    }
    const lista = alunos.filter((a) => a.status !== "Inativo" && a.foto);
    const pendentes = lista.filter((a) => { const v = this._descritores.get(a.id); return !v || v.h !== this.hashFoto(a.foto); });
    let feitos = 0;
    for (const a of pendentes) {
      progresso?.(`Lendo as fotos dos alunos… ${++feitos}/${pendentes.length}`);
      let d = null;
      try {
        const img = await this.carregarImagem(a.foto);
        const r = await faceapi.detectSingleFace(img, this.opcoes(0.4)).withFaceLandmarks().withFaceDescriptor();
        d = r ? r.descriptor : null;
      } catch (e) { d = null; }
      this._descritores.set(a.id, { h: this.hashFoto(a.foto), d });
      await new Promise((r) => setTimeout(r, 0));   // deixa a tela respirar
    }
    if (pendentes.length) this.gravarCache();
    const conhecidos = lista.filter((a) => this._descritores.get(a.id)?.d);
    return {
      conhecidos,
      semRosto: lista.filter((a) => !this._descritores.get(a.id)?.d),
      semFoto: alunos.filter((a) => a.status !== "Inativo" && !a.foto),
    };
  },

  dist(a, b) { let s = 0; for (let i = 0; i < a.length; i++) { const d = a[i] - b[i]; s += d * d; } return Math.sqrt(s); },

  /* ------------------------------------------------ analisa uma foto da turma */
  async analisarFoto(arquivo, conhecidos) {
    const canvas = await this.canvasDoArquivo(arquivo);
    const deteccoes = await faceapi.detectAllFaces(canvas, this.opcoes(0.5)).withFaceLandmarks().withFaceDescriptors();
    const rostos = deteccoes.map((d) => {
      const caixa = d.detection.box;
      const ranking = conhecidos.map((a) => ({ aluno: a, dist: this.dist(d.descriptor, this._descritores.get(a.id).d) })).sort((x, y) => x.dist - y.dist);
      return { caixa: { x: caixa.x, y: caixa.y, width: caixa.width, height: caixa.height }, miniatura: this.recorte(canvas, caixa), ranking, alunoId: "", dist: null, origem: "" };
    });
    return { canvas, rostos };
  },

  /* decide quem é quem: cada aluno só pode aparecer uma vez; vence o rosto mais parecido */
  atribuir(rostos) {
    rostos.forEach((r) => { r.alunoId = ""; r.dist = null; r.origem = ""; r.marcado = true; });
    const pares = [];
    rostos.forEach((r, i) => r.ranking.forEach((c) => { if (c.dist <= this.LIMITE) pares.push({ i, id: c.aluno.id, dist: c.dist }); }));
    pares.sort((a, b) => a.dist - b.dist);
    const usados = new Set();
    pares.forEach((p) => {
      const r = rostos[p.i];
      if (r.alunoId || usados.has(p.id)) return;
      r.alunoId = p.id; r.dist = p.dist; r.origem = "auto"; r.marcado = p.dist <= this.ALTA; usados.add(p.id);
    });
  },

  confianca(dist) { return dist == null ? "" : dist <= this.ALTA ? "alta" : "média"; },

  /* desenha a foto com as caixas numeradas (verde = reconhecido, laranja = não reconhecido) */
  fotoMarcada(canvas, rostos) {
    const k = Math.min(1, 900 / canvas.width), c = document.createElement("canvas");
    c.width = Math.round(canvas.width * k); c.height = Math.round(canvas.height * k);
    const g = c.getContext("2d");
    g.drawImage(canvas, 0, 0, c.width, c.height);
    g.lineWidth = Math.max(2, c.width / 300);
    g.font = `700 ${Math.max(12, Math.round(c.width / 45))}px sans-serif`;
    g.textBaseline = "top";
    rostos.forEach((r) => {
      const ok = !!r.alunoId, b = r.caixa;
      g.strokeStyle = ok ? "#1E7F4F" : "#E06A1B";
      g.strokeRect(b.x * k, b.y * k, b.width * k, b.height * k);
      const t = String(r.n), w = g.measureText(t).width + 8, h = parseInt(g.font.match(/(\d+)px/)[1], 10) + 4;
      g.fillStyle = g.strokeStyle; g.fillRect(b.x * k, b.y * k, w, h);
      g.fillStyle = "#fff"; g.fillText(t, b.x * k + 4, b.y * k + 2);
    });
    return c.toDataURL("image/jpeg", 0.82);
  },
};

/* ======================================================================= tela "Chamada por foto" */
function facialAbrir() {
  const aula = estado.chamada.aula;
  if (!aula) return;
  Facial.sessao = { fotos: [], rostos: [], conhecidos: [], semRosto: [], semFoto: [], pronto: false, ocupado: true, msg: "Preparando…", erro: "", n: 0 };
  abrirModal({
    titulo: "Chamada por foto", largura: 860,
    corpo: `<div id="facial-corpo"></div>`,
    rodape: `<span id="facial-rodape" style="display:contents"></span>`,
    aoFechar: () => { Facial.sessao = null; },
  });
  facialDesenhar();
  const s = Facial.sessao;
  Facial.prepararAlunos(estado.alunos, (m) => { if (Facial.sessao === s) { s.msg = m; facialMensagem(); } })
    .then((r) => { if (Facial.sessao !== s) return; Object.assign(s, { conhecidos: r.conhecidos, semRosto: r.semRosto, semFoto: r.semFoto, pronto: true, ocupado: false, msg: "" }); facialDesenhar(); })
    .catch((e) => { if (Facial.sessao !== s) return; Object.assign(s, { ocupado: false, pronto: false, erro: e.message || "Erro ao iniciar o reconhecimento facial." }); facialDesenhar(); });
}

function facialMensagem() {
  const el = $("#facial-msg");
  if (el) el.textContent = Facial.sessao.msg;
}

function facialPresencasAtuais() { return estado.chamada.aula.presencas || {}; }

function facialSelecionados() {
  const s = Facial.sessao, vistos = new Set(), res = [];
  s.rostos.forEach((r) => { if (r.alunoId && r.marcado !== false && !vistos.has(r.alunoId)) { vistos.add(r.alunoId); res.push(r); } });
  return res;
}

function facialDesenhar() {
  const s = Facial.sessao;
  if (!s || !$("#facial-corpo")) return;
  const aula = estado.chamada.aula, turma = aula.turmaId ? turmaPorId(aula.turmaId) : null;
  const matric = turma ? new Set(alunosDaTurma(turma.id).map((a) => a.id)) : null;
  const jaP = facialPresencasAtuais();
  const nomeAluno = (id) => (alunoPorId(id) || {}).nome || "?";
  const opcoesAlunos = (r) => {
    const sug = r.ranking.find((c) => c.dist <= Facial.LIMITE_SUGESTAO && !r.alunoId);
    const outros = estado.alunos.filter((a) => a.status !== "Inativo").sort((x, y) => x.nome.localeCompare(y.nome, "pt-BR"));
    return `<option value="">${r.alunoId ? "Trocar aluno…" : "Quem é? (ignorar)"}</option>
      ${sug ? `<option value="${esc(sug.aluno.id)}">★ ${esc(sug.aluno.nome)} (parecido)</option>` : ""}
      ${outros.map((a) => `<option value="${esc(a.id)}" ${a.id === r.alunoId ? "selected" : ""}>${esc(a.nome)}</option>`).join("")}`;
  };

  let corpo = "";
  if (s.erro) {
    corpo = `<div class="aviso" role="alert"><span>${esc(s.erro)}</span></div>
      ${s.pronto ? "" : `<p class="mudo pequeno">Feche e tente de novo. Se continuar, recarregue a página (Ctrl+F5).</p>`}`;
  } else if (!s.pronto) {
    corpo = `<p class="mudo" id="facial-msg" aria-live="polite">${esc(s.msg)}</p>`;
  } else {
    const avisos = [];
    if (!s.conhecidos.length) avisos.push(`Nenhum aluno com foto de rosto legível. Cadastre ou troque a foto dos alunos (rosto de frente, bem iluminado) para o reconhecimento funcionar.`);
    if (s.semRosto.length) avisos.push(`Não encontrei rosto na foto de cadastro de: ${s.semRosto.map((a) => esc(a.nome)).join(", ")}. Troque a foto deles para serem reconhecidos.`);
    if (s.semFoto.length) avisos.push(`Sem foto no cadastro: ${s.semFoto.length} aluno(s). Eles precisam ser marcados à mão.`);
    corpo = `
      <p style="margin-top:0">Tire uma foto da turma (ou escolha da galeria). O sistema reconhece quem está na foto pela foto do cadastro. <b>Nada é marcado até você confirmar.</b> Reconhecimentos de confiança média vêm desmarcados.</p>
      <div class="acoes" style="margin-bottom:14px">
        <label class="btn prim" style="cursor:pointer">${ic("camera")} Tirar foto
          <input type="file" accept="image/*" capture="environment" data-facial-arquivo class="sr-only"></label>
        <label class="btn" style="cursor:pointer">${ic("mais")} Escolher da galeria
          <input type="file" accept="image/*" multiple data-facial-arquivo class="sr-only"></label>
      </div>
      ${avisos.length ? `<ul class="mudo pequeno" style="margin:0 0 14px;padding-left:18px">${avisos.map((v) => `<li>${v}</li>`).join("")}</ul>` : ""}
      ${s.ocupado ? `<p class="mudo" id="facial-msg" aria-live="polite">${esc(s.msg)}</p>` : ""}
      ${s.fotos.length ? `<div class="facial-fotos">${s.fotos.map((f) => `<img src="${f}" alt="Foto da turma com os rostos marcados">`).join("")}</div>` : ""}
      ${s.rostos.length ? `
        <h3 style="margin:16px 0 8px">${s.rostos.length} rosto(s) encontrado(s)</h3>
        <ul class="lista facial-lista">${s.rostos.map((r, i) => {
          const a = r.alunoId ? alunoPorId(r.alunoId) : null;
          const visitante = a && matric && !matric.has(a.id);
          const ja = a && jaP[a.id] === "P";
          return `<li class="linha-chamada facial-linha">
            <span class="facial-num ${a ? "ok" : ""}">${r.n}</span>
            <img class="facial-mini" src="${r.miniatura}" alt="Rosto ${r.n}">
            <span class="principal">
              ${a ? `<b>${esc(a.nome)}</b>
                <span>${r.origem === "auto" ? `<span class="pill ${Facial.confianca(r.dist) === "alta" ? "ok" : "aviso-pill"}">Confiança ${Facial.confianca(r.dist)}${Facial.confianca(r.dist) === "alta" ? "" : " · confira antes de marcar"}</span>` : `<span class="pill">Escolhido por você</span>`}
                  ${visitante ? `<span class="pill aviso-pill">Visitante</span>` : ""}${ja ? `<span class="pill">já estava presente</span>` : ""}</span>`
              : `<b>Não reconhecido</b><span class="mudo">Escolha quem é, ou ignore.</span>`}
            </span>
            <select class="inp facial-sel" data-facial-sel="${i}" aria-label="Quem é o rosto ${r.n}?">${opcoesAlunos(r)}</select>
            ${a ? `<label class="facial-ok"><input type="checkbox" data-facial-marcar="${i}" ${r.marcado !== false ? "checked" : ""}> Presente</label>` : ""}
          </li>`; }).join("")}</ul>` : s.fotos.length && !s.ocupado ? `<p class="mudo">Nenhum rosto encontrado. Tente de mais perto, com mais luz e rostos de frente.</p>` : ""}`;
  }
  $("#facial-corpo").innerHTML = corpo;
  facialRodape();
}

function facialRodape() {
  const s = Facial.sessao, el = $("#facial-rodape");
  if (!s || !el) return;
  const sel = facialSelecionados(), novos = sel.filter((r) => facialPresencasAtuais()[r.alunoId] !== "P").length;
  el.innerHTML = `<button type="button" class="btn" data-acao="fecharModal">Cancelar</button>
    <button type="button" class="btn prim" data-acao="facialConfirmar" ${sel.length ? "" : "disabled"}>${ic("salvar")} Confirmar presença de ${sel.length}${sel.length && novos !== sel.length ? ` (${novos} nova${novos === 1 ? "" : "s"})` : ""}</button>`;
}

async function facialProcessar(arquivos) {
  const s = Facial.sessao;
  if (!s || !s.pronto || s.ocupado) return;
  s.ocupado = true; s.erro = "";
  facialDesenhar();
  try {
    for (let i = 0; i < arquivos.length; i++) {
      s.msg = `Analisando foto ${i + 1} de ${arquivos.length}…`; facialMensagem();
      await new Promise((r) => setTimeout(r, 30));
      const { canvas, rostos } = await Facial.analisarFoto(arquivos[i], s.conhecidos);
      rostos.forEach((r) => { r.foto = canvas; });
      s.rostos = s.rostos.concat(rostos);
      s.canvasFotos = (s.canvasFotos || []).concat([{ canvas, rostos }]);
    }
    if (Facial.sessao !== s) return;
    Facial.atribuir(s.rostos);
    s.rostos.forEach((r, i) => { r.n = i + 1; });
    s.fotos = s.canvasFotos.map((f) => Facial.fotoMarcada(f.canvas, f.rostos));
  } catch (e) {
    if (Facial.sessao === s) s.erro = e.message || "Não foi possível analisar a foto.";
  }
  if (Facial.sessao !== s) return;
  s.ocupado = false; s.msg = "";
  facialDesenhar();
}

function facialRefazerMarcacao() {
  const s = Facial.sessao;
  s.fotos = s.canvasFotos.map((f) => Facial.fotoMarcada(f.canvas, f.rostos));
  facialDesenhar();
}

document.addEventListener("change", (e) => {
  const el = e.target;
  if (!Facial.sessao) return;
  if (el.matches("[data-facial-arquivo]")) {
    const arquivos = Array.from(el.files || []);
    el.value = "";
    if (arquivos.length) facialProcessar(arquivos);
  } else if (el.matches("[data-facial-sel]")) {
    const r = Facial.sessao.rostos[Number(el.dataset.facialSel)];
    if (!r) return;
    if (el.value) {
      // se outro rosto já estava com esse aluno, ele fica sem aluno (um aluno = um rosto)
      Facial.sessao.rostos.forEach((o) => { if (o !== r && o.alunoId === el.value) { o.alunoId = ""; o.dist = null; o.origem = ""; } });
      r.alunoId = el.value; r.origem = "manual"; r.marcado = true; r.dist = null;
    } else { r.alunoId = ""; r.origem = ""; r.dist = null; }
    facialRefazerMarcacao();
  } else if (el.matches("[data-facial-marcar]")) {
    const r = Facial.sessao.rostos[Number(el.dataset.facialMarcar)];
    if (r) { r.marcado = el.checked; facialRodape(); }
  }
});

Object.assign(ACOES, {
  chamadaFoto: () => facialAbrir(),
  facialConfirmar: () => {
    const s = Facial.sessao;
    if (!s) return;
    const aula = estado.chamada.aula, turma = aula.turmaId ? turmaPorId(aula.turmaId) : null;
    const matric = turma ? new Set(alunosDaTurma(turma.id).map((a) => a.id)) : null;
    const sel = facialSelecionados();
    let novos = 0, visitantes = 0;
    sel.forEach((r) => {
      if (aula.presencas[r.alunoId] !== "P") novos++;
      aula.presencas[r.alunoId] = "P";
      if (matric && !matric.has(r.alunoId) && !(aula.extras || []).includes(r.alunoId)) { aula.extras = (aula.extras || []).concat([r.alunoId]); visitantes++; }
    });
    fecharModal(true);
    toast(`${sel.length} presença(s) marcada(s) pela foto${novos !== sel.length ? ` (${novos} nova(s))` : ""}${visitantes ? `, ${visitantes} visitante(s)` : ""}. Confira e toque em Salvar chamada.`);
    render();
  },
});
