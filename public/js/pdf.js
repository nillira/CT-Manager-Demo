"use strict";
/* =========================================================================
   PDF FORMATADO (pdf-lib, gerado no navegador): treino, ficha do aluno,
   carteirinha do CT e recibo de mensalidade
   ========================================================================= */
const NOME_SISTEMA = "CT Manager";
const CP1252 = "€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ";
function txt(t) {
  return String(t ?? "").replace(/→/g, "›").replace(/[−–]/g, "-").replace(/✓/g, "OK").replace(/≥/g, ">=").replace(/≤/g, "<=").replace(/★/g, "*")
    .replace(/[\u00A0\u2009\u202F]/g, " ").split("").map((c) => (c.charCodeAt(0) < 256 || CP1252.includes(c) ? c : "?")).join("");
}
function hexRgb(h) {
  const m = String(h || "#000000").replace("#", "");
  return PDFLib.rgb(parseInt(m.slice(0, 2), 16) / 255, parseInt(m.slice(2, 4), 16) / 255, parseInt(m.slice(4, 6), 16) / 255);
}
const COR = { tinta: "#131A2A", tinta2: "#566174", tinta3: "#8792A3", linha: "#D8DDE4", fundo: "#F3F5F8", ouro: "#F2B705", verm: "#C8102E",
  azul: "#1F4E9C", verde: "#1E7F4F", branco: "#FFFFFF", laranja: "#E06A1B" };
const COR_BLOCO = { aquecimento: "#F2B705", mobilidade: "#8FAE5D", tecnica: "#1F4E9C", rounds: "#C8102E", condicionamento: "#E06A1B", alongamento: "#6B8BA4",
  agilidade: "#8FAE5D", wod: "#E06A1B", core: "#1F4E9C", grupo: "#7B4BB7" };

class Pdf {
  static async criar(titulo, { tamanho = [595.28, 841.89], cabecalho = true } = {}) {
    if (!window.PDFLib) throw new Error("Biblioteca de PDF não carregada.");
    const p = new Pdf();
    p.doc = await PDFLib.PDFDocument.create();
    p.doc.setTitle(txt(titulo)); p.doc.setCreator(NOME_SISTEMA); p.doc.setProducer(NOME_SISTEMA);
    p.f = await p.doc.embedFont(PDFLib.StandardFonts.Helvetica);
    p.fb = await p.doc.embedFont(PDFLib.StandardFonts.HelveticaBold);
    p.tamanho = tamanho; p.m = 40; p.usaCabecalho = cabecalho; p.titulo = titulo;
    p.novaPagina();
    return p;
  }
  get W() { return this.tamanho[0]; }
  get H() { return this.tamanho[1]; }
  get largura() { return this.W - 2 * this.m - (this.recuoDir || 0); }
  novaPagina() {
    this.pg = this.doc.addPage(this.tamanho);
    this.y = this.H - this.m;
    if (this.usaCabecalho) {
      const c = estado.config || {};
      this.ret(0, this.H - 52, this.W, 52, COR.tinta);
      this.ret(0, this.H - 55, this.W, 3, COR.ouro);
      this.escrever(c.nomeCt || NOME_SISTEMA, this.m, this.H - 30, 15, { bold: true, cor: COR.ouro });
      this.escrever([c.cidade, c.telefone].filter(Boolean).join("  ·  "), this.m, this.H - 44, 8.5, { cor: "#C9D1DD" });
      const dir = `${this.titulo}`;
      this.escrever(dir, this.W - this.m - this.f.widthOfTextAtSize(txt(dir), 9), this.H - 30, 9, { cor: "#FFFFFF" });
      const em = `Emitido em ${fmtData(hojeISO())}`;
      this.escrever(em, this.W - this.m - this.f.widthOfTextAtSize(em, 8), this.H - 44, 8, { cor: "#C9D1DD" });
      this.y = this.H - 78;
    }
  }
  garantir(h) { if (this.y - h < this.m + 24) this.novaPagina(); }
  /* ------------------------------------------------ primitivas */
  ret(x, y, w, h, cor, borda = null, esp = 0.8) {
    this.pg.drawRectangle({ x, y, width: w, height: h, color: cor ? hexRgb(cor) : undefined, borderColor: borda ? hexRgb(borda) : undefined, borderWidth: borda ? esp : 0 });
  }
  linha(x1, y1, x2, y2, cor = COR.linha, esp = 0.8) { this.pg.drawLine({ start: { x: x1, y: y1 }, end: { x: x2, y: y2 }, thickness: esp, color: hexRgb(cor) }); }
  escrever(t, x, y, size = 10, { bold = false, cor = COR.tinta } = {}) {
    this.pg.drawText(txt(t), { x, y, size, font: bold ? this.fb : this.f, color: hexRgb(cor) });
  }
  medir(t, size, bold = false) { return (bold ? this.fb : this.f).widthOfTextAtSize(txt(t), size); }
  quebrar(t, size, largura, bold = false) {
    const linhas = [];
    String(t ?? "").split("\n").forEach((par) => {
      let atual = "";
      for (const palavra of par.split(/\s+/)) {
        const teste = atual ? `${atual} ${palavra}` : palavra;
        if (this.medir(teste, size, bold) > largura && atual) { linhas.push(atual); atual = palavra; } else atual = teste;
      }
      linhas.push(atual);
    });
    return linhas;
  }
  /* ------------------------------------------------ blocos de conteúdo */
  espaco(h = 8) { this.y -= h; }
  tituloDoc(t, sub = "") {
    this.garantir(50);
    this.escrever(t.toUpperCase(), this.m, this.y - 18, 20, { bold: true });
    this.y -= 26;
    if (sub) { this.escrever(sub, this.m, this.y - 10, 10, { cor: COR.tinta2 }); this.y -= 16; }
    this.y -= 6;
  }
  secao(t, cor = COR.ouro, reserva = 80) {
    this.garantir(reserva);   // evita título sozinho no fim da página
    this.y -= 10;
    this.ret(this.m, this.y - 14, 4, 16, cor);
    this.escrever(t.toUpperCase(), this.m + 10, this.y - 11, 11.5, { bold: true, cor: COR.azul });
    this.y -= 24;
  }
  paragrafo(t, { size = 9.5, cor = COR.tinta, bold = false, x = this.m, largura = this.largura, entre = 3 } = {}) {
    for (const l of this.quebrar(t, size, largura, bold)) {
      this.garantir(size + entre);
      this.escrever(l, x, this.y - size, size, { bold, cor });
      this.y -= size + entre;
    }
  }
  kv(pares, colunas = 3) {
    const larg = this.largura / colunas;
    for (let i = 0; i < pares.length; i += colunas) {
      const grupo = pares.slice(i, i + colunas);
      const alturas = grupo.map(([, v]) => this.quebrar(v == null || v === "" ? "—" : String(v), 9.5, larg - 10).length);
      const h = 12 + Math.max(...alturas) * 12;
      this.garantir(h + 4);
      grupo.forEach(([k, v], j) => {
        const x = this.m + j * larg;
        this.escrever(k, x, this.y - 8, 7.5, { cor: COR.tinta2 });
        this.quebrar(v == null || v === "" ? "—" : String(v), 9.5, larg - 10).forEach((l, n) => this.escrever(l, x, this.y - 20 - n * 12, 9.5));
      });
      this.y -= h + 4;
    }
  }
  caixa(t, { cor = COR.verm, fundo = "#FDF1F3", size = 9 } = {}) {
    const linhas = this.quebrar(t, size, this.largura - 20);
    const h = linhas.length * (size + 3) + 12;
    this.garantir(h + 6);
    this.ret(this.m, this.y - h, this.largura, h, fundo, cor, 1);
    linhas.forEach((l, i) => this.escrever(l, this.m + 10, this.y - 8 - size - i * (size + 3), size));
    this.y -= h + 8;
  }
  tabela(cab, linhas, fracoes, { size = 8.5, cores = null } = {}) {
    const larg = fracoes.map((f) => f * this.largura);
    const desenharCab = () => {
      this.ret(this.m, this.y - 16, this.largura, 16, COR.fundo);
      let x = this.m;
      cab.forEach((c, i) => { this.escrever(c, x + 4, this.y - 11, 7.5, { bold: true, cor: COR.tinta2 }); x += larg[i]; });
      this.y -= 16;
    };
    this.garantir(34); desenharCab();
    linhas.forEach((ln, idx) => {
      const quebradas = ln.map((c, i) => this.quebrar(c == null || c === "" ? "—" : String(c), size, larg[i] - 8));
      const h = Math.max(...quebradas.map((q) => q.length)) * (size + 3) + 7;
      if (this.y - h < this.m + 24) { this.novaPagina(); desenharCab(); }
      if (idx % 2) this.ret(this.m, this.y - h, this.largura, h, "#FAFBFC");
      let x = this.m;
      quebradas.forEach((q, i) => {
        const cor = cores ? cores(idx, i) : null;
        q.forEach((l, n) => this.escrever(l, x + 4, this.y - 4 - size - n * (size + 3), size, { cor: cor || COR.tinta, bold: !!(cor && cor !== COR.tinta) }));
        x += larg[i];
      });
      this.linha(this.m, this.y - h, this.m + this.largura, this.y - h);
      this.y -= h;
    });
    this.y -= 8;
  }
  faixa(x, y, w, h, cor, ponta) {
    this.ret(x, y, w, h, cor || "#FFFFFF", "#888888", 0.6);
    if (ponta) this.ret(x + w * 0.7, y, w * 0.3, h, ponta, "#888888", 0.6);
  }
  barra(x, y, w, h, pct, cor = COR.ouro) {
    this.ret(x, y, w, h, COR.fundo, COR.linha, 0.5);
    if (pct > 0) this.ret(x, y, (w * Math.min(100, pct)) / 100, h, cor);
  }
  grafico(pontos, { altura = 120, cor = COR.verm, unidade = "" } = {}) {
    if (pontos.length < 2) return;
    this.garantir(altura + 20);
    const x0 = this.m + 34, w = this.largura - 44, yb = this.y - altura + 14, h = altura - 28;
    const vs = pontos.map((p) => p.v), min = Math.min(...vs), max = Math.max(...vs), mg = (max - min) * 0.2 || 1;
    const y0 = min - mg, y1 = max + mg;
    const X = (i) => x0 + (i * w) / (pontos.length - 1), Y = (v) => yb + ((v - y0) / (y1 - y0)) * h;
    [y0, (y0 + y1) / 2, y1].forEach((v) => { this.linha(x0, Y(v), x0 + w, Y(v), COR.linha, 0.5); this.escrever(numBr(v, 1), this.m, Y(v) - 3, 7, { cor: COR.tinta3 }); });
    for (let i = 1; i < pontos.length; i++) this.linha(X(i - 1), Y(pontos[i - 1].v), X(i), Y(pontos[i].v), cor, 2);
    const passo = Math.max(1, Math.ceil(pontos.length / 8));
    pontos.forEach((p, i) => {
      this.pg.drawCircle({ x: X(i), y: Y(p.v), size: 3, color: hexRgb("#FFFFFF"), borderColor: hexRgb(cor), borderWidth: 1.5 });
      this.escrever(numBr(p.v, 1), X(i) - 8, Y(p.v) + 6, 7, { bold: true });
      if (i % passo === 0 || i === pontos.length - 1) this.escrever(fmtData(p.d).slice(0, 5), X(i) - 10, yb - 12, 7, { cor: COR.tinta3 });
    });
    this.escrever(unidade, x0 + w - this.medir(unidade, 7), this.y - 8, 7, { cor: COR.tinta3 });
    this.y -= altura + 6;
  }
  async imagem(dataUrl, x, y, w, h) {
    try {
      const bytes = Uint8Array.from(atob(dataUrl.split(",")[1]), (c) => c.charCodeAt(0));
      const img = dataUrl.startsWith("data:image/png") ? await this.doc.embedPng(bytes) : await this.doc.embedJpg(bytes);
      this.pg.drawImage(img, { x, y, width: w, height: h });
      return true;
    } catch (e) { return false; }
  }
  assinaturas(a, b) {
    this.garantir(70);
    this.y -= 46;
    const w = this.largura / 2 - 30;
    this.linha(this.m, this.y, this.m + w, this.y, COR.tinta, 0.8);
    this.linha(this.m + this.largura - w, this.y, this.m + this.largura, this.y, COR.tinta, 0.8);
    this.escrever(a, this.m + w / 2 - this.medir(a, 8.5) / 2, this.y - 12, 8.5, { cor: COR.tinta2 });
    this.escrever(b, this.m + this.largura - w / 2 - this.medir(b, 8.5) / 2, this.y - 12, 8.5, { cor: COR.tinta2 });
    this.y -= 30;
  }
  async finalizar() {
    const paginas = this.doc.getPages(), c = estado.config || {};
    paginas.forEach((pg, i) => {
      this.pg = pg;
      if (!this.usaCabecalho) return;
      this.linha(this.m, 30, this.W - this.m, 30, COR.linha, 0.6);
      this.escrever(`${c.nomeCt || NOME_SISTEMA}  ·  Muay Thai • Disciplina • Técnica • Evolução`, this.m, 18, 7.5, { cor: COR.tinta3 });
      const t = `Página ${i + 1} de ${paginas.length}  ·  ${NOME_SISTEMA}`;
      this.escrever(t, this.W - this.m - this.medir(t, 7.5), 18, 7.5, { cor: COR.tinta3 });
    });
    return this.doc.save();
  }
}

function entregarPdf(bytes, nome) {
  const url = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
  const a = document.createElement("a");
  a.href = url; a.download = nome; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
  toast(`PDF gerado: ${nome}`);
}
async function gerarPdf(fn, nome) {
  try { entregarPdf(await fn(), nome); }
  catch (e) { console.error(e); toast(`Não foi possível gerar o PDF: ${e.message}`, true); }
}

/* ================================================================== TREINO */
async function pdfTreino(t) {
  const p = await Pdf.criar("Ficha de treino");
  p.tituloDoc(t.titulo, `${t.alunoNome || "Turma"}  ·  ${fmtData(t.criadoEm)}`);
  const cor = ["#F2B705", "#C8102E", "#1F4E9C", "#131A2A"][t.nivel - 1];
  p.faixa(p.m, p.y - 12, 34, 10, cor); p.escrever(`Nível ${nivelNome(t.nivel)}`, p.m + 40, p.y - 11, 9.5, { bold: true });
  p.escrever(`Duração: ${minutosTexto(t.duracao)}    Objetivo: ${t.objetivo}    Foco: ${t.modalidade === "funcional" ? "Funcional / livre" : (FOCOS[t.foco] || FOCOS.misto).nome}${t.alunos ? `    Alunos: ${t.alunos}` : ""}`, p.m + 140, p.y - 11, 9.5, { cor: COR.tinta2 });
  p.y -= 24;
  (t.observacoes || []).forEach((o) => p.caixa(o, { cor: COR.azul, fundo: "#EEF3FB" }));
  // linha do tempo
  const total = t.blocos.reduce((s, b) => s + b.min, 0);
  let x = p.m;
  p.garantir(40);
  t.blocos.forEach((b) => {
    const w = (b.min / total) * p.largura - 2;
    p.ret(x, p.y - 18, w, 18, COR_BLOCO[b.tipo]);
    if (w > 26) p.escrever(`${b.min}'`, x + 4, p.y - 13, 9, { bold: true, cor: b.tipo === "aquecimento" ? COR.tinta : "#FFFFFF" });
    if (w > 60) p.escrever(b.nome, x + 4, p.y - 30, 7.5, { cor: COR.tinta2 });
    x += w + 2;
  });
  p.y -= 42;
  for (const b of t.blocos) {
    p.secao(`${b.nome} · ${b.min} min`, COR_BLOCO[b.tipo]);
    if (b.tipo === "tecnica") {
      b.destaques.forEach((d) => p.paragrafo(`• ${d.nome}${d.thai ? ` (${d.thai})` : ""}${d.dicas && d.dicas.length ? ` — ${d.dicas.slice(0, 2).join("; ")}` : ""}`, { size: 9.5 }));
      p.espaco(4);
      p.paragrafo(`Combinações — ${b.reps} repetições por lado:`, { size: 9, cor: COR.tinta2 });
      b.combos.forEach((c, i) => p.paragrafo(`${i + 1})  ${c}`, { size: 11, bold: true }));
      if (b.defesa) { p.espaco(3); p.paragrafo(`Defesa e contra-ataque: ${b.defesa}`, { size: 9.5 }); }
      for (const d of b.drills || []) {
        p.garantir(14 + d.passos.length * 13); p.espaco(5);
        p.paragrafo(`${d.titulo}  (${d.dose})`, { size: 10, bold: true, cor: COR.azul });
        d.passos.forEach((x) => p.paragrafo(`   • ${x}`, { size: 9.5 }));
      }
    } else if (b.tipo === "rounds") {
      p.paragrafo(`${b.rounds.length} rounds de ${b.roundMin} min · descanso de ${b.descanso} min`, { size: 9, cor: COR.tinta2 });
      p.tabela(["Round", "Estação", "Tarefa"], b.rounds.map((r) => [`R${r.numero}`, r.estacao, r.tarefa]), [0.1, 0.2, 0.7], { size: 9 });
    } else if (b.tipo === "condicionamento") {
      p.paragrafo(`Circuito: ${b.voltas} volta(s) · ${b.trab} s de trabalho / ${b.desc} s de descanso por exercício`, { size: 9, cor: COR.tinta2 });
      b.itens.forEach((i) => p.paragrafo(`• ${i.nome}`, { size: 9.5 }));
    } else {
      if (b.formato) p.paragrafo(b.formato, { size: 9.5, bold: true, cor: COR.tinta2 });
      if (b.itens.length) p.tabela(["Exercício", "Dose", "Como fazer"], b.itens.map((i) => [i.nome, i.dose || "", i.desc || ""]), [0.28, 0.17, 0.55], { size: 8.5 });
      for (const d of b.drills || []) {
        p.garantir(14 + d.passos.length * 13); p.espaco(4);
        p.paragrafo(`${d.titulo}  (${d.dose})`, { size: 10, bold: true, cor: COR.azul });
        d.passos.forEach((x) => p.paragrafo(`   • ${x}`, { size: 9.5 }));
      }
    }
  }
  return p.finalizar();
}

/* ================================================================== FICHA DO ALUNO */
async function pdfFichaAluno(a) {
  const p = await Pdf.criar("Ficha do aluno");
  const g = progressoDe(a), ev = analisarEvolucao(a, estado.aulas), av = ultimaAvaliacao(a), c = analiseCorporal(a, av);
  const hab = resumoHabilidades(a), sp = situacaoSparring(a, estado.aulas), s = a.saude || {}, e = a.emergencia || {};
  // identificação com foto
  const topo = p.y;
  const temFoto = a.foto ? await p.imagem(a.foto, p.W - p.m - 84, topo - 112, 84, 112) : false;
  if (!temFoto) { p.ret(p.W - p.m - 84, topo - 112, 84, 112, COR.fundo, COR.linha); p.escrever(iniciais(a.nome), p.W - p.m - 58, topo - 64, 24, { bold: true, cor: COR.tinta3 }); }
  p.recuoDir = 100;   // reserva espaço para a foto à direita
  p.escrever(a.nome.toUpperCase(), p.m, p.y - 18, 18, { bold: true }); p.y -= 26;
  p.escrever(`Matrícula nº ${String(a.numero || "—").padStart(4, "0")}${a.apelido ? `   ·   "${a.apelido}"` : ""}`, p.m, p.y - 9, 9.5, { cor: COR.tinta2 }); p.y -= 18;
  if (g.atual) { p.faixa(p.m, p.y - 12, 40, 11, g.atual.cor, g.atual.ponta); p.escrever(g.atual.nome, p.m + 46, p.y - 11, 10.5, { bold: true }); }
  p.escrever(`Nível ${nivelNome(a.nivel)}`, p.m + 260, p.y - 11, 10, { cor: COR.tinta2 }); p.y -= 22;
  p.kv([["Nascimento", a.nascimento ? `${fmtData(a.nascimento)} (${idadeDe(a.nascimento)} anos)` : ""], ["Sexo", a.sexo], ["Tipo sanguíneo", a.tipoSanguineo],
    ["Telefone", a.telefone], ["Matrícula em", a.matricula ? fmtData(a.matricula) : ""], ["Objetivo", a.objetivo]], 3);
  p.recuoDir = 0;
  if (p.y > topo - 120) p.y = topo - 120;
  p.kv([["Contato de emergência", [e.nome, e.parentesco, e.telefone].filter(Boolean).join(" · ")], ["Treinos por semana", a.treinosSemana],
    ["Sparring", sp.texto]], 3);

  // saúde
  const alertas = alertasSaude(a);
  p.secao("Saúde (informações declaradas)", COR.verm);
  if (alertas.length) p.caixa(`ATENÇÃO: avaliar com profissional habilitado — o sistema não faz diagnóstico. ${alertas.join(". ")}.`);
  else p.paragrafo("Nenhuma condição, lesão ou resposta positiva no PAR-Q declarada.", { cor: COR.tinta2 });
  p.kv([["Liberação médica", s.liberacao || "Não informado"], ["Restrições alimentares", (a.restricoes || []).map((x) => (RESTRICOES.find((y) => y.id === x) || {}).nome).filter(Boolean).join(", ")], ["Alergias", a.alergias]]);

  // medidas
  p.secao("Medidas corporais e cálculos");
  if (av) {
    p.paragrafo(`Avaliação de ${fmtData(av.data)}`, { size: 9, cor: COR.tinta2 });
    p.kv([["Peso", c.peso ? `${numBr(c.peso, 1)} kg` : ""], ["Altura", c.altura ? `${numBr(c.altura, 2)} m` : ""], ["IMC", c.imc ? `${numBr(c.imc, 1)} — ${c.classeImc}` : ""],
      ["Peso adequado (IMC 18,5–24,9)", c.pesoMin ? `${numBr(c.pesoMin, 1)} a ${numBr(c.pesoMax, 1)} kg` : ""],
      ["Relação cintura/quadril", c.rcq ? numBr(c.rcq, 2) : ""], ["Relação cintura/altura", c.rce ? numBr(c.rce, 2) : ""]]);
    const simples = MEDIDAS_SIMPLES.map(([k, n]) => [n, valorMedida(av, k)]).filter(([, v]) => v);
    if (simples.length) p.tabela(simples.map(([n]) => n), [simples.map(([, v]) => `${numBr(v, 1)} cm`)], simples.map(() => 1 / simples.length));
    if (c.assimetrias.length) p.tabela(["Medida", "Direito", "Esquerdo", "Diferença"], c.assimetrias.map((x) => [x.nome, `${numBr(x.d, 1)} cm`, `${numBr(x.e, 1)} cm`,
      x.pct ? `${numBr(x.pct, 1)}% (${x.maior} maior)` : "Iguais"]), [0.3, 0.2, 0.2, 0.3], { cores: (i, j) => (j === 3 && c.assimetrias[i].pct >= 5 ? COR.laranja : null) });
    c.alertas.forEach((x) => p.paragrafo(`• ${x.texto}`, { size: 9, cor: x.tipo === "atencao" ? COR.verm : COR.tinta }));
  } else p.paragrafo("Nenhuma avaliação física registrada.", { cor: COR.tinta2 });

  // evolução
  p.secao(`Evolução — ${ev.titulo}`);
  ev.mensagens.forEach((m) => p.paragrafo(`• ${m.texto}`, { size: 9.5, cor: m.tipo === "bom" ? COR.verde : m.tipo === "atencao" ? COR.verm : COR.tinta }));
  const pesos = ev.avaliacoes.filter((v) => v.peso).map((v) => ({ d: v.data, v: Number(v.peso) }));
  if (pesos.length >= 2) { p.espaco(4); p.grafico(pesos, { unidade: "peso (kg)" }); }
  if (ev.avaliacoes.length) p.tabela(["Data", "Peso", "IMC", "Cintura", "Quadril", "% gordura"], ev.avaliacoes.map((v) => [fmtData(v.data),
    v.peso ? `${numBr(v.peso, 1)} kg` : "", v.peso ? numBr(calcularImc(v.peso, v.altura || a.altura), 1) : "", v.cintura ? `${numBr(v.cintura, 1)}` : "",
    valorMedida(v, "quadril") ? numBr(valorMedida(v, "quadril"), 1) : "", v.gordura ? `${numBr(v.gordura, 1)}%` : ""]), [0.18, 0.16, 0.12, 0.18, 0.18, 0.18]);
  p.kv([["Presença (30 dias)", ev.freq30.pct != null ? `${ev.freq30.pct}% (${ev.freq30.presencas} aulas)` : "Sem registros"], ["Aulas no total", ev.freqTotal.presencas],
    ["Faltas", `${ev.freqTotal.faltas} (+${ev.freqTotal.justificadas} justificadas)`]]);

  // graduação e habilidades
  p.secao("Graduação");
  if (g.proxima) {
    p.paragrafo(`Próxima: ${g.proxima.nome} — progresso ${g.progresso}% (aulas ${g.aulasFeitas}/${g.proxima.aulasMin}, habilidades ${g.aprovadas}/${g.tecnicas.length}). ${g.mensagem}`, { size: 9.5 });
    p.garantir(16); p.barra(p.m, p.y - 10, p.largura, 8, g.progresso, g.requisitosOk ? COR.verde : COR.ouro); p.y -= 18;
  } else p.paragrafo(g.mensagem);
  p.secao(`Habilidades — domínio geral ${hab.geral}%`);
  for (const cat of hab.porCat) {
    p.garantir(16);
    p.escrever(cat.nome, p.m, p.y - 9, 9);
    p.barra(p.m + 170, p.y - 9, p.largura - 230, 8, cat.pct, cat.pct >= 70 ? COR.verde : cat.pct >= 40 ? COR.ouro : COR.verm);
    p.escrever(`${cat.pct}%`, p.W - p.m - 40, p.y - 9, 9, { bold: true });
    p.y -= 15;
  }
  p.espaco(4);
  if (hab.domina.length) p.paragrafo(`Domina: ${hab.domina.map((h) => h.nome).join(", ")}.`, { size: 9, cor: COR.verde });
  if (hab.trabalhar.length) p.paragrafo(`Precisa trabalhar: ${hab.trabalhar.map((h) => h.nome).join(", ")}.`, { size: 9, cor: COR.verm });
  if (hab.desenvolvendo.length) p.paragrafo(`Em desenvolvimento: ${hab.desenvolvendo.map((h) => h.nome).join(", ")}.`, { size: 9 });

  p.garantir(a.obs ? 230 : 200);
  p.secao("Observações do professor");
  if (a.obs) p.paragrafo(a.obs, { size: 9.5 });
  for (let i = 0; i < 4; i++) { p.garantir(22); p.y -= 20; p.linha(p.m, p.y, p.m + p.largura, p.y, "#999999", 0.6); }
  p.assinaturas("Professor / Instrutor", "Aluno ou responsável");
  return p.finalizar();
}

/* ================================================================== CARTEIRINHA (frente e verso JUNTOS, para dobrar e plastificar)
   Peça única de 171,2 × 54 mm: frente à esquerda, verso à direita, unidos por uma linha de dobra.
   Dobra-se com a frente e o verso para fora; cada metade tem o tamanho de cartão (85,6 × 54 mm). */
async function pdfCarteirinha(a) {
  const p = await Pdf.criar("Carteirinha", { cabecalho: false });
  const c = estado.config || {}, g = progressoDe(a).atual, e = a.emergencia || {};
  const W = 242.65, H = 153.07, x1 = (p.W - 2 * W) / 2, x2 = x1 + W, y = p.H - 150 - H;   // x2 = linha de dobra
  const marca = (cx, cy, dx, dy) => p.linha(cx, cy, cx + dx, cy + dy, "#777777", 0.5);
  // marcas de corte nos 4 cantos da peça inteira e marcas da dobra (fora do cartão)
  [[x1, y], [x2 + W, y], [x1, y + H], [x2 + W, y + H]].forEach(([cx, cy], i) => {
    const sx = i % 2 ? 1 : -1, sy = i < 2 ? -1 : 1;
    marca(cx, cy, sx * 12, 0); marca(cx, cy, 0, sy * 12);
  });
  marca(x2, y + H + 3, 0, 12); marca(x2, y - 3, 0, -12);
  p.escrever("CARTEIRINHA DO ALUNO · frente e verso juntos", x1, p.H - 52, 11, { bold: true });
  ["1. Imprima em tamanho real (100%, sem ajustar à página).",
   "2. Dobre na linha tracejada, com a FRENTE e o VERSO para fora (as duas partes ficam costas com costas).",
   "3. Coloque na plastificadora e recorte nas marcas, deixando cerca de 2 mm de borda plástica."]
    .forEach((t, i) => p.escrever(t, x1, p.H - 70 - i * 13, 9, { cor: COR.tinta2 }));
  // fundo e contorno da peça inteira
  p.ret(x1, y, 2 * W, H, "#FFFFFF", COR.linha, 0.6);
  // ---------- frente
  p.ret(x1, y + H - 30, W, 30, COR.tinta);
  p.ret(x1, y + H - 32, W, 2, COR.ouro);
  p.escrever((c.nomeCt || NOME_SISTEMA).toUpperCase().slice(0, 34), x1 + 10, y + H - 18, 10, { bold: true, cor: COR.ouro });
  p.escrever("CARTEIRA DE ALUNO · MUAY THAI", x1 + 10, y + H - 27, 6, { cor: "#C9D1DD" });
  const fx = x1 + 10, fy = y + 14, fw = 64, fh = 86;
  const temFoto = a.foto ? await p.imagem(a.foto, fx, fy, fw, fh) : false;
  if (!temFoto) { p.ret(fx, fy, fw, fh, COR.fundo, COR.linha); p.escrever("FOTO", fx + 19, fy + 40, 9, { bold: true, cor: COR.tinta3 }); }
  else p.ret(fx, fy, fw, fh, null, COR.linha);
  const tx = x1 + 84;
  const campo = (rot, val, yy, size = 8.5) => { p.escrever(rot, tx, yy, 5.5, { cor: COR.tinta2 }); p.escrever(val, tx, yy - 9.5, size, { bold: true }); };
  const nome = a.nome.length > 30 ? a.nome.split(" ").filter((x, i, arr) => i === 0 || i === arr.length - 1).join(" ") : a.nome;
  campo("NOME", nome.toUpperCase(), y + H - 46, 8.5);
  campo("MATRÍCULA Nº", a.numero ? String(a.numero).padStart(4, "0") : "—", y + H - 70);
  p.escrever("ALUNO DESDE", tx + 80, y + H - 70, 5.5, { cor: COR.tinta2 });
  p.escrever(a.matricula ? fmtData(a.matricula) : "—", tx + 80, y + H - 79.5, 8.5, { bold: true });
  campo("NÍVEL", nivelNome(a.nivel), y + H - 94);
  p.escrever("GRADUAÇÃO", tx, y + 34, 5.5, { cor: COR.tinta2 });
  if (g) { p.faixa(tx, y + 18, 26, 8, g.cor, g.ponta); p.escrever(g.nome.replace("Prajied ", ""), tx + 31, y + 19.5, 7, { bold: true }); }
  else p.escrever("—", tx, y + 20, 8);
  // ---------- verso
  p.ret(x2, y, W, 6, COR.ouro);
  const lin = (rot, val, yy) => { p.escrever(rot, x2 + 12, yy, 5.5, { cor: COR.tinta2 }); p.escrever(val || "—", x2 + 12, yy - 9, 8, { bold: true }); };
  lin("DATA DE NASCIMENTO", a.nascimento ? fmtData(a.nascimento) : "", y + H - 16);
  p.escrever("TIPO SANGUÍNEO", x2 + 140, y + H - 16, 5.5, { cor: COR.tinta2 }); p.escrever(a.tipoSanguineo || "—", x2 + 140, y + H - 25, 8, { bold: true });
  lin("DOCUMENTO", a.documento, y + H - 40);
  lin("EM CASO DE EMERGÊNCIA", [e.nome, e.parentesco].filter(Boolean).join(" · "), y + H - 64);
  p.escrever(e.telefone || "", x2 + 12, y + H - 82, 8, { bold: true });
  p.linha(x2 + 12, y + 36, x2 + W - 12, y + 36, COR.tinta, 0.5);
  p.escrever("Assinatura do responsável pelo CT", x2 + 12, y + 28, 5.5, { cor: COR.tinta2 });
  p.escrever(txt([c.nomeCt, c.telefone].filter(Boolean).join(" · ")).slice(0, 60), x2 + 12, y + 14, 6, { cor: COR.tinta2 });
  p.escrever(`Emitida em ${fmtData(hojeISO())}`, x2 + W - 80, y + 14, 6, { cor: COR.tinta2 });
  // linha de dobra tracejada (por cima do desenho) e rótulos
  p.pg.drawLine({ start: { x: x2, y }, end: { x: x2, y: y + H }, thickness: 0.7, color: hexRgb("#777777"), dashArray: [3, 3] });
  p.escrever("DOBRAR", x2 - 17, y + H + 18, 7, { bold: true, cor: COR.tinta2 });
  p.escrever("FRENTE", x1 + 16, y - 16, 8, { bold: true, cor: COR.tinta3 });
  p.escrever("VERSO", x2 + 8, y - 16, 8, { bold: true, cor: COR.tinta3 });
  return p.finalizar();
}

/* ================================================================== RECIBO */
const MESES_LONGOS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const competenciaTexto = (c) => { const [ano, m] = String(c).split("-"); return `${MESES_LONGOS[Number(m) - 1]}/${ano}`; };
const reais = (v) => Number(v || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

async function pdfRecibo(m, a) {
  const p = await Pdf.criar("Recibo", { tamanho: [595.28, 420.94] });
  const c = estado.config || {};
  p.tituloDoc("Recibo de pagamento", `Nº ${m.id.slice(-8).toUpperCase()}`);
  p.ret(p.W - p.m - 170, p.H - 120, 170, 42, COR.fundo, COR.ouro, 1.5);
  p.escrever("VALOR", p.W - p.m - 160, p.H - 92, 8, { cor: COR.tinta2 });
  p.escrever(reais(m.valorPago ?? m.valor - m.desconto), p.W - p.m - 160, p.H - 110, 17, { bold: true });
  p.y -= 10;
  p.paragrafo(`Recebemos de ${a.nome} a importância de ${reais(m.valorPago ?? m.valor - m.desconto)}, referente à mensalidade de ${competenciaTexto(m.competencia)} das aulas de Muay Thai.`, { size: 11.5, entre: 6 });
  p.espaco(10);
  p.kv([["Competência", competenciaTexto(m.competencia)], ["Vencimento", fmtData(m.vencimento)], ["Pago em", fmtData(m.pagoEm)],
    ["Valor da mensalidade", reais(m.valor)], ["Desconto", reais(m.desconto)], ["Forma de pagamento", m.forma || "—"]]);
  p.y -= 6;
  p.paragrafo(`${c.cidade ? c.cidade + ", " : ""}${fmtData(m.pagoEm)}.`, { size: 10 });
  p.assinaturas(c.nomeCt || NOME_SISTEMA, "Responsável pelo recebimento");
  return p.finalizar();
}
