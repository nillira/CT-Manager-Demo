"use strict";
/* =========================================================================
   AÇÕES: habilidades, sparring, medidas, financeiro, foto e PDFs
   ========================================================================= */
const proximoNumeroMatricula = () => estado.alunos.reduce((m, a) => Math.max(m, Number(a.numero) || 0), 0) + 1;

function infoAdaptacaoHtml(a) {
  const c = analiseCorporal(a, ultimaAvaliacao(a)), sp = situacaoSparring(a, estado.aulas);
  const linhas = [];
  if (c.adaptacao === "baixo-impacto") linhas.push(`IMC ${numBr(c.imc, 1)} (${c.classeImc}): o treino será de baixo impacto, sem saltos.`);
  else if (c.adaptacao === "impacto-moderado") linhas.push(`IMC ${numBr(c.imc, 1)} (sobrepeso): exercícios com salto serão evitados.`);
  linhas.push(sp.liberado ? "Liberado para sparring." : `Sem sparring: ${sp.texto.replace("Não liberado — ", "")}.`);
  return `<div class="aviso info">${ic("info")}<div>${linhas.map(esc).join("<br>")}</div></div>`;
}

async function gerarMensalidadesSilencioso(avisar = false) {
  if (!pode("financeiro")) return;
  try {
    const r = await Api.req("POST", "/api/financeiro/gerar");
    if (r.criadas) { await Store.carregar(); agendarRender(); }
    if (avisar) toast(r.criadas ? `${r.criadas} mensalidade(s) gerada(s).` : "Cobranças já estão atualizadas.");
  } catch (e) { if (avisar) Store.tratarErro(e); }
}

/* foto: reduz para 300 × 400 (JPEG) antes de salvar */
function processarFoto(arquivo) {
  return new Promise((resolve, reject) => {
    if (!/^image\//.test(arquivo.type)) return reject(new Error("Escolha uma imagem (JPG ou PNG)."));
    if (arquivo.size > 15 * 1024 * 1024) return reject(new Error("Imagem muito grande (máximo 15 MB)."));
    const leitor = new FileReader();   // data: (permitido pela política de segurança do site)
    leitor.onerror = () => reject(new Error("Não foi possível ler a imagem."));
    leitor.onload = () => {
      const img = new Image();
      img.onload = () => {
        const W = 300, H = 400, c = document.createElement("canvas");
        c.width = W; c.height = H;
        const ctx = c.getContext("2d");
        const esc = Math.max(W / img.width, H / img.height), w = img.width * esc, h = img.height * esc;
        ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, W, H);
        ctx.drawImage(img, (W - w) / 2, (H - h) / 2, w, h);
        resolve(c.toDataURL("image/jpeg", 0.82));
      };
      img.onerror = () => reject(new Error("Formato de imagem não suportado."));
      img.src = leitor.result;
    };
    leitor.readAsDataURL(arquivo);
  });
}

Object.assign(ACOES, {
  /* ---------------- habilidades e sparring */
  notaHab: (el) => {
    const ed = estado.habEdicao, h = el.dataset.h, n = Number(el.dataset.n);
    if (ed.notas[h] === n) delete ed.notas[h]; else ed.notas[h] = n;
    ed.alterado = true;
    const y = window.scrollY; render(); window.scrollTo(0, y);
  },
  salvarHabilidades: async (el) => {
    const a = alunoPorId(el.dataset.id), ed = estado.habEdicao;
    if (!a || !ed) return;
    const r = resumoHabilidades(Object.assign({}, a, { habilidades: ed.notas, tecnicas: {} }));
    const snap = { id: uid("t"), data: hojeISO(), avaliador: (estado.usuario || {}).nome || "", geral: r.geral,
      resumo: Object.fromEntries(r.porCat.map((c) => [c.id, c.pct])), obs: ed.obs || "" };
    const ok = await salvarAlunoParcial(a.id, { habilidades: Object.assign({}, ed.notas), tecnicas: {}, avaliacoesTecnicas: (a.avaliacoesTecnicas || []).concat([snap]).slice(-300) },
      `Avaliação técnica salva — domínio geral ${r.geral}%.`);
    if (ok) estado.habEdicao = null;
    render();
  },
  liberarSparring: async (el) => {
    const a = alunoPorId(el.dataset.id), sp = a && situacaoSparring(a, estado.aulas);
    if (!a || !sp.podeLiberar) return;
    if (!(await confirmar(`Liberar ${a.nome} para o sparring? Ele tem ${sp.aulas} aulas. Confirme que avaliou controle, defesa e respeito ao parceiro.`, { textoOk: "Liberar" }))) return;
    salvarAlunoParcial(a.id, { sparring: { liberado: true, data: hojeISO(), por: (estado.usuario || {}).nome || "" } }, "Aluno liberado para sparring.");
  },
  revogarSparring: async (el) => {
    const a = alunoPorId(el.dataset.id);
    if (a && (await confirmar(`Revogar a liberação de sparring de ${a.nome}?`, { textoOk: "Revogar", perigo: true })))
      salvarAlunoParcial(a.id, { sparring: { liberado: false } }, "Liberação revogada.");
  },
  grafEvol: (el) => { estado.grafEvol = el.dataset.g; const y = window.scrollY; render(); window.scrollTo(0, y); },

  /* ---------------- PDFs */
  pdfFicha: (el) => { const a = alunoPorId(el.dataset.id); if (a) gerarPdf(() => pdfFichaAluno(a), `ficha-${slug(a.nome)}.pdf`); },
  pdfCarteirinha: (el) => { const a = alunoPorId(el.dataset.id); if (a) gerarPdf(() => pdfCarteirinha(a), `carteirinha-${slug(a.nome)}.pdf`); },
  baixarTreino: () => { const t = estado.treinoAtual; if (t) gerarPdf(() => pdfTreino(t), `treino-${slug(t.alunoNome || "turma")}-${hojeISO()}.pdf`); },
  removerFoto: () => { const h = $("#modal [name=foto]"); if (h) { h.value = ""; $("#foto-preview").innerHTML = `<span>Sem foto</span>`; } },

  /* ---------------- financeiro */
  abaFin: (el) => { estado.abaFin = el.dataset.aba; render(); },
  filtroFinStatus: (el) => { estado.filtroFin.status = el.dataset.s; render(); },
  abrirFinanceiroAluno: (el) => ir("aluno", { alunoId: el.dataset.id, abaAluno: "financeiro" }),
  gerarMensalidades: () => gerarMensalidadesSilencioso(true),
  pagarMensalidade: (el) => {
    const m = estado.mensalidades.find((x) => x.id === el.dataset.id);
    if (m) abrirModalForm("Receber mensalidade", "pagamento", formPagamentoHtml(m), "Confirmar recebimento", 620);
  },
  isentarMensalidade: async (el) => {
    const m = estado.mensalidades.find((x) => x.id === el.dataset.id);
    if (!m || !(await confirmar(`Isentar a mensalidade de ${competenciaTexto(m.competencia)}? Ela deixa de contar como débito.`, { textoOk: "Isentar" }))) return;
    try { await Store.salvar("mensalidades", Object.assign({}, m, { status: "isenta" })); toast("Mensalidade isenta."); render(); } catch (e) { /* tratado */ }
  },
  reabrirMensalidade: async (el) => {
    const m = estado.mensalidades.find((x) => x.id === el.dataset.id);
    if (!m || !(await confirmar("Voltar esta mensalidade para “em aberto”? O pagamento registrado será desfeito.", { textoOk: "Reabrir", perigo: true }))) return;
    try { await Store.salvar("mensalidades", Object.assign({}, m, { status: "aberta", pagoEm: "", valorPago: null, forma: "" })); render(); } catch (e) { /* tratado */ }
  },
  excluirMensalidade: async (el) => {
    if (!(await confirmar("Excluir esta mensalidade? Use “Isentar” se quiser manter o registro.", { textoOk: "Excluir", perigo: true }))) return;
    try { await Store.remover("mensalidades", el.dataset.id); render(); } catch (e) { /* tratado */ }
  },
  reciboMensalidade: (el) => {
    const m = estado.mensalidades.find((x) => x.id === el.dataset.id), a = m && alunoPorId(m.alunoId);
    if (m && a) gerarPdf(() => pdfRecibo(m, a), `recibo-${slug(a.nome)}-${m.competencia}.pdf`);
  },
  excluirDespesa: async (el) => {
    if (!(await confirmar("Excluir esta despesa?", { textoOk: "Excluir", perigo: true }))) return;
    try { await Store.remover("despesas", el.dataset.id); render(); } catch (e) { /* tratado */ }
  },
});

Object.assign(FORMS, {
  avaliacao: async (f) => {
    const a = alunoPorId(f.dataset.id);
    if (!a) return;
    const fd = new FormData(f), num = (k) => numOuNull(fd.get(k));
    const data = String(fd.get("data") || "");
    const peso = num("peso"), altura = num("altura"), gordura = num("gordura"), cintura = num("cintura");
    const medidas = {};
    const chaves = MEDIDAS_SIMPLES.map(([k]) => k).filter((k) => k !== "cintura").concat(MEDIDAS_PARES.flatMap(([k]) => [k + "D", k + "E"]));
    let erro = !data ? "Informe a data." : data > hojeISO() ? "A data não pode ser no futuro." : null;
    for (const k of chaves) { const v = num(k); if (v !== null) { if (isNaN(v) || v < 10 || v > 250) erro = erro || "Medidas devem estar entre 10 e 250 cm."; else medidas[k] = v; } }
    if (!erro && [peso, altura, gordura, cintura].some((x) => x !== null && isNaN(x))) erro = "Use apenas números.";
    if (!erro && peso !== null && (peso < 20 || peso > 300)) erro = "Peso deve estar entre 20 e 300 kg.";
    if (!erro && altura !== null && (altura < 0.8 || altura > 2.5)) erro = "Altura em metros (ex.: 1,75).";
    if (!erro && cintura !== null && (cintura < 30 || cintura > 250)) erro = "Cintura entre 30 e 250 cm.";
    if (!erro && gordura !== null && (gordura < 2 || gordura > 70)) erro = "% de gordura entre 2 e 70.";
    if (!erro && peso === null && cintura === null && gordura === null && !Object.keys(medidas).length) erro = "Preencha pelo menos uma medida.";
    if (erro) { toast(erro, true); return; }
    const aval = { id: uid("v"), data, peso, altura: altura || a.altura || null, cintura, gordura, medidas, obs: String(fd.get("obs") || "").trim() };
    const mudanca = { avaliacoes: (a.avaliacoes || []).concat([aval]) };
    const recente = mudanca.avaliacoes.slice().sort((x, y) => String(x.data).localeCompare(String(y.data))).filter((x) => x.peso).pop();
    if (recente) mudanca.peso = recente.peso;
    if (altura) mudanca.altura = altura;
    const c = analiseCorporal(Object.assign({}, a, mudanca), aval);
    const msg = mensagemNovaAvaliacao(a, aval) + (c.adaptacao === "baixo-impacto" ? ` IMC ${numBr(c.imc, 1)}: os treinos serão adaptados (baixo impacto).` : "");
    if (await salvarAlunoParcial(a.id, mudanca, msg)) f.reset();
  },
  pagamento: async (f) => {
    const fd = new FormData(f), m = estado.mensalidades.find((x) => x.id === fd.get("id"));
    if (!m) return;
    const pagoEm = String(fd.get("pagoEm") || ""), desconto = Number(fd.get("desconto") || 0), valorPago = Number(fd.get("valorPago"));
    if (!pagoEm || pagoEm > hojeISO()) return erroForm(f, "Informe a data do pagamento (não pode ser no futuro).");
    if (!(desconto >= 0 && desconto <= m.valor)) return erroForm(f, "Desconto inválido.");
    if (!(valorPago >= 0)) return erroForm(f, "Informe o valor recebido.");
    try {
      await Store.salvar("mensalidades", Object.assign({}, m, { status: "paga", pagoEm, desconto, valorPago, forma: fd.get("forma"), obs: String(fd.get("obs") || "").trim() }));
    } catch (e) { return; }
    fecharModal(); toast(`Pagamento de ${reais(valorPago)} registrado.`); render();
  },
  despesa: async (f) => {
    const fd = new FormData(f), valor = Number(fd.get("valor")), data = String(fd.get("data") || ""), descricao = String(fd.get("descricao") || "").trim();
    if (!data || !descricao || !(valor > 0)) { toast("Preencha data, descrição e um valor maior que zero.", true); return; }
    try { await Store.salvar("despesas", { id: uid("d"), data, descricao, categoria: fd.get("categoria"), valor, obs: "" }); } catch (e) { return; }
    toast("Despesa lançada."); render();
  },
  config: async (f) => {
    const fd = new FormData(f), v = (k) => String(fd.get(k) || "").trim();
    if (v("nomeCt").length < 2) { toast("Informe o nome do CT.", true); return; }
    const cfg = { nomeCt: v("nomeCt"), cidade: v("cidade"), telefone: v("telefone"), endereco: v("endereco"), chavePix: v("chavePix"),
      valorPadrao: v("valorPadrao") ? Number(v("valorPadrao")) : null, diaPadrao: v("diaPadrao") ? Number(v("diaPadrao")) : null };
    try { await Store.salvarConfig(cfg); } catch (e) { return; }
    toast("Dados do CT salvos."); render();
  },
});

/* foto no cadastro, filtros do financeiro e observação do checklist */
document.addEventListener("change", async (e) => {
  const el = e.target;
  if (el.matches("[data-foto]") && el.files && el.files[0]) {
    try {
      const url = await processarFoto(el.files[0]);
      $("#modal [name=foto]").value = url;
      $("#foto-preview").innerHTML = `<img src="${url}" alt="Foto do aluno">`;
    } catch (err) { toast(err.message, true); }
    el.value = "";
  } else if (el.dataset.fin) {
    estado.filtroFin = estado.filtroFin || { mes: hojeISO().slice(0, 7), status: "", busca: "" };
    estado.filtroFin[el.dataset.fin] = el.value; render();
  }
});
document.addEventListener("input", (e) => {
  if (e.target.matches("[data-hab-obs]") && estado.habEdicao) { estado.habEdicao.obs = e.target.value; estado.habEdicao.alterado = true; const b = $("[data-acao=salvarHabilidades]"); if (b) b.disabled = false; }
});
