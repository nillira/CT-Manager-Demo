"use strict";
/* =========================================================================
   BASE DA APLICAÇÃO: utilidades, armazenamento, modais, cronômetro
   ========================================================================= */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const uid = (p) => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const numBr = (n, casas = 0) => (n == null || n === "" || isNaN(n)) ? "—" : Number(n).toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });

function hojeISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function fmtData(iso) {
  if (!iso) return "—";
  const [a, m, d] = String(iso).slice(0, 10).split("-");
  return d && m && a ? `${d}/${m}/${a}` : "—";
}
function diasDesde(iso) {
  if (!iso) return Infinity;
  return Math.floor((Date.now() - new Date(String(iso).slice(0, 10) + "T12:00:00").getTime()) / 86400000);
}
function iniciais(nome) {
  const p = String(nome || "?").trim().split(/\s+/);
  return ((p[0] || "?")[0] + (p.length > 1 ? p[p.length - 1][0] : "")).toUpperCase();
}

/* ------------------------------------------------------------------ ícones (traço) */
const ICONES = {
  painel: '<path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>',
  alunos: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  treinos: '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>',
  alimentacao: '<path d="M12 7c-1.5-2-5-2-6.5 0S4 13 6 17s4 4 6 3c2 1 4 1 6-3s2-8 .5-10S13.5 5 12 7z"/><path d="M12 7c0-2 1-4 3-4"/>',
  golpes: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
  alongamentos: '<polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/>',
  aquecimentos: '<path d="M12 2c1 4 5 6 5 11a5 5 0 0 1-10 0c0-2.5 1.5-4 2.5-5 .3 2 1.3 3 2.5 3 0-3-1-6 0-9z"/>',
  cronometro: '<circle cx="12" cy="13" r="8"/><polyline points="12 9 12 13 14.5 15.5"/><line x1="9" y1="2" x2="15" y2="2"/>',
  config: '<line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/>',
  busca: '<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
  mais: '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
  alerta: '<path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
  info: '<circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/>',
  seta: '<polyline points="6 9 12 15 18 9"/>',
  play: '<polygon points="5 3 19 12 5 21 5 3"/>',
  pause: '<rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/>',
  pular: '<polygon points="5 4 15 12 5 20 5 4"/><line x1="19" y1="5" x2="19" y2="19"/>',
  voltar: '<polygon points="19 20 9 12 19 4 19 20"/><line x1="5" y1="19" x2="5" y2="5"/>',
  x: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
  copiar: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  baixar: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
  imprimir: '<polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',
  editar: '<path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/>',
  lixo: '<polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
  outro: '<polyline points="16 3 21 3 21 8"/><line x1="4" y1="20" x2="21" y2="3"/><polyline points="21 16 21 21 16 21"/><line x1="15" y1="15" x2="21" y2="21"/><line x1="4" y1="4" x2="9" y2="9"/>',
  salvar: '<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/>',
  zap: '<path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/>',
  chamada: '<polyline points="9 11 12 14 22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
  acompanhamento: '<polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/>',
  graduacoes: '<circle cx="12" cy="8" r="7"/><polyline points="8.21 13.89 7 23 12 20 17 23 15.79 13.88"/>',
  relatorios: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>',
  sair: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>',
  financeiro: '<line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>',
  voz: '<path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/>',
  avaliar: '<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>',
  turmas: '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/>',
  cronograma: '<rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>',
  camera: '<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/>',
  esquerda: '<line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/>',
};
const ic = (n) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONES[n] || ""}</svg>`;

/* ------------------------------------------------------------------ estado global */
const estado = {
  view: "painel", alunoId: null, abaAluno: "resumo", carregando: false,
  alunos: [], treinos: [], banco: [], aulas: [], turmas: [], turmaId: null, mensalidades: [], despesas: [], habEdicao: null, grafEvol: "peso", abaFin: "geral", filtroFin: null, usuario: null, sistemaGrad: [], offline: false,
  abaGrad: "progressao", filtroGrad: { busca: "", prontos: false }, usuarios: null, logs: null,
  rel: { alunoId: "", mes: "", turma: "" },
  config: { nomeCt: "CT Manager", cidade: "", telefone: "" },
  modo: "servidor", somenteLeitura: false, localPendente: null,
  filtroAlunos: { busca: "", nivel: 0, status: "Ativo" },
  gerador: { alunoId: "", nivel: 1, duracao: 60, objetivo: "Condicionamento", foco: "misto",
    equip: { saco: true, aparador: true, corda: true, protecao: false } },
  treinoAtual: null, treinoSalvo: false, abaTreinos: "montar", filtroTreinos: { nivel: 0, busca: "" },
  nutri: { alunoId: "", manual: { peso: "", altura: "", nascimento: "", sexo: "", treinosSemana: 3, objetivo: "Condicionamento" },
    duracaoTreino: 60, restricoes: [], resultado: null, cardapio: null },
  filtroGolpes: { busca: "", cat: "", nivel: 0 },
  filtroAlong: { busca: "", tipo: "" },
  filtroAquec: { busca: "", tipo: "" },
  sorteio: { nivel: 2, foco: "misto", combo: null },
  chamada: { aula: null, busca: "", nivel: 0 },
  filtroAcomp: { busca: "", status: "", nivel: 0 },
  compAval: { alunoId: null, de: null, para: null },
  cron: { rounds: 5, roundMin: 3, descanso: 60 },
};

/* bancos = conteúdo padrão + itens cadastrados pelo CT */
const golpesTodos = () => GOLPES.concat(estado.banco.filter((b) => b.colecao === "golpe"));
const alongTodos = () => ALONGAMENTOS.concat(estado.banco.filter((b) => b.colecao === "alongamento"));
const aquecTodos = () => AQUECIMENTOS.concat(estado.banco.filter((b) => b.colecao === "aquecimento"));
const alunoPorId = (id) => estado.alunos.find((a) => a.id === id) || null;
const alunosOrdenados = (lista = estado.alunos) => lista.slice().sort((a, b) => String(a.nome).localeCompare(String(b.nome), "pt-BR"));

/* ------------------------------------------------------------------ comunicação com o servidor */
const COLECOES = ["alunos", "treinos", "banco", "aulas"];
const CHAVE_LOCAL = "pfc-web-v1";   // dados da versão antiga (arquivo único), para importação

function limparObjeto(o) { return JSON.parse(JSON.stringify(o)); }
/* aluno em atividade = treinando agora (pausado e inativo ficam de fora de chamada, alertas e contagens) */
const emAtividade = (a) => !a.status || a.status === "Ativo";
const pode = (permissao) => !!(estado.usuario && (estado.usuario.permissoes || []).includes(permissao));

const Api = {
  async req(metodo, url, corpo) {
    const op = { method: metodo, headers: { "X-PFC": "1" }, credentials: "same-origin" };
    if (corpo !== undefined) { op.headers["Content-Type"] = "application/json"; op.body = JSON.stringify(corpo); }
    let r;
    try { r = await fetch(url, op); }
    catch (e) { const err = new Error("Sem conexão com o servidor. Verifique a internet ou se o servidor está ligado."); err.rede = true; throw err; }
    let dados = null;
    try { dados = await r.json(); } catch (e) { dados = null; }
    if (!r.ok) {
      const err = new Error((dados && dados.erro) || `Erro ${r.status}.`);
      err.status = r.status; err.trocarSenha = !!(dados && dados.trocarSenha);
      throw err;
    }
    return dados;
  },
};

const Store = {
  versao: 0, timer: null,
  aplicar(d) {
    estado.alunos = d.alunos || []; estado.treinos = d.treinos || []; estado.aulas = d.aulas || []; estado.banco = d.banco || [];
    estado.config = Object.assign({ nomeCt: "CT Manager", cidade: "", telefone: "" }, d.config || {});
    estado.acessos = d.acessos || {};
    estado.mensalidades = d.mensalidades || []; estado.despesas = d.despesas || []; estado.turmas = d.turmas || [];
    estado.sistemaGrad = d.graduacoes && Array.isArray(d.graduacoes.lista) && d.graduacoes.lista.length ? d.graduacoes.lista : limparObjeto(SISTEMA_PADRAO);
    if (d.usuario) estado.usuario = d.usuario;
    this.versao = d.versao;
  },
  async carregar() { this.aplicar(await Api.req("GET", "/api/dados")); },
  tratarErro(e) {
    if (e.status === 401) { toast("Sua sessão terminou. Entre novamente.", true); mostrarLogin(); return; }
    if (e.trocarSenha) { mostrarTrocaSenha(); return; }
    toast(e.message, true);
  },
  async apos(r) {
    const esperado = this.versao + 1;
    this.versao = r.versao;
    if (r.versao !== esperado) { await this.carregar(); agendarRender(); } // outro usuário alterou algo nesse meio tempo
  },
  async salvar(col, obj) {
    const dado = limparObjeto(Object.assign({}, obj, { atualizadoEm: new Date().toISOString() }));
    let r;
    try { r = await Api.req("PUT", `/api/${col}/${encodeURIComponent(dado.id)}`, dado); }
    catch (e) { this.tratarErro(e); throw e; }
    if (col === "alunos" && r && r.numero) dado.numero = r.numero;   // o servidor garante o número único da matrícula
    const lista = estado[col], i = lista.findIndex((x) => x.id === dado.id);
    if (i >= 0) lista[i] = dado; else lista.push(dado);
    await this.apos(r);
    return dado;
  },
  async remover(col, id) {
    let r;
    try { r = await Api.req("DELETE", `/api/${col}/${encodeURIComponent(id)}`); }
    catch (e) { this.tratarErro(e); throw e; }
    estado[col] = estado[col].filter((x) => x.id !== id);
    if (col === "alunos") {   // o servidor remove em cascata: espelha aqui
      estado.treinos = estado.treinos.filter((t) => t.alunoId !== id);
      estado.mensalidades = estado.mensalidades.filter((m) => m.alunoId !== id);
      estado.aulas.forEach((a) => { if (a.presencas) delete a.presencas[id]; });
    }
    await this.apos(r);
  },
  async salvarConfig(cfg) {
    const novo = Object.assign({}, estado.config, cfg);
    try { await this.apos(await Api.req("PUT", "/api/config/ct", novo)); } catch (e) { this.tratarErro(e); throw e; }
    estado.config = novo;
  },
  async salvarSistema(lista) {
    const l = lista.map((g, i) => Object.assign({}, g, { ordem: i + 1 }));
    try { await this.apos(await Api.req("PUT", "/api/config/graduacoes", { lista: l })); } catch (e) { this.tratarErro(e); throw e; }
    estado.sistemaGrad = l;
  },
  /* sincronização: verifica a cada 20 s (e ao voltar para a aba) se outro aparelho alterou os dados */
  iniciarSincronizacao() {
    clearInterval(this.timer);
    this.timer = setInterval(() => this.verificar(), 20000);
  },
  async verificar() {
    if (!estado.usuario || document.hidden) return;
    try {
      const { versao } = await Api.req("GET", "/api/versao");
      if (versao !== this.versao) { await this.carregar(); if (!$("#modal").innerHTML) agendarRender(); }
      estado.offline = false;
    } catch (e) {
      if (e.status === 401) mostrarLogin();
      else if (e.rede && !estado.offline) { estado.offline = true; toast(e.message, true); }
    }
  },
  lerLocal() {
    try { const raw = localStorage.getItem(CHAVE_LOCAL); return raw ? JSON.parse(raw) : null; } catch (e) { return null; }
  },
};
document.addEventListener("visibilitychange", () => { if (!document.hidden) Store.verificar(); });

/* ------------------------------------------------------------------ renderização agendada */
let renderAgendado = false, renderPendente = false;
function campoFocadoNoConteudo() {
  const a = document.activeElement;
  return a && $("#conteudo") && $("#conteudo").contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName);
}
function agendarRender() {
  if (renderAgendado) return;
  renderAgendado = true;
  requestAnimationFrame(() => {
    renderAgendado = false;
    if (campoFocadoNoConteudo()) { renderPendente = true; renderMenu(); return; }
    render();
  });
}
document.addEventListener("focusout", () => {
  if (!renderPendente) return;
  setTimeout(() => { if (!campoFocadoNoConteudo() && renderPendente) { renderPendente = false; render(); } }, 120);
});

/* ------------------------------------------------------------------ toast */
let toastTimer = null;
function toast(msg, erro = false) {
  const t = $("#toast");
  t.textContent = msg;
  t.className = "toast" + (erro ? " erro" : "");
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, erro ? 6000 : 3200);
}

/* ------------------------------------------------------------------ modal */
let modalAoFechar = null, focoAntesModal = null;
function abrirModal({ titulo, corpo, rodape = "", form = null, largura = null, aoFechar = null }) {
  focoAntesModal = document.activeElement;
  modalAoFechar = aoFechar;
  const tag = form ? "form" : "div";
  $("#modal").innerHTML = `<div class="modal-fundo" data-fundo>
    <${tag} class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-titulo" ${form ? `data-form="${form}" novalidate` : ""} ${largura ? `style="width:min(${largura}px,100%)"` : ""}>
      <header><h2 id="modal-titulo">${esc(titulo)}</h2>
        <button type="button" class="btn fant mini" data-acao="fecharModal" aria-label="Fechar">${ic("x")}</button></header>
      <div class="corpo">${corpo}</div>
      ${rodape ? `<footer>${rodape}</footer>` : ""}
    </${tag}></div>`;
  const primeiro = $("#modal input:not([type=hidden]):not([type=checkbox]), #modal textarea, #modal select, #modal .modal footer .btn");
  setTimeout(() => { if (!$("#modal").contains(document.activeElement)) (primeiro || $("#modal .modal"))?.focus?.(); }, 30);
}
function fecharModal(resultado) {
  if (!$("#modal").innerHTML) return;
  $("#modal").innerHTML = "";
  const cb = modalAoFechar; modalAoFechar = null;
  if (cb) cb(resultado);
  if (focoAntesModal && document.contains(focoAntesModal)) focoAntesModal.focus();
}
function confirmar(mensagem, { textoOk = "Confirmar", perigo = false, titulo = "Confirmar" } = {}) {
  return new Promise((resolve) => {
    abrirModal({
      titulo, largura: 520,
      corpo: `<p style="margin:0">${esc(mensagem)}</p>`,
      rodape: `<button type="button" class="btn" data-acao="fecharModal">Cancelar</button>
               <button type="button" class="btn ${perigo ? "escuro" : "prim"}" data-acao="confirmarModal">${esc(textoOk)}</button>`,
      aoFechar: (r) => resolve(r === true),
    });
  });
}

/* ------------------------------------------------------------------ copiar e baixar */
async function copiarTexto(texto, titulo = "Copiar texto") {
  try {
    await navigator.clipboard.writeText(texto);
    toast("Texto copiado. Cole no WhatsApp ou onde quiser.");
    return;
  } catch (e) { /* área de transferência bloqueada: mostra o texto para copiar manualmente */ }
  abrirModal({
    titulo, largura: 640,
    corpo: `<p class="mudo" style="margin-top:0">Selecione e copie o texto abaixo.</p>
      <textarea class="inp" id="texto-copia" rows="14" readonly>${esc(texto)}</textarea>
      <p style="margin-bottom:0"><a href="https://wa.me/?text=${encodeURIComponent(texto)}" target="_blank" rel="noopener">Abrir no WhatsApp</a></p>`,
    rodape: `<button type="button" class="btn prim" data-acao="fecharModal">Pronto</button>`,
  });
  setTimeout(() => { const t = $("#texto-copia"); if (t) { t.focus(); t.select(); } }, 60);
}

function baixarArquivo(nome, conteudo, tipo) {
  try {
    const t = tipo || (nome.endsWith(".json") ? "application/json" : nome.endsWith(".csv") ? "text/csv;charset=utf-8" : "text/html;charset=utf-8");
    const url = URL.createObjectURL(new Blob([conteudo], { type: t }));
    const a = document.createElement("a");
    a.href = url; a.download = nome; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  } catch (e) { toast("Não foi possível baixar o arquivo.", true); }
}

/* abre o documento numa nova aba e chama a impressão (o navegador oferece "Salvar como PDF") */
function abrirDocumento(html, nomeArquivo) {
  const w = window.open("", "_blank");
  if (!w) { baixarArquivo(nomeArquivo, html); toast("O navegador bloqueou a nova aba. O relatório foi baixado — abra-o e imprima."); return; }
  w.document.open(); w.document.write(html); w.document.close();
  w.focus();
  setTimeout(() => { try { w.print(); } catch (e) { /* o usuário imprime pelo menu */ } }, 400);
}

function imprimirHtml(html) {
  $("#impressao").innerHTML = html;
  try { window.print(); } catch (e) { toast("A impressão não está disponível aqui. Use “Baixar ficha” e imprima o arquivo.", true); }
}

/* ------------------------------------------------------------------ cronômetro de rounds */
const Relogio = {
  fases: [], i: 0, restante: 0, rodando: false, ultimo: 0, ultimoSeg: null, titulo: "", raf: null, ctx: null, wake: null,
  abrir(fases, titulo) {
    if (!fases || fases.length < 2) return;
    this.fases = fases; this.i = 0; this.restante = fases[0].seg; this.titulo = titulo;
    this.rodando = true; this.ultimo = performance.now(); this.ultimoSeg = null;
    try { this.ctx = this.ctx || new (window.AudioContext || window.webkitAudioContext)(); this.ctx.resume?.(); } catch (e) { this.ctx = null; }
    this.montar();
    this.atualizar();
    cancelAnimationFrame(this.raf);
    this.raf = requestAnimationFrame(() => this.loop());
    try { navigator.wakeLock?.request("screen").then((w) => { this.wake = w; }).catch(() => {}); } catch (e) { /* opcional */ }
  },
  montar() {
    const total = this.fases.reduce((s, f) => s + f.seg, 0);
    $("#relogio-raiz").innerHTML = `<div class="relogio" role="dialog" aria-modal="true" aria-label="Cronômetro de rounds">
      <div class="relogio-topo"><b>${esc(this.titulo)}</b><span id="rl-cont"></span>
        <button class="btn mini" data-acao="relogioFechar" aria-label="Encerrar cronômetro">${ic("x")} Encerrar</button></div>
      <div class="relogio-centro" aria-live="polite">
        <div class="relogio-fase" id="rl-fase"></div>
        <div class="relogio-tempo" id="rl-tempo">0:00</div>
        <div class="relogio-sub" id="rl-sub"></div>
      </div>
      <div class="relogio-prog"><i id="rl-prog"></i></div>
      <div class="relogio-botoes">
        <button class="btn" data-acao="relogioVoltar">${ic("voltar")} Voltar</button>
        <button class="btn prim" data-acao="relogioPausar" id="rl-pausa">${ic("pause")} Pausar</button>
        <button class="btn" data-acao="relogioPular">${ic("pular")} Pular</button>
      </div>
      <p class="pequeno" style="text-align:center;opacity:.75;margin:12px 0 0">Duração total: ${mmss(total)} · espaço pausa · setas avançam/voltam</p>
    </div>`;
  },
  loop() {
    const agora = performance.now();
    const dt = (agora - this.ultimo) / 1000;
    this.ultimo = agora;
    if (this.rodando && this.i < this.fases.length) {
      this.restante -= dt;
      const f = this.fases[this.i];
      const seg = Math.ceil(this.restante);
      if (seg !== this.ultimoSeg) {
        this.ultimoSeg = seg;
        if (f.tipo === "round" && seg === 10 && f.seg > 20) this.som("aviso");
        if (f.tipo !== "round" && seg >= 1 && seg <= 3) this.som("tique");
      }
      if (this.restante <= 0) this.avancar();
      this.atualizar();
    }
    if ($("#relogio-raiz").innerHTML) this.raf = requestAnimationFrame(() => this.loop());
  },
  avancar() {
    this.i++;
    this.ultimoSeg = null;
    if (this.i >= this.fases.length) { this.rodando = false; this.som("fim"); this.atualizar(); return; }
    this.restante = this.fases[this.i].seg;
    this.som(this.fases[this.i].tipo === "round" ? "sino" : "descanso");
  },
  voltar() {
    if (this.i >= this.fases.length) this.i = this.fases.length - 1;
    else if (this.fases[this.i].seg - this.restante < 2 && this.i > 0) this.i--;
    this.restante = this.fases[this.i].seg; this.ultimoSeg = null; this.atualizar();
  },
  pular() { if (this.i < this.fases.length) { this.avancar(); this.atualizar(); } },
  pausar() {
    if (this.i >= this.fases.length) { this.abrir(this.fases, this.titulo); return; }
    this.rodando = !this.rodando; this.ultimo = performance.now(); this.atualizar();
  },
  fechar() {
    cancelAnimationFrame(this.raf);
    $("#relogio-raiz").innerHTML = "";
    this.rodando = false;
    try { this.wake?.release(); } catch (e) { /* ok */ }
    this.wake = null;
  },
  atualizar() {
    const raiz = $("#relogio-raiz .relogio");
    if (!raiz) return;
    const fim = this.i >= this.fases.length;
    const f = fim ? null : this.fases[this.i];
    raiz.className = "relogio " + (fim ? "fim" : f.tipo);
    $("#rl-fase").textContent = fim ? "Treino concluído" : f.nome;
    $("#rl-tempo").textContent = fim ? "0:00" : mmss(this.restante);
    $("#rl-sub").textContent = fim ? "Bom trabalho! Hora da volta à calma." : (f.sub || "");
    $("#rl-prog").style.width = fim ? "100%" : `${clamp(100 - (this.restante / f.seg) * 100, 0, 100)}%`;
    const rounds = this.fases.filter((x) => x.tipo === "round").length;
    const feitos = this.fases.slice(0, this.i).filter((x) => x.tipo === "round").length;
    $("#rl-cont").textContent = `${Math.min(feitos + (f && f.tipo === "round" ? 1 : 0), rounds)} / ${rounds}`;
    $("#rl-pausa").innerHTML = fim ? `${ic("play")} Recomeçar` : this.rodando ? `${ic("pause")} Pausar` : `${ic("play")} Continuar`;
  },
  tom(freq, dur, quando = 0, vol = 0.35, tipo = "sine") {
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime + quando;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = tipo; o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(this.ctx.destination);
    o.start(t0); o.stop(t0 + dur + 0.05);
  },
  som(tipo) {
    if (tipo === "sino") [0, 0.22, 0.44].forEach((t) => this.tom(1046, 0.5, t, 0.4, "triangle"));
    else if (tipo === "descanso") this.tom(523, 0.9, 0, 0.4, "triangle");
    else if (tipo === "aviso") { this.tom(1500, 0.06, 0, 0.3, "square"); this.tom(1500, 0.06, 0.14, 0.3, "square"); }
    else if (tipo === "tique") this.tom(1200, 0.07, 0, 0.25, "square");
    else if (tipo === "fim") [0, 0.6, 1.2].forEach((t) => this.tom(784, 0.55, t, 0.4, "triangle"));
  },
};
