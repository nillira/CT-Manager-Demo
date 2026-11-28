"use strict";
/* =========================================================================
   TELAS (parte 1): menu, painel, alunos, ficha e cadastro do aluno
   ========================================================================= */
const MENU = [
  { grupo: "Gestão" }, { id: "painel", nome: "Painel" }, { id: "alunos", nome: "Alunos" }, { id: "turmas", nome: "Turmas" },
  { id: "cronograma", nome: "Cronograma" }, { id: "chamada", nome: "Chamada" },
  { id: "acompanhamento", nome: "Acompanhamento" }, { id: "graduacoes", nome: "Graduações" }, { id: "financeiro", nome: "Financeiro", perm: "financeiro" },
  { grupo: "Treino" }, { id: "treinos", nome: "Montar treino" }, { id: "voz", nome: "Treino por voz" }, { id: "avaliar", nome: "Avaliar golpes" },
  { id: "cronometro", nome: "Cronômetro" },
  { id: "alimentacao", nome: "Alimentação" },
  { grupo: "Bancos" }, { id: "golpes", nome: "Golpes" }, { id: "alongamentos", nome: "Alongamentos" },
  { id: "aquecimentos", nome: "Aquecimentos" },
  { grupo: "Sistema" }, { id: "relatorios", nome: "Relatórios" }, { id: "config", nome: "Configurações" },
];
const VIEW_MENU = { aluno: "alunos", turma: "turmas" };

const CORES_BLOCO = {
  aquecimento: "var(--b-aq)", mobilidade: "var(--b-mob)", tecnica: "var(--b-tec)", rounds: "var(--b-rd)",
  condicionamento: "var(--b-cond)", alongamento: "var(--b-al)",
  agilidade: "var(--b-mob)", wod: "var(--b-cond)", core: "var(--b-tec)", grupo: "#7B4BB7",
};

function faixaHtml(n) {
  n = clamp(Number(n) || 1, 1, 4);
  return `<span class="faixa n${n}" style="--cor:var(--nv${n})"><i></i>${esc(nivelNome(n))}</span>`;
}
function avatarHtml(a) {
  const conteudo = a.foto ? `<img src="${esc(a.foto)}" alt="">` : esc(iniciais(a.nome));
  return `<span class="avatar${a.foto ? " com-foto" : ""}" style="--cor:var(--nv${clamp(Number(a.nivel) || 1, 1, 4)})" aria-hidden="true">${conteudo}</span>`;
}
function ultimaAvaliacao(a) {
  const l = (a.avaliacoes || []).slice().sort((x, y) => String(x.data).localeCompare(String(y.data)));
  return l[l.length - 1] || null;
}
function pesoAtual(a) { const u = ultimaAvaliacao(a); return (u && u.peso) || a.peso || null; }
function alertasSaude(a) {
  const s = a.saude || {}, l = [];
  if (s.parq) l.push("Respondeu SIM a pelo menos uma pergunta do PAR-Q");
  if (s.liberacao === "Não") l.push("Sem liberação médica para atividade física");
  if (s.condicoes) l.push(`Condições declaradas: ${s.condicoes}`);
  if (s.lesoes) l.push(`Lesões: ${s.lesoes}`);
  if (s.medicacao) l.push(`Medicação: ${s.medicacao}`);
  return l;
}
function avisoSaudeHtml(a, compacto = false) {
  const l = alertasSaude(a);
  if (!l.length) return "";
  return `<div class="aviso">${ic("alerta")}<div><b>Atenção à saúde.</b> Estas informações foram declaradas pelo aluno e devem ser
    analisadas por profissional habilitado — o sistema não faz diagnóstico.${compacto ? "" : `<ul style="margin:6px 0 0;padding-left:18px">${l.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`}</div></div>`;
}
function vazioHtml(titulo, texto, botao = "") {
  return `<div class="vazio"><b>${esc(titulo)}</b>${esc(texto)}${botao ? `<div class="acoes" style="margin-top:14px">${botao}</div>` : ""}</div>`;
}

/* ------------------------------------------------------------------ menu */
function renderMenu() {
  const atual = VIEW_MENU[estado.view] || estado.view;
  $("#nav").innerHTML = MENU.filter((m) => !m.perm || pode(m.perm)).map((m) => m.grupo
    ? `<div class="nav-grupo">${esc(m.grupo)}</div>`
    : `<button type="button" data-acao="ir" data-view="${m.id}" ${atual === m.id ? 'aria-current="page"' : ""}>${ic(m.id)}<span>${esc(m.nome)}</span></button>`).join("");
  const u = estado.usuario || {};
  $("#sync").className = "status-sync" + (estado.offline ? "" : " nuvem");
  $("#sync").innerHTML = `<b></b><span>${esc(u.nome || "")}<small style="display:block;opacity:.8">${esc(u.perfil || "")}${estado.offline ? " · sem conexão" : ""}</small></span>
    <button type="button" class="btn-sair" data-acao="sair" title="Sair">${ic("sair")}<span class="sr-only">Sair</span></button>`;
  $("#marca-nome").innerHTML = marcaNomeHtml();
}
function marcaNomeHtml() {
  const ct = String(estado.config.nomeCt || "").trim();
  return `CT<span>MANAGER</span>${ct && ct !== "CT Manager" ? `<small>${esc(ct)}</small>` : ""}`;
}

function render() {
  if (estado.usuario && estado.usuario.perfil === "Aluno") return renderPortal();
  renderMenu();
  const telas = { painel: viewPainel, alunos: viewAlunos, aluno: viewAluno, treinos: viewTreinos, alimentacao: viewAlimentacao,
    golpes: viewGolpes, alongamentos: viewAlongamentos, financeiro: viewFinanceiro,
    turmas: viewTurmas, turma: viewTurma, cronograma: viewCronograma, voz: viewVoz, avaliar: viewAvaliarTurma, aquecimentos: viewAquecimentos, cronometro: viewCronometro, config: viewConfiguracoes, graduacoes: viewGraduacoes, relatorios: viewRelatorios,
    chamada: viewChamada, acompanhamento: viewAcompanhamento };
  const fn = telas[estado.view] || viewPainel;
  let html = "";
  if (estado.localPendente) {
    html += `<div class="banner"><span>Há dados salvos neste navegador de antes da conexão online
      (${(estado.localPendente.alunos || []).length} aluno(s), ${(estado.localPendente.treinos || []).length} treino(s), ${(estado.localPendente.aulas || []).length} aula(s)).</span>
      <span class="acoes"><button class="btn mini" data-acao="descartarLocal">Ignorar</button>
      <button class="btn prim mini" data-acao="enviarLocal">Enviar para o banco online</button></span></div>`;
  }
  html += estado.carregando ? `<div class="painel mudo">Carregando dados…</div>` : fn();
  $("#conteudo").innerHTML = html;
}

/* ------------------------------------------------------------------ painel */
function viewPainel() {
  const ativos = estado.alunos.filter((a) => emAtividade(a));
  const desde30 = isoMenosDias(30);
  const aulas30 = estado.aulas.filter((x) => x.data >= desde30);
  const presenca = presencaGeral(estado.aulas, ativos.map((a) => a.id), desde30);
  const mes = new Date().getMonth() + 1;
  const aniversariantes = ativos.filter((a) => a.nascimento && Number(String(a.nascimento).slice(5, 7)) === mes)
    .sort((a, b) => String(a.nascimento).slice(8, 10).localeCompare(String(b.nascimento).slice(8, 10)));
  const analises = ativos.map((a) => ({ a, r: analisarEvolucao(a, estado.aulas) }));
  const atencao = analises.filter((x) => x.r.status === "atencao");
  const evoluindo = analises.filter((x) => x.r.status === "evoluindo").length;
  const porNivel = [1, 2, 3, 4].map((n) => ativos.filter((a) => Number(a.nivel) === n).length);
  const total = porNivel.reduce((s, x) => s + x, 0);
  const recentes = estado.treinos.slice().sort((a, b) => String(b.criadoEm).localeCompare(String(a.criadoEm))).slice(0, 5);
  const dataTxt = new Date().toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" });
  const data = dataTxt.charAt(0).toUpperCase() + dataTxt.slice(1);

  return `
  <section class="hero">
    <div class="hero-chamada">
      <div class="cordas" aria-hidden="true"><i></i><i></i><i></i></div>
      <h1>Monte o treino de hoje em segundos</h1>
      <p>Escolha o nível, o tempo e o foco. O sistema monta aquecimento, técnica, rounds, condicionamento e volta à calma — pronto para o cronômetro.</p>
      <div class="acoes">
        <button class="btn prim" data-acao="ir" data-view="treinos">${ic("treinos")} Montar treino</button>
        <button class="btn" style="background:transparent;color:#fff;border-color:rgba(255,255,255,.3)" data-acao="ir" data-view="chamada">${ic("chamada")} Fazer chamada</button>
        <button class="btn" style="background:transparent;color:#fff;border-color:rgba(255,255,255,.3)" data-acao="ir" data-view="cronometro">${ic("cronometro")} Cronômetro</button>
      </div>
      <p class="pequeno">${esc(data)}</p>
    </div>
    <div class="painel">
      <header style="display:flex;justify-content:space-between;align-items:baseline;gap:10px">
        <h2>Alunos por nível</h2><button class="btn mini" data-acao="novoAluno">${ic("mais")} Cadastrar aluno</button>
      </header>
      ${total ? `<div class="dist" role="img" aria-label="Distribuição de alunos ativos por nível">
          ${porNivel.map((q, i) => q ? `<i style="--cor:var(--nv${i + 1});flex:${q}"></i>` : "").join("")}</div>
        <div class="legenda">${porNivel.map((q, i) => `<div>${faixaHtml(i + 1)}<b>${q}</b></div>`).join("")}</div>
        <p class="mudo pequeno" style="margin:14px 0 0">${evoluindo} aluno(s) evoluindo · ${atencao.length} precisando de atenção.
          <button class="btn fant mini" data-acao="ir" data-view="acompanhamento">Ver acompanhamento</button></p>`
      : `<p class="mudo">Nenhum aluno ativo ainda. Cadastre seus alunos para acompanhar níveis, presença, evolução, treinos e alimentação.</p>`}
    </div>
  </section>

  ${pode("financeiro") ? (() => { const mes = hojeISO().slice(0, 7), sr = serieFinanceira(1)[0];
    const atras = estado.mensalidades.filter((m) => statusMensalidade(m).codigo === "atrasada");
    return `<section class="placar fin-strip" aria-label="Financeiro do mês">
      <div><button data-acao="ir" data-view="financeiro"><b class="var-bom">${reais(sr.recebido)}</b><span>Recebido em ${competenciaTexto(mes)}</span></button></div>
      <div><button data-acao="ir" data-view="financeiro"><b>${reais(sr.previsto)}</b><span>Previsto no mês</span></button></div>
      <div><button data-acao="ir" data-view="financeiro"><b class="${atras.length ? "var-atencao" : ""}">${reais(atras.reduce((t, m) => t + valorLiquido(m), 0))}</b><span>Em atraso</span></button></div>
      <div><button data-acao="ir" data-view="financeiro"><b>${new Set(atras.map((m) => m.alunoId)).size}</b><span>Alunos em débito</span></button></div>
    </section>`; })() : ""}
  <section class="placar" aria-label="Resumo">
    <div><button data-acao="ir" data-view="alunos"><b>${ativos.length}</b><span>Alunos ativos</span></button></div>
    <div><button data-acao="ir" data-view="chamada"><b>${aulas30.length}</b><span>Aulas nos últimos 30 dias</span></button></div>
    <div><button data-acao="ir" data-view="acompanhamento"><b>${presenca != null ? presenca + "%" : "—"}</b><span>Presença média (30 dias)</span></button></div>
    <div><button data-acao="filtroAcompStatus" data-s="atencao" data-ir="1"><b>${atencao.length}</b><span>Precisam de atenção</span></button></div>
  </section>

  ${aulasDeHojeHtml()}
  <div class="duas secao">
    <section>
      <header style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:12px"><h2>Precisam de atenção</h2>
        ${atencao.length ? `<button class="btn fant mini" data-acao="filtroAcompStatus" data-s="atencao" data-ir="1">Ver todos</button>` : ""}</header>
      ${atencao.length ? `<ul class="lista">${atencao.slice(0, 6).map(({ a, r }) => {
        const m = r.mensagens.find((x) => x.forte) || r.mensagens.find((x) => x.tipo === "atencao");
        return `<li><button class="linha" data-acao="abrirEvolucao" data-id="${esc(a.id)}">${avatarHtml(a)}<span class="principal"><b>${esc(a.nome)}</b>
          <span>${esc(m ? m.texto : r.titulo)}</span></span></button></li>`; }).join("")}</ul>`
      : `<div class="lista">${vazioHtml("Tudo em dia", " Nenhum aluno ativo com frequência baixa, avaliação atrasada ou evolução contrária ao objetivo.")}</div>`}
    </section>
    <section>
      <header style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:12px"><h2>Últimos treinos</h2>
        ${recentes.length ? `<button class="btn fant mini" data-acao="irTreinosSalvos">Ver todos</button>` : ""}</header>
      ${recentes.length ? `<ul class="lista">${recentes.map((t) => `<li><button class="linha" data-acao="abrirTreino" data-id="${esc(t.id)}">
          ${faixaHtml(t.nivel)}<span class="principal"><b>${esc(t.titulo)}</b><span>${esc(t.alunoNome || "Turma")} · ${minutosTexto(t.duracao)} · ${fmtData(t.criadoEm)}</span></span></button></li>`).join("")}</ul>`
      : `<div class="lista">${vazioHtml("Nenhum treino salvo", " Monte um treino e salve para ele aparecer aqui.", `<button class="btn prim mini" data-acao="ir" data-view="treinos">Montar treino</button>`)}</div>`}
    </section>
  </div>
  ${aniversariantes.length ? `<section class="secao"><header><h2>Aniversariantes do mês</h2></header>
    <ul class="lista">${aniversariantes.map((a) => `<li><button class="linha" data-acao="abrirAluno" data-id="${esc(a.id)}">${avatarHtml(a)}
      <span class="principal"><b>${esc(a.nome)}</b><span>Dia ${String(a.nascimento).slice(8, 10)} · faz ${(idadeDe(a.nascimento) ?? 0) + (Number(String(a.nascimento).slice(8, 10)) > new Date().getDate() ? 1 : 0)} anos</span></span></button></li>`).join("")}</ul></section>` : ""}`;
}

/* ------------------------------------------------------------------ alunos */
function viewAlunos() {
  const f = estado.filtroAlunos;
  const termo = f.busca.trim().toLowerCase();
  const lista = alunosOrdenados().filter((a) =>
    (!f.nivel || Number(a.nivel) === f.nivel) &&
    (f.status === "Todos" || (f.status === "Inativo" ? a.status === "Inativo" : f.status === "Pausado" ? a.status === "Pausado" : emAtividade(a))) &&
    (!termo || [a.nome, a.apelido, a.telefone, a.graduacao, a.email].some((v) => String(v || "").toLowerCase().includes(termo))));
  return `
  <div class="topo"><div><h1>Alunos</h1><p>${estado.alunos.length} cadastrado(s). Clique em um aluno para ver a ficha, avaliações, treinos e plano alimentar.</p></div>
    <button class="btn prim" data-acao="novoAluno">${ic("mais")} Cadastrar aluno</button></div>
  <div class="barra-filtros">
    <label class="busca"><span class="sr-only">Buscar aluno</span>${ic("busca")}
      <input class="inp" type="search" placeholder="Buscar por nome, apelido, telefone ou graduação" value="${esc(f.busca)}" data-filtro="alunos.busca"></label>
    <div class="chips" role="group" aria-label="Filtrar por nível">
      <button class="chip" aria-pressed="${!f.nivel}" data-acao="filtroAlunosNivel" data-n="0">Todos</button>
      ${NIVEIS.map((n) => `<button class="chip" aria-pressed="${f.nivel === n.id}" data-acao="filtroAlunosNivel" data-n="${n.id}">${esc(n.nome)}</button>`).join("")}
    </div>
    <label><span class="sr-only">Situação</span><select class="inp" style="width:auto" data-filtro="alunos.status">
      ${["Ativo", "Pausado", "Inativo", "Todos"].map((s) => `<option value="${s}" ${f.status === s ? "selected" : ""}>${s === "Todos" ? "Todos" : s + "s"}</option>`).join("")}
    </select></label>
  </div>
  ${lista.length ? `<div class="tabela-wrap"><table class="tabela"><thead><tr><th>Aluno</th><th>Nível</th><th>Graduação</th><th>Idade</th><th>Objetivo</th><th>Última avaliação</th><th>Situação</th></tr></thead><tbody>
    ${lista.map((a) => { const u = ultimaAvaliacao(a); const idade = idadeDe(a.nascimento);
      return `<tr data-acao="abrirAluno" data-id="${esc(a.id)}" tabindex="0">
        <td><div style="display:flex;gap:12px;align-items:center">${avatarHtml(a)}<span class="nome"><b>${esc(a.nome)}</b><span>${esc(a.apelido || a.telefone || "")}</span></span>
          ${alertasSaude(a).length ? `<span title="Atenção à saúde" style="color:var(--verm);width:18px;display:inline-flex">${ic("alerta")}</span>` : ""}</div></td>
        <td>${faixaHtml(a.nivel)}</td><td>${esc((a.graduacao || "—").replace("Prajied ", ""))}</td><td>${idade ?? "—"}</td>
        <td>${esc(a.objetivo || "—")}</td><td>${u ? fmtData(u.data) : '<span class="mudo">Nunca</span>'}</td>
        <td>${pillSituacao(a)}</td></tr>`; }).join("")}
  </tbody></table></div>`
  : `<div class="lista">${estado.alunos.length ? vazioHtml("Nenhum aluno encontrado", " Ajuste a busca ou os filtros.")
      : vazioHtml("Nenhum aluno cadastrado", " Cadastre o primeiro aluno para começar.", `<button class="btn prim" data-acao="novoAluno">${ic("mais")} Cadastrar aluno</button>`)}</div>`}`;
}

/* ------------------------------------------------------------------ ficha do aluno */
function viewAluno() {
  const a = alunoPorId(estado.alunoId);
  if (!a) return `<div class="topo"><h1>Aluno não encontrado</h1></div><button class="btn" data-acao="ir" data-view="alunos">${ic("esquerda")} Voltar para alunos</button>`;
  const idade = idadeDe(a.nascimento);
  const zap = String(a.telefone || "").replace(/\D/g, "");
  const abas = [["resumo", "Resumo"], ["evolucao", "Evolução"], ["avaliacoes", `Medidas (${(a.avaliacoes || []).length})`], ["habilidades", "Habilidades e sparring"],
    ["graduacao", "Graduação"], ["treinos", `Treinos (${estado.treinos.filter((t) => t.alunoId === a.id).length})`], ["alimentacao", "Alimentação"]]
    .concat(pode("financeiro") ? [["financeiro", "Financeiro"]] : []);
  const aba = estado.abaAluno;
  return `
  <button class="btn fant mini" data-acao="ir" data-view="alunos" style="margin-bottom:12px">${ic("esquerda")} Alunos</button>
  <div class="ficha-topo">
    ${avatarHtml(a)}
    <div style="flex:1;min-width:240px"><h1>${esc(a.nome)}</h1>
      <div class="meta">${a.numero ? `<span>Nº ${String(a.numero).padStart(4, "0")}</span>` : ""}${faixaHtml(a.nivel)}<span>${esc(a.graduacao || "Sem graduação")}</span>
        ${nomesTurmas(a).map((n) => `<span class="pill">${esc(n)}</span>`).join("")}
        ${(a.sparring || {}).liberado ? `<span class="pill ok">Sparring liberado</span>` : ""}${badgeFinanceiro(a)}
        ${idade != null ? `<span>${idade} anos</span>` : ""}${pillSituacao(a)}
        ${zap ? `<a href="https://wa.me/${zap.length <= 11 ? "55" + zap : zap}" target="_blank" rel="noopener">WhatsApp ${esc(a.telefone)}</a>` : ""}</div></div>
    <div class="acoes">
      <button class="btn prim" data-acao="treinoDoAluno" data-id="${esc(a.id)}">${ic("treinos")} Montar treino</button>
      <button class="btn" data-acao="nutriDoAluno" data-id="${esc(a.id)}">${ic("alimentacao")} Plano alimentar</button>
      <button class="btn" data-acao="editarAluno" data-id="${esc(a.id)}">${ic("editar")} Editar</button>
      ${botaoPausaHtml(a)}
      ${pode("aulas") ? `<button class="btn" data-acao="aulaExtra" data-id="${esc(a.id)}">${ic("mais")} Aula extra</button>` : ""}
      <button class="btn" data-acao="pdfFicha" data-id="${esc(a.id)}">${ic("baixar")} Ficha (PDF)</button>
      <button class="btn" data-acao="pdfCarteirinha" data-id="${esc(a.id)}">${ic("relatorios")} Carteirinha</button>
    </div>
  </div>
  ${bannerPausaHtml(a)}${avisoSaudeHtml(a)}
  <div class="abas" role="tablist" style="margin-top:18px">${abas.map(([id, nome]) =>
    `<button role="tab" aria-selected="${aba === id}" data-acao="abaAluno" data-aba="${id}">${esc(nome)}</button>`).join("")}</div>
  ${aba === "evolucao" ? abaEvolucao(a) : aba === "graduacao" ? abaGraduacaoAluno(a) : aba === "avaliacoes" ? abaAvaliacoesCompleta(a) :
    aba === "habilidades" ? abaHabilidades(a) : aba === "financeiro" && pode("financeiro") ? abaFinanceiroAluno(a) : aba === "treinos" ? abaTreinosAluno(a) : aba === "alimentacao" ? abaAlimentacaoAluno(a) : abaResumo(a)}`;
}

function dadoHtml(rotulo, valor) { return `<div><dt>${esc(rotulo)}</dt><dd>${valor == null || valor === "" ? "—" : esc(valor)}</dd></div>`; }

function abaResumo(a) {
  return resumoProfessorHtml(a, true) + `<div class="secao"></div>` + abaResumoDados(a) + historicoPausasHtml(a) + painelAcessoHtml(a);
}
function abaResumoDados(a) {
  const s = a.saude || {}, e = a.emergencia || {};
  const peso = pesoAtual(a), imc = calcularImc(peso, a.altura);
  const restr = (a.restricoes || []).map((r) => (RESTRICOES.find((x) => x.id === r) || {}).nome).filter(Boolean).join(", ");
  return `
  <section class="painel"><h3 style="margin-bottom:14px">Dados pessoais</h3><dl class="dados">
    ${dadoHtml("Apelido / nome social", a.apelido)}${dadoHtml("Nascimento", a.nascimento ? fmtData(a.nascimento) : "")}
    ${dadoHtml("Sexo", a.sexo)}${dadoHtml("Telefone / WhatsApp", a.telefone)}${dadoHtml("E-mail", a.email)}
    ${dadoHtml("Matrícula", a.matricula ? fmtData(a.matricula) : "")}</dl></section>
  <section class="painel secao" style="margin-top:16px"><h3 style="margin-bottom:14px">Treino e corpo</h3><dl class="dados">
    ${dadoHtml("Objetivo", a.objetivo)}${dadoHtml("Treinos por semana", a.treinosSemana)}
    ${dadoHtml("Peso atual", peso ? `${numBr(peso, 1)} kg` : "")}${dadoHtml("Altura", a.altura ? `${numBr(alturaMetros(a.altura), 2)} m` : "")}
    ${dadoHtml("IMC", imc ? `${numBr(imc, 1)} — ${classificarImc(imc)}` : "")}
    ${dadoHtml("Restrições alimentares", restr)}${dadoHtml("Alergias / observações alimentares", a.alergias)}</dl></section>
  <div class="duas" style="margin-top:16px">
    <section class="painel"><h3 style="margin-bottom:14px">Saúde (declarada)</h3><dl class="dados">
      ${dadoHtml("Liberação médica", s.liberacao || "Não informado")}${dadoHtml("PAR-Q", s.parq ? "Respondeu SIM" : "Sem respostas SIM")}
      ${dadoHtml("Condições / doenças", s.condicoes)}${dadoHtml("Lesões", s.lesoes)}${dadoHtml("Medicação", s.medicacao)}</dl></section>
    <section class="painel"><h3 style="margin-bottom:14px">Contato de emergência</h3><dl class="dados">
      ${dadoHtml("Nome", e.nome)}${dadoHtml("Parentesco", e.parentesco)}${dadoHtml("Telefone", e.telefone)}</dl>
      ${a.obs ? `<h3 style="margin:20px 0 8px">Observações</h3><p style="margin:0;white-space:pre-wrap">${esc(a.obs)}</p>` : ""}</section>
  </div>
  ${pode("alunos.excluir") ? `<div class="acoes" style="margin-top:22px"><button class="btn perigo" data-acao="excluirAluno" data-id="${esc(a.id)}">${ic("lixo")} Excluir aluno</button></div>` : ""}`;
}

function graficoLinha(pontos, unidade, cor) {
  if (pontos.length < 2) return `<p class="mudo pequeno">O gráfico aparece a partir de duas avaliações.</p>`;
  const W = 640, H = 200, pl = 44, pr = 16, pt = 20, pb = 30;
  const ys = pontos.map((p) => p.v), min = Math.min(...ys), max = Math.max(...ys);
  const margem = (max - min) * 0.2 || 1;
  const y0 = min - margem, y1 = max + margem;
  const x = (i) => pl + (i * (W - pl - pr)) / (pontos.length - 1);
  const y = (v) => pt + (1 - (v - y0) / (y1 - y0)) * (H - pt - pb);
  const linha = pontos.map((p, i) => `${x(i).toFixed(1)},${y(p.v).toFixed(1)}`).join(" ");
  const passo = Math.max(1, Math.ceil(pontos.length / 7));
  return `<svg class="grafico" viewBox="0 0 ${W} ${H}" role="img" aria-label="Evolução em ${esc(unidade)}">
    ${[y0, (y0 + y1) / 2, y1].map((v) => `<line x1="${pl}" x2="${W - pr}" y1="${y(v)}" y2="${y(v)}" style="stroke:var(--linha)" />
      <text x="${pl - 8}" y="${y(v) + 4}" text-anchor="end" font-size="11" style="fill:var(--tinta-3)">${numBr(v, 1)}</text>`).join("")}
    <polyline points="${linha}" fill="none" style="stroke:${cor}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>
    ${pontos.map((p, i) => `<circle cx="${x(i)}" cy="${y(p.v)}" r="5" style="fill:var(--papel);stroke:${cor}" stroke-width="2.5"/>
      <text x="${x(i)}" y="${y(p.v) - 10}" text-anchor="middle" font-size="12" font-weight="600" style="fill:var(--tinta)">${numBr(p.v, 1)}</text>
      ${i % passo === 0 || i === pontos.length - 1 ? `<text x="${x(i)}" y="${H - 8}" text-anchor="middle" font-size="11" style="fill:var(--tinta-3)">${fmtData(p.d).slice(0, 5)}</text>` : ""}`).join("")}
  </svg>`;
}

function abaAvaliacoes(a) {
  const lista = (a.avaliacoes || []).slice().sort((x, y) => String(x.data).localeCompare(String(y.data)));
  return `
  <form class="painel" data-form="avaliacao" data-id="${esc(a.id)}" novalidate>
    <h3 style="margin-bottom:14px">Registrar avaliação</h3>
    <div class="grade-form">
      <label class="campo"><span>Data</span><input class="inp" type="date" name="data" value="${hojeISO()}" max="${hojeISO()}" required></label>
      <label class="campo"><span>Peso (kg)</span><input class="inp" type="number" name="peso" step="0.1" min="20" max="300" inputmode="decimal"></label>
      <label class="campo"><span>Cintura (cm)</span><input class="inp" type="number" name="cintura" step="0.5" min="30" max="250" inputmode="decimal"></label>
      <label class="campo"><span>% de gordura (se medido)</span><input class="inp" type="number" name="gordura" step="0.1" min="2" max="70" inputmode="decimal"></label>
      <label class="campo largo"><span>Observações (condicionamento, técnica, metas)</span><input class="inp" name="obs" maxlength="300"></label>
    </div>
    <div class="acoes" style="margin-top:16px"><button class="btn prim" type="submit">${ic("salvar")} Registrar avaliação</button></div>
  </form>
  <p class="mudo pequeno" style="margin:12px 0 0">Gráficos e comparação entre avaliações ficam na aba <button class="btn fant mini" data-acao="abaAluno" data-aba="evolucao">Evolução</button></p>
  <section class="secao">
    ${lista.length ? `<div class="tabela-wrap"><table class="tabela"><thead><tr><th>Data</th><th>Peso</th><th>IMC</th><th>Cintura</th><th>% gordura</th><th>Observações</th><th></th></tr></thead><tbody>
      ${lista.slice().reverse().map((v) => { const imc = calcularImc(v.peso, a.altura); return `<tr style="cursor:default">
        <td>${fmtData(v.data)}</td><td>${v.peso ? numBr(v.peso, 1) + " kg" : "—"}</td><td>${imc ? numBr(imc, 1) : "—"}</td>
        <td>${v.cintura ? numBr(v.cintura, 1) + " cm" : "—"}</td><td>${v.gordura ? numBr(v.gordura, 1) + "%" : "—"}</td>
        <td>${esc(v.obs || "")}</td><td><button class="btn fant mini perigo" data-acao="excluirAvaliacao" data-id="${esc(a.id)}" data-av="${esc(v.id)}" aria-label="Excluir avaliação de ${fmtData(v.data)}">${ic("lixo")}</button></td></tr>`; }).join("")}
    </tbody></table></div>` : `<div class="lista">${vazioHtml("Nenhuma avaliação registrada", " Registre peso e medidas para acompanhar a evolução.")}</div>`}
  </section>`;
}

function abaTreinosAluno(a) {
  const lista = estado.treinos.filter((t) => t.alunoId === a.id).sort((x, y) => String(y.criadoEm).localeCompare(String(x.criadoEm)));
  if (!lista.length) return `<div class="lista">${vazioHtml("Nenhum treino salvo para este aluno", " Monte um treino personalizado com o nível e o objetivo dele.",
    `<button class="btn prim" data-acao="treinoDoAluno" data-id="${esc(a.id)}">${ic("treinos")} Montar treino</button>`)}</div>`;
  return `<ul class="lista">${lista.map((t) => `<li><button class="linha" data-acao="abrirTreino" data-id="${esc(t.id)}">${faixaHtml(t.nivel)}
    <span class="principal"><b>${esc(t.titulo)}</b><span>${minutosTexto(t.duracao)} · ${esc(t.objetivo)} · ${fmtData(t.criadoEm)}</span></span></button></li>`).join("")}</ul>`;
}

function abaAlimentacaoAluno(a) {
  if (!a.plano) return `<div class="lista">${vazioHtml("Nenhum plano alimentar salvo", " Calcule as calorias e gere um cardápio de referência com as restrições do aluno.",
    `<button class="btn prim" data-acao="nutriDoAluno" data-id="${esc(a.id)}">${ic("alimentacao")} Gerar plano alimentar</button>`)}</div>`;
  return `<p class="mudo" style="margin-top:0">Plano salvo em ${fmtData(a.plano.salvoEm)}.</p>
    ${resultadoNutriHtml(a.plano.nutri, a.plano.cardapio, { salvo: true, alunoId: a.id })}`;
}

/* ------------------------------------------------------------------ cadastro do aluno (modal) */
function formAlunoHtml(a = {}) {
  const s = a.saude || {}, e = a.emergencia || {};
  const sel = (nome, opcoes, valor, vazio = "Não informado") => `<select class="inp" name="${nome}">${vazio !== null ? `<option value="">${esc(vazio)}</option>` : ""}
    ${opcoes.map((o) => { const [v, t] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(v)}" ${String(valor ?? "") === String(v) ? "selected" : ""}>${esc(t)}</option>`; }).join("")}</select>`;
  return `
  <div class="foto-campo"><div id="foto-preview" class="foto-preview">${a.foto ? `<img src="${esc(a.foto)}" alt="Foto do aluno">` : "<span>Sem foto</span>"}</div>
    <div><b>Foto do aluno</b><p class="mudo pequeno" style="margin:4px 0 10px">Usada na ficha e na carteirinha. Foto de rosto, de frente.</p>
      <span class="acoes"><label class="btn mini">${ic("mais")} Escolher foto<input type="file" accept="image/*" capture="user" data-foto hidden></label>
      <button type="button" class="btn mini fant" data-acao="removerFoto">Remover</button></span></div>
    <input type="hidden" name="foto" value="${esc(a.foto || "")}"></div>
  <fieldset><legend>Dados pessoais</legend><div class="grade-form">
    <label class="campo largo"><span>Nome completo *</span><input class="inp" name="nome" required maxlength="120" value="${esc(a.nome)}" autocomplete="off"></label>
    <label class="campo"><span>Apelido / nome social</span><input class="inp" name="apelido" maxlength="60" value="${esc(a.apelido)}"></label>
    <label class="campo"><span>Data de nascimento</span><input class="inp" type="date" name="nascimento" max="${hojeISO()}" value="${esc(a.nascimento)}"></label>
    <label class="campo"><span>Sexo</span>${sel("sexo", ["Masculino", "Feminino", "Outro", "Prefiro não informar"], a.sexo)}</label>
    <label class="campo"><span>Documento (RG ou CPF)</span><input class="inp" name="documento" maxlength="20" value="${esc(a.documento)}"></label>
    <label class="campo"><span>Tipo sanguíneo</span>${sel("tipoSanguineo", ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"], a.tipoSanguineo)}</label>
    <label class="campo"><span>Telefone / WhatsApp</span><input class="inp" name="telefone" inputmode="tel" maxlength="20" value="${esc(a.telefone)}" placeholder="(91) 90000-0000"></label>
    <label class="campo"><span>E-mail</span><input class="inp" type="email" name="email" maxlength="120" value="${esc(a.email)}"></label>
    <label class="campo"><span>Data de matrícula</span><input class="inp" type="date" name="matricula" max="${hojeISO()}" value="${esc(a.matricula || hojeISO())}"></label>
    <label class="campo"><span>Situação</span>${a.status === "Pausado" ? `<input class="inp" value="Pausado — use “Retomar matrícula” na ficha" disabled><input type="hidden" name="status" value="Pausado">` : sel("status", ["Ativo", "Inativo"], a.status || "Ativo", null)}</label>
  </div></fieldset>
  <fieldset><legend>Treino</legend><div class="grade-form">
    <label class="campo"><span>Nível *</span>${sel("nivel", NIVEIS.map((n) => [n.id, n.nome]), a.nivel || 1, null)}</label>
    <label class="campo"><span>Graduação atual</span>${sel("graduacaoId", ordenarSistema(estado.sistemaGrad).map((g) => [g.id, g.nome]),
      graduacaoDoAluno(a, estado.sistemaGrad).atual ? graduacaoDoAluno(a, estado.sistemaGrad).atual.id : (a.id ? "" : (ordenarSistema(estado.sistemaGrad)[0] || {}).id), "Sem graduação")}</label>
    <label class="campo"><span>Data da última graduação</span><input class="inp" type="date" name="dataGraduacao" max="${hojeISO()}" value="${esc(a.dataGraduacao)}"><small>Base para contar aulas e tempo até a próxima</small></label>
    ${(() => { const gid = graduacaoDoAluno(a, estado.sistemaGrad).atual ? graduacaoDoAluno(a, estado.sistemaGrad).atual.id : (a.id ? "" : (ordenarSistema(estado.sistemaGrad)[0] || {}).id);
      const auto = aulasCreditoFaixa(estado.sistemaGrad, gid), valor = a.aulasAnteriores ?? (a.id ? 0 : auto);
      return `<label class="campo"><span>Aulas anteriores (crédito)</span><input class="inp" type="number" name="aulasAnteriores" min="0" max="5000" value="${esc(valor)}" data-auto-valor="${auto}">
        <small id="credito-explica">${esc(explicarCredito(estado.sistemaGrad, gid))}. Conta no total e para o sparring — pode ajustar.</small></label>`; })()}
    <label class="campo"><span>Objetivo</span>${sel("objetivo", OBJETIVOS, a.objetivo || "Condicionamento", null)}</label>
    <label class="campo"><span>Treinos por semana</span><input class="inp" type="number" name="treinosSemana" min="0" max="14" value="${esc(a.treinosSemana ?? 3)}"></label>
    <label class="campo"><span>Peso atual (kg)</span><input class="inp" type="number" name="peso" step="0.1" min="20" max="300" value="${esc(a.peso ?? "")}" inputmode="decimal"></label>
    <label class="campo"><span>Altura</span><input class="inp" type="number" name="altura" step="0.01" min="0.8" max="250" value="${esc(a.altura ?? "")}" placeholder="1,75 ou 175" inputmode="decimal"><small>Em metros ou centímetros</small></label>
  </div></fieldset>
  ${(estado.turmas || []).length ? `<fieldset><legend>Turmas</legend>
    <div class="chips">${estado.turmas.filter((t) => t.ativa !== false || (a.turmas || []).includes(t.id)).map((t) => `<label class="check chip" style="padding:7px 12px">
      <input type="checkbox" name="turmas" value="${esc(t.id)}" ${(a.turmas || []).includes(t.id) ? "checked" : ""}> ${esc(t.nome)}
      <small class="mudo">${(t.horarios || []).map((h) => DIAS_CURTOS[h.dia]).join("/")} ${esc((t.horarios[0] || {}).inicio || "")}</small></label>`).join("")}</div>
    <p class="mudo pequeno">Pode matricular em mais de uma turma. Para assistir aula em outra turma só de vez em quando, não precisa matricular: na chamada, adicione como visitante.</p></fieldset>` : ""}
  <fieldset><legend>Alimentação</legend>
    <div class="chips" style="margin-bottom:14px">${RESTRICOES.map((r) => `<label class="check chip" style="padding:7px 12px"><input type="checkbox" name="restricoes" value="${r.id}" ${(a.restricoes || []).includes(r.id) ? "checked" : ""}> ${esc(r.nome)}</label>`).join("")}</div>
    <label class="campo"><span>Alergias e observações alimentares</span><input class="inp" name="alergias" maxlength="200" value="${esc(a.alergias)}" placeholder="Ex.: alergia a camarão, não gosta de peixe"></label>
  </fieldset>
  ${pode("financeiro") ? (() => { const m = a.mensalidade || {}, c = estado.config || {};
    return `<fieldset><legend>Mensalidade</legend><div class="grade-form">
      <label class="campo"><span>Valor mensal (R$)</span><input class="inp" type="number" name="mens_valor" step="0.01" min="0" value="${esc(m.valor ?? c.valorPadrao ?? "")}"></label>
      <label class="campo"><span>Dia do vencimento</span><input class="inp" type="number" name="mens_dia" min="1" max="28" value="${esc(m.dia ?? c.diaPadrao ?? 10)}"></label>
      <label class="campo"><span>Cobrar a partir de</span><input class="inp" type="month" name="mens_inicio" value="${esc(m.inicio || (a.matricula || hojeISO()).slice(0, 7))}"><small>Mês da primeira mensalidade</small></label>
      <label class="check" style="align-self:end;min-height:42px"><input type="checkbox" name="mens_isento" ${m.isento ? "checked" : ""}> Aluno isento (bolsista)</label>
    </div></fieldset>`; })() : ""}
  <fieldset><legend>Saúde</legend>
    <p class="mudo pequeno" style="margin-top:-6px">Informações declaradas pelo aluno. O sistema não diagnostica nem libera atividade física.</p>
    <div class="grade-form">
      <label class="campo"><span>Liberação médica para atividade física</span>${sel("liberacao", ["Sim", "Não"], s.liberacao)}</label>
      <label class="check" style="align-self:end;min-height:42px"><input type="checkbox" name="parq" ${s.parq ? "checked" : ""}> Respondeu SIM a alguma pergunta do PAR-Q</label>
      <label class="campo largo"><span>Doenças ou condições (pressão, coração, asma, diabetes…)</span><textarea class="inp" name="condicoes" rows="2" maxlength="400">${esc(s.condicoes)}</textarea></label>
      <label class="campo largo"><span>Lesões e cirurgias (local, quando, situação atual)</span><textarea class="inp" name="lesoes" rows="2" maxlength="400">${esc(s.lesoes)}</textarea></label>
      <label class="campo largo"><span>Medicação de uso contínuo</span><input class="inp" name="medicacao" maxlength="200" value="${esc(s.medicacao)}"></label>
    </div></fieldset>
  <fieldset><legend>Contato de emergência</legend><div class="grade-form">
    <label class="campo"><span>Nome</span><input class="inp" name="emerg_nome" maxlength="120" value="${esc(e.nome)}"></label>
    <label class="campo"><span>Parentesco</span><input class="inp" name="emerg_parentesco" maxlength="40" value="${esc(e.parentesco)}"></label>
    <label class="campo"><span>Telefone</span><input class="inp" name="emerg_telefone" inputmode="tel" maxlength="20" value="${esc(e.telefone)}"></label>
  </div></fieldset>
  <fieldset style="margin-bottom:0"><legend>Observações</legend>
    <textarea class="inp" name="obs" rows="3" maxlength="1000">${esc(a.obs)}</textarea></fieldset>
  <p class="erro-form" id="erro-aluno" role="alert" style="color:var(--verm);font-weight:600;margin:14px 0 0" hidden></p>`;
}
