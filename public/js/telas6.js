"use strict";
/* =========================================================================
   TELAS (parte 6): turmas, matrícula por turma, cronograma semanal e aula extra
   ========================================================================= */
const DIAS_SEMANA = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
const DIAS_CURTOS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const ORDEM_SEMANA = [1, 2, 3, 4, 5, 6, 0];   // começa na segunda
const TIPOS_EXTRA = ["Aula extra", "Reposição", "Aula particular"];

const turmaPorId = (id) => (estado.turmas || []).find((t) => t.id === id) || null;
const alunosDaTurma = (turmaId, soAtivos = true) => estado.alunos.filter((a) => (a.turmas || []).includes(turmaId) && (!soAtivos || emAtividade(a)));
const nomesTurmas = (a) => (a.turmas || []).map((id) => (turmaPorId(id) || {}).nome).filter(Boolean);

const isoLocal = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
/* data mais recente (hoje ou passada) que cai no dia da semana pedido */
function dataDoDiaSemana(dia) {
  const d = new Date(), diff = (d.getDay() - dia + 7) % 7;
  d.setDate(d.getDate() - diff);
  return isoLocal(d);
}
/* data do dia da semana dentro da semana atual (segunda a domingo) */
function dataNaSemana(dia) {
  const d = new Date();
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7) + ((dia + 6) % 7));
  return isoLocal(d);
}
function aulaRegistrada(turmaId, data, horario) {
  return estado.aulas.find((a) => a.turmaId === turmaId && a.data === data && (!horario || a.horario === horario)) || null;
}
function sessoesDoDia(dia) {
  return (estado.turmas || []).filter((t) => t.ativa !== false)
    .flatMap((t) => (t.horarios || []).filter((h) => h.dia === dia).map((h) => ({ turma: t, ...h })))
    .sort((a, b) => a.inicio.localeCompare(b.inicio));
}

/* ------------------------------------------------------------------ turmas */
function viewTurmas() {
  const lista = (estado.turmas || []).slice().sort((a, b) => (b.ativa !== false) - (a.ativa !== false) || a.nome.localeCompare(b.nome, "pt-BR"));
  const semTurma = estado.alunos.filter((a) => emAtividade(a) && !(a.turmas || []).length).length;
  return `
  <div class="topo"><div><h1>Turmas</h1><p>Cadastre as turmas com dias e horários, matricule os alunos e faça a chamada direto pelo cronograma.
    O aluno pode treinar como visitante em outra turma — inclusive duas vezes no mesmo dia.</p></div>
    <div class="acoes"><button class="btn" data-acao="ir" data-view="cronograma">${ic("cronometro")} Cronograma</button>
      ${pode("turmas") ? `<button class="btn prim" data-acao="novaTurma">${ic("mais")} Nova turma</button>` : ""}</div></div>
  ${semTurma ? `<div class="aviso info" style="margin-bottom:16px">${ic("info")}<div>${semTurma} aluno(s) ativo(s) ainda sem turma. Abra uma turma e use “Matricular alunos”.</div></div>` : ""}
  ${lista.length ? `<div class="turmas-grade">${lista.map((t) => { const alunos = alunosDaTurma(t.id);
    const lotada = t.capacidade && alunos.length >= t.capacidade;
    return `<article class="turma-card${t.ativa === false ? " inativa" : ""}" style="--cor:${esc(t.cor || "#1F4E9C")}">
      <header><h3>${esc(t.nome)}</h3>${t.ativa === false ? `<span class="pill">Inativa</span>` : t.nivel ? faixaHtml(t.nivel) : `<span class="pill">Todos os níveis</span>`}</header>
      <ul class="horarios">${(t.horarios || []).slice().sort((a, b) => ORDEM_SEMANA.indexOf(a.dia) - ORDEM_SEMANA.indexOf(b.dia) || a.inicio.localeCompare(b.inicio))
        .map((h) => `<li><b>${DIAS_CURTOS[h.dia]}</b> ${esc(h.inicio)}–${esc(h.fim)}</li>`).join("")}</ul>
      <p class="mudo pequeno" style="margin:8px 0">${esc([t.professor && `Prof. ${t.professor}`, t.local].filter(Boolean).join(" · ") || "Sem professor definido")}</p>
      <p style="margin:0 0 12px"><b class="${lotada ? "var-atencao" : ""}">${alunos.length}${t.capacidade ? ` / ${t.capacidade}` : ""}</b> aluno(s) matriculado(s)</p>
      <div class="acoes"><button class="btn mini prim" data-acao="abrirTurma" data-id="${esc(t.id)}">Abrir</button>
        <button class="btn mini" data-acao="chamadaTurmaHoje" data-id="${esc(t.id)}">${ic("chamada")} Chamada</button></div>
    </article>`; }).join("")}</div>`
  : `<div class="lista">${vazioHtml("Nenhuma turma cadastrada", " Crie as turmas do CT (ex.: Manhã, Noite, Kids, Competição) com dias e horários.",
      pode("turmas") ? `<button class="btn prim" data-acao="novaTurma">${ic("mais")} Nova turma</button>` : "")}</div>`}`;
}

function viewTurma() {
  const t = turmaPorId(estado.turmaId);
  if (!t) return `<div class="topo"><h1>Turma não encontrada</h1></div><button class="btn" data-acao="ir" data-view="turmas">${ic("esquerda")} Turmas</button>`;
  const alunos = alunosOrdenados(alunosDaTurma(t.id, false));
  const aulas = estado.aulas.filter((a) => a.turmaId === t.id).sort((x, y) => (y.data + y.horario).localeCompare(x.data + x.horario));
  const desde = isoMenosDias(30);
  return `
  <button class="btn fant mini" data-acao="ir" data-view="turmas" style="margin-bottom:12px">${ic("esquerda")} Turmas</button>
  <div class="topo"><div><h1>${esc(t.nome)}</h1>
      <p>${(t.horarios || []).map((h) => `${DIAS_SEMANA[h.dia]} ${h.inicio}–${h.fim}`).join(" · ")}${t.professor ? ` · Prof. ${esc(t.professor)}` : ""}</p></div>
    <div class="acoes"><button class="btn prim" data-acao="chamadaTurmaHoje" data-id="${esc(t.id)}">${ic("chamada")} Fazer chamada</button>
      ${pode("turmas") ? `<button class="btn" data-acao="matricularAlunos" data-id="${esc(t.id)}">${ic("mais")} Matricular alunos</button>
      <button class="btn" data-acao="editarTurma" data-id="${esc(t.id)}">${ic("editar")} Editar</button>` : ""}</div></div>
  <section class="placar acomp">
    <div><b>${alunos.filter((a) => emAtividade(a)).length}${t.capacidade ? `/${t.capacidade}` : ""}</b><span>Matriculados ativos</span></div>
    <div><b>${aulas.filter((a) => a.data >= desde).length}</b><span>Aulas nos últimos 30 dias</span></div>
    <div><b>${(() => { const ult = aulas.filter((a) => a.data >= desde); const p = ult.reduce((s, a) => s + Object.values(a.presencas || {}).filter((x) => x === "P").length, 0);
      return ult.length ? numBr(p / ult.length, 1) : "—"; })()}</b><span>Média de presentes por aula</span></div>
    <div><b>${aulas.length}</b><span>Aulas registradas</span></div>
  </section>
  <div class="duas secao">
    <section><h2 style="margin-bottom:12px">Alunos matriculados</h2>
      ${alunos.length ? `<ul class="lista">${alunos.map((a) => { const f = estatisticasPresenca(a.id, estado.aulas, desde);
        return `<li class="linha-chamada">${avatarHtml(a)}<span class="principal"><b>${esc(a.nome)}</b><span>${faixaHtml(a.nivel)}
          · ${f.pct != null ? `presença ${f.pct}%` : "sem chamadas recentes"}${a.status === "Inativo" ? " · inativo" : ""}</span></span>
          <span class="acoes"><button class="btn mini fant" data-acao="abrirAluno" data-id="${esc(a.id)}">Ficha</button>
          ${pode("turmas") ? `<button class="btn mini fant perigo" data-acao="desmatricular" data-id="${esc(a.id)}" data-t="${esc(t.id)}">Remover</button>` : ""}</span></li>`; }).join("")}</ul>`
      : `<div class="lista">${vazioHtml("Nenhum aluno matriculado", " Use “Matricular alunos”.")}</div>`}</section>
    <section><h2 style="margin-bottom:12px">Últimas aulas</h2>
      ${aulas.length ? `<ul class="lista">${aulas.slice(0, 12).map((x) => { const k = contarPresencas(x.presencas);
        const visitantes = Object.keys(x.presencas || {}).filter((id) => !alunos.some((a) => a.id === id)).length;
        return `<li><button class="linha" data-acao="abrirAulaNaChamada" data-id="${esc(x.id)}"><span class="principal"><b>${esc(rotuloAula(x))}</b>
          <span>${esc(x.tipo || "")}${visitantes ? ` · ${visitantes} visitante(s)` : ""}</span></span>
          <span class="pill ok">${k.P} pres.</span>${k.F ? `<span class="pill alerta">${k.F} faltas</span>` : ""}</button></li>`; }).join("")}</ul>`
      : `<div class="lista">${vazioHtml("Nenhuma aula registrada", " Faça a primeira chamada desta turma.")}</div>`}</section>
  </div>
  ${t.obs ? `<p class="mudo secao">${esc(t.obs)}</p>` : ""}
  ${pode("turmas") ? `<div class="acoes secao"><button class="btn perigo" data-acao="excluirTurma" data-id="${esc(t.id)}">${ic("lixo")} Excluir turma</button></div>` : ""}`;
}

function formTurmaHtml(t = {}) {
  const horarios = (t.horarios && t.horarios.length ? t.horarios : [{ dia: 1, inicio: "19:00", fim: "20:30" }]);
  const linhaHorario = (h, i) => `<div class="linha-horario" data-linha-horario>
    <select class="inp" name="h_dia" aria-label="Dia da semana">${ORDEM_SEMANA.map((d) => `<option value="${d}" ${h.dia === d ? "selected" : ""}>${DIAS_SEMANA[d]}</option>`).join("")}</select>
    <input class="inp" type="time" name="h_inicio" value="${esc(h.inicio)}" aria-label="Início" required>
    <span class="mudo">até</span><input class="inp" type="time" name="h_fim" value="${esc(h.fim)}" aria-label="Fim" required>
    <button type="button" class="btn mini fant perigo" data-acao="removerHorario" aria-label="Remover horário" ${i === 0 && horarios.length === 1 ? "" : ""}>${ic("x")}</button></div>`;
  return `<div class="grade-form">
    <label class="campo largo"><span>Nome da turma *</span><input class="inp" name="nome" required maxlength="60" value="${esc(t.nome)}" placeholder="Ex.: Noite — Iniciantes"></label>
    <label class="campo"><span>Nível indicado</span><select class="inp" name="nivel"><option value="0">Todos os níveis</option>
      ${NIVEIS.map((n) => `<option value="${n.id}" ${Number(t.nivel) === n.id ? "selected" : ""}>${esc(n.nome)}</option>`).join("")}</select></label>
    <label class="campo"><span>Professor</span><input class="inp" name="professor" maxlength="80" value="${esc(t.professor || (estado.usuario || {}).nome || "")}"></label>
    <label class="campo"><span>Capacidade (alunos)</span><input class="inp" type="number" name="capacidade" min="1" max="500" value="${esc(t.capacidade ?? "")}"></label>
    <label class="campo"><span>Tipo de aula padrão</span><select class="inp" name="tipo">${TIPOS_AULA.map((x) => `<option ${x === (t.tipo || "Técnico") ? "selected" : ""}>${x}</option>`).join("")}</select></label>
    <label class="campo"><span>Local / tatame</span><input class="inp" name="local" maxlength="60" value="${esc(t.local)}"></label>
    <label class="campo"><span>Cor no cronograma</span><input class="inp cor" type="color" name="cor" value="${esc(t.cor || "#1F4E9C")}"></label>
    <label class="check" style="align-self:end;min-height:42px"><input type="checkbox" name="ativa" ${t.ativa === false ? "" : "checked"}> Turma ativa</label>
  </div>
  <fieldset style="margin:22px 0 0"><legend>Dias e horários</legend>
    <div id="horarios">${horarios.map(linhaHorario).join("")}</div>
    <button type="button" class="btn mini" data-acao="adicionarHorario" style="margin-top:8px">${ic("mais")} Adicionar dia/horário</button></fieldset>
  <label class="campo" style="margin-top:16px"><span>Observações</span><input class="inp" name="obs" maxlength="300" value="${esc(t.obs)}"></label>
  <input type="hidden" name="id" value="${esc(t.id || "")}">`;
}

function formMatriculaHtml(t) {
  const outros = alunosOrdenados(estado.alunos.filter((a) => emAtividade(a)));
  return `<p class="mudo" style="margin-top:0">Marque os alunos da turma <b>${esc(t.nome)}</b>. Um aluno pode estar em mais de uma turma.</p>
  <label class="busca" style="max-width:none;margin-bottom:10px"><span class="sr-only">Filtrar</span>${ic("busca")}<input class="inp" type="search" placeholder="Filtrar alunos" data-filtro-local="matricula"></label>
  <div class="matricula-lista">${outros.map((a) => `<label class="check matricula-item" data-nome="${esc(a.nome.toLowerCase())}">
    <input type="checkbox" name="alunos" value="${esc(a.id)}" ${(a.turmas || []).includes(t.id) ? "checked" : ""}>
    <span>${esc(a.nome)}<small class="mudo"> · ${esc(nivelNome(a.nivel))}${nomesTurmas(a).filter((n) => n !== t.nome).length ? ` · também em ${esc(nomesTurmas(a).filter((n) => n !== t.nome).join(", "))}` : ""}</small></span></label>`).join("")}</div>
  <input type="hidden" name="turmaId" value="${esc(t.id)}">`;
}

/* ------------------------------------------------------------------ cronograma */
function viewCronograma() {
  const hoje = new Date().getDay();
  const total = (estado.turmas || []).filter((t) => t.ativa !== false).reduce((s, t) => s + (t.horarios || []).length, 0);
  return `
  <div class="topo"><div><h1>Cronograma</h1><p>Semana atual. Clique numa aula de hoje ou de dias anteriores para abrir a chamada. Para lançar aulas de semanas passadas, use a tela Chamada e escolha a data.</p></div>
    <div class="acoes"><button class="btn" data-acao="ir" data-view="turmas">Turmas</button>${pode("turmas") ? `<button class="btn prim" data-acao="novaTurma">${ic("mais")} Nova turma</button>` : ""}</div></div>
  ${total ? `<div class="cronograma">${ORDEM_SEMANA.map((dia) => { const sess = sessoesDoDia(dia), data = dataNaSemana(dia), futuro = data > hojeISO();
    return `<section class="dia${dia === hoje ? " hoje" : ""}${futuro ? " futuro" : ""}"><header><b>${DIAS_SEMANA[dia]}</b>${dia === hoje ? `<span class="pill ok">Hoje</span>` : `<small class="mudo">${fmtData(data).slice(0, 5)}</small>`}</header>
      ${sess.length ? sess.map((s) => { const feita = aulaRegistrada(s.turma.id, data, s.inicio); const k = feita ? contarPresencas(feita.presencas) : null;
        return `<button class="sessao" style="--cor:${esc(s.turma.cor || "#1F4E9C")}" data-acao="chamadaSessao" data-id="${esc(s.turma.id)}" data-data="${data}" data-inicio="${esc(s.inicio)}" ${futuro ? 'data-futuro="1"' : ""}>
          <b>${esc(s.inicio)}–${esc(s.fim)}</b><span>${esc(s.turma.nome)}</span>
          <small>${alunosDaTurma(s.turma.id).length} matric.${s.turma.professor ? ` · ${esc(s.turma.professor.split(" ")[0])}` : ""}</small>
          <small class="${feita ? "var-bom" : "mudo"}">${feita ? `✓ chamada feita (${k.P})` : futuro ? "em breve" : "chamada pendente"}</small></button>`; }).join("")
      : `<p class="mudo pequeno" style="margin:8px">Sem aulas</p>`}</section>`; }).join("")}</div>`
  : `<div class="lista">${vazioHtml("Nenhum horário cadastrado", " Cadastre turmas com dias e horários para montar o cronograma.",
      pode("turmas") ? `<button class="btn prim" data-acao="novaTurma">${ic("mais")} Nova turma</button>` : "")}</div>`}`;
}

function aulasDeHojeHtml() {
  const dia = new Date().getDay(), sess = sessoesDoDia(dia), data = hojeISO();
  if (!sess.length) return "";
  return `<section class="secao"><header style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:12px"><h2>Aulas de hoje</h2>
      <button class="btn fant mini" data-acao="ir" data-view="cronograma">Ver cronograma</button></header>
    <div class="hoje-grade">${sess.map((s) => { const feita = aulaRegistrada(s.turma.id, data, s.inicio);
      return `<button class="sessao" style="--cor:${esc(s.turma.cor || "#1F4E9C")}" data-acao="chamadaSessao" data-id="${esc(s.turma.id)}" data-data="${data}" data-inicio="${esc(s.inicio)}">
        <b>${esc(s.inicio)}–${esc(s.fim)}</b><span>${esc(s.turma.nome)}</span>
        <small class="${feita ? "var-bom" : ""}">${feita ? `✓ ${contarPresencas(feita.presencas).P} presentes` : "Fazer chamada ›"}</small></button>`; }).join("")}</div></section>`;
}

/* ------------------------------------------------------------------ aula extra */
function formAulaExtraHtml(a) {
  return `<p class="mudo" style="margin-top:0">Registra uma aula fora da grade só para <b>${esc(a.nome)}</b>. Conta no total de aulas, na frequência e na graduação.</p>
  <div class="grade-form">
    <label class="campo"><span>Tipo *</span><select class="inp" name="tipo">${TIPOS_EXTRA.map((x) => `<option>${x}</option>`).join("")}</select></label>
    <label class="campo"><span>Data *</span><input class="inp" type="date" name="data" value="${hojeISO()}" max="${hojeISO()}" required></label>
    <label class="campo"><span>Horário</span><input class="inp" type="time" name="horario" value="${horaAgora()}"></label>
    <label class="campo"><span>Turma (opcional)</span><select class="inp" name="turmaId"><option value="">Nenhuma</option>
      ${(estado.turmas || []).filter((t) => t.ativa !== false).map((t) => `<option value="${esc(t.id)}">${esc(t.nome)}</option>`).join("")}</select></label>
    <label class="campo largo"><span>O que foi trabalhado</span><input class="inp" name="obs" maxlength="200" placeholder="Ex.: reposição da aula de segunda, foco em chutes"></label>
  </div><input type="hidden" name="alunoId" value="${esc(a.id)}">`;
}
