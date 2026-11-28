"use strict";
/* =========================================================================
   TELAS (parte 3): chamada de presença, acompanhamento e evolução do aluno
   ========================================================================= */
const TIPOS_AULA = ["Técnico", "Condicionamento", "Sparring", "Clinch", "Saco e aparadores", "Graduação", "Misto", "Aula extra", "Reposição", "Aula particular"];

function horaAgora() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, "0")}:${String(Math.round(d.getMinutes() / 15) * 15 % 60).padStart(2, "0")}`;
}
function novaAula(extra = {}) {
  return Object.assign({ id: null, data: hojeISO(), horario: horaAgora(), turma: "", tipo: "Técnico", treinoId: "", obs: "", presencas: {} }, extra);
}
const statusHtml = (status, titulo) => `<span class="status ${status}">${esc(titulo)}</span>`;
const ICONE_MSG = { bom: "✓", atencao: "!", neutro: "•" };
function msgsHtml(msgs) {
  if (!msgs.length) return "";
  return `<ul class="msgs">${msgs.map((m) => `<li class="${m.tipo}"><i aria-hidden="true">${ICONE_MSG[m.tipo]}</i><span>${esc(m.texto)}</span></li>`).join("")}</ul>`;
}
function contarPresencas(p) {
  const v = Object.values(p || {});
  return { P: v.filter((s) => s === "P").length, F: v.filter((s) => s === "F").length, J: v.filter((s) => s === "J").length };
}
function rotuloAula(a) { return `${fmtData(a.data)}${a.horario ? " · " + a.horario : ""}`; }

/* ------------------------------------------------------------------ chamada */
function viewChamada() {
  const c = estado.chamada;
  if (!c.aula) c.aula = novaAula();
  const aula = c.aula;
  const termo = c.busca.trim().toLowerCase();
  const turmaSel = aula.turmaId ? turmaPorId(aula.turmaId) : null;
  const matric = turmaSel ? new Set(alunosDaTurma(turmaSel.id).map((a) => a.id)) : null;
  const naLista = alunosDaChamada();
  const termoVis = String(c.visitante || "").trim().toLowerCase();
  const sugestoes = turmaSel && termoVis ? alunosOrdenados(estado.alunos.filter((a) => emAtividade(a) && !naLista.includes(a) && a.nome.toLowerCase().includes(termoVis))).slice(0, 6) : [];
  const outraAulaHoje = (alunoId) => estado.aulas.some((x) => x.id !== aula.id && x.data === aula.data && (x.presencas || {})[alunoId] === "P");
  const alunos = alunosOrdenados(naLista)
    .filter((a) => (!c.nivel || Number(a.nivel) === c.nivel) && (!termo || [a.nome, a.apelido].some((v) => String(v || "").toLowerCase().includes(termo))));
  const n = contarPresencas(aula.presencas);
  const desde = isoMenosDias(30);
  const turmas = [...new Set(estado.aulas.map((x) => x.turma).filter(Boolean))].sort();
  const treinos = estado.treinos.slice().sort((x, y) => String(y.criadoEm).localeCompare(String(x.criadoEm))).slice(0, 30);
  const historico = estado.aulas.slice().sort((x, y) => (y.data + (y.horario || "")).localeCompare(x.data + (x.horario || ""))).slice(0, 40);
  return `
  <div class="topo"><div><h1>Chamada</h1><p>Marque quem veio na aula. A presença entra na frequência e na evolução de cada aluno.</p></div>
    <span class="acoes"><button class="btn prim" data-acao="chamadaFoto">${ic("camera")} Chamada por foto</button>
      <button class="btn" data-acao="novaChamada">${ic("mais")} Nova chamada</button></span></div>
  <div class="chamada-grid">
    <form class="painel" data-form="chamada" novalidate>
      <h2 style="margin-bottom:12px">${aula.id ? `Aula de ${esc(rotuloAula(aula))}` : "Nova aula"}</h2>
      ${(() => { const sess = sessoesDoDia(new Date().getDay()); return sess.length && !aula.id ? `<div class="campo" style="margin-bottom:16px"><span>Carregar turma de hoje</span>
        <div class="chips">${sess.map((x) => `<button type="button" class="chip" aria-pressed="${aula.turmaId === x.turma.id && aula.horario === x.inicio}" data-acao="chamadaSessao" data-id="${esc(x.turma.id)}" data-data="${hojeISO()}" data-inicio="${esc(x.inicio)}">${esc(x.inicio)} · ${esc(x.turma.nome)}</button>`).join("")}</div></div>` : ""; })()}
      <div class="grade-form">
        <label class="campo"><span>Data *</span><input class="inp" type="date" max="${hojeISO()}" data-chamada="data" value="${esc(aula.data)}" required></label>
        <label class="campo"><span>Horário</span><input class="inp" type="time" data-chamada="horario" value="${esc(aula.horario)}"></label>
        <label class="campo"><span>Turma</span><select class="inp" data-chamada-turma><option value="">Sem turma (todos os alunos ativos)</option>
          ${(estado.turmas || []).filter((t) => t.ativa !== false || t.id === aula.turmaId).map((t) => `<option value="${esc(t.id)}" ${t.id === aula.turmaId ? "selected" : ""}>${esc(t.nome)}</option>`).join("")}</select>
          ${!aula.turmaId && aula.turma ? `<small>Turma antiga: ${esc(aula.turma)}</small>` : ""}</label>
        <label class="campo"><span>Tipo de aula</span><select class="inp" data-chamada="tipo">${TIPOS_AULA.map((t) => `<option ${t === aula.tipo ? "selected" : ""}>${t}</option>`).join("")}</select></label>
        <label class="campo largo"><span>Treino aplicado</span><select class="inp" data-chamada="treinoId"><option value="">Nenhum treino salvo vinculado</option>
          ${treinos.map((t) => `<option value="${esc(t.id)}" ${t.id === aula.treinoId ? "selected" : ""}>${esc(t.titulo)} — ${esc(t.alunoNome || "Turma")} (${fmtData(t.criadoEm)})</option>`).join("")}</select></label>
        <label class="campo largo"><span>Observações da aula</span><input class="inp" maxlength="200" data-chamada="obs" value="${esc(aula.obs)}"></label>
      </div>

      <div class="barra-filtros" style="margin:22px 0 12px">
        <label class="busca"><span class="sr-only">Filtrar alunos</span>${ic("busca")}<input class="inp" type="search" placeholder="Filtrar alunos" value="${esc(c.busca)}" data-filtro="chamada.busca"></label>
        <div class="chips" role="group" aria-label="Nível"><button type="button" class="chip" aria-pressed="${!c.nivel}" data-acao="chamadaNivel" data-n="0">Todos</button>
          ${NIVEIS.map((x) => `<button type="button" class="chip" aria-pressed="${c.nivel === x.id}" data-acao="chamadaNivel" data-n="${x.id}">${esc(x.nome)}</button>`).join("")}</div>
      </div>
      ${turmaSel ? `<div class="visitante-box"><label class="busca" style="max-width:none"><span class="sr-only">Adicionar aluno de outra turma</span>${ic("mais")}
          <input class="inp" type="search" placeholder="Adicionar aluno de outra turma (visitante)…" value="${esc(c.visitante || "")}" data-filtro="chamada.visitante"></label>
        ${sugestoes.length ? `<div class="chips" style="margin-top:8px">${sugestoes.map((a) => `<button type="button" class="chip" data-acao="addVisitante" data-id="${esc(a.id)}">+ ${esc(a.nome)}
          <small class="mudo">${esc(nomesTurmas(a).join(", ") || "sem turma")}</small></button>`).join("")}</div>` : termoVis ? `<p class="mudo pequeno">Nenhum aluno encontrado.</p>` : ""}</div>` : ""}
      <div class="contador-chamada" aria-live="polite">
        <span><b>${n.P}</b> presentes</span><span><b>${n.F}</b> faltas</span><span><b>${n.J}</b> justificadas</span>
        <span class="acoes" style="margin-left:auto">
          <button type="button" class="btn mini" data-acao="todosPresentes">${ic("mais")} Marcar todos da lista como presentes</button>
          <button type="button" class="btn mini fant" data-acao="limparChamada">Limpar</button></span>
      </div>
      ${alunos.length ? `<ul class="lista">${alunos.map((a) => {
        const s = aula.presencas[a.id] || "";
        const f = estatisticasPresenca(a.id, estado.aulas.filter((x) => x.id !== aula.id), desde);
        return `<li class="linha-chamada">${avatarHtml(a)}<span class="principal"><b>${esc(a.nome)}</b>
            <span>${faixaHtml(a.nivel)} · ${f.pct != null ? `presença ${f.pct}% em 30 dias` : "sem chamadas recentes"}${(a.sparring || {}).liberado ? ` · <span class="pill ok">Sparring</span>` : ""}
              ${matric && !matric.has(a.id) ? `<span class="pill aviso-pill">Visitante${nomesTurmas(a).length ? ` · ${esc(nomesTurmas(a)[0])}` : ""}</span>` : ""}
              ${outraAulaHoje(a.id) ? `<span class="pill">2ª aula no dia</span>` : ""}</span></span>
          <span class="presenca" role="group" aria-label="Presença de ${esc(a.nome)}">
            ${["P", "F", "J"].map((k) => `<button type="button" data-acao="marcarPresenca" data-id="${esc(a.id)}" data-s="${k}" aria-pressed="${s === k}" title="${STATUS_PRESENCA[k]}">${k === "J" ? "Just." : STATUS_PRESENCA[k]}</button>`).join("")}
          </span></li>`; }).join("")}</ul>`
      : `<div class="lista">${estado.alunos.length ? vazioHtml("Nenhum aluno na lista", " Ajuste o filtro.")
        : vazioHtml("Nenhum aluno cadastrado", " Cadastre alunos para fazer a chamada.", `<button type="button" class="btn prim" data-acao="novoAluno">${ic("mais")} Cadastrar aluno</button>`)}</div>`}
      <div class="acoes" style="margin-top:18px">
        <button type="submit" class="btn prim">${ic("salvar")} ${aula.id ? "Salvar alterações" : "Salvar chamada"}</button>
        ${aula.id ? `<button type="button" class="btn perigo" data-acao="excluirAula" data-id="${esc(aula.id)}">${ic("lixo")} Excluir aula</button>` : ""}
      </div>
    </form>
    <aside>
      <h2 style="margin-bottom:12px">Aulas registradas</h2>
      ${historico.length ? `<ul class="lista">${historico.map((x) => { const k = contarPresencas(x.presencas);
        return `<li><button class="linha" data-acao="abrirAula" data-id="${esc(x.id)}" ${x.id === aula.id ? 'aria-current="true" style="background:var(--papel-2)"' : ""}>
          <span class="principal"><b>${esc(rotuloAula(x))}</b><span>${esc([x.turma, x.tipo].filter(Boolean).join(" · "))}</span></span>
          <span class="pill ok">${k.P} pres.</span>${k.F ? `<span class="pill alerta">${k.F} faltas</span>` : ""}</button></li>`; }).join("")}</ul>`
      : `<div class="lista">${vazioHtml("Nenhuma aula registrada", " Salve a primeira chamada para começar o histórico.")}</div>`}
    </aside>
  </div>`;
}

/* ------------------------------------------------------------------ acompanhamento geral */
function variacaoClasse(dif, objetivo) {
  if (dif == null || Math.abs(dif) < 0.5) return "";
  if (objetivo === "Emagrecimento") return dif < 0 ? "var-bom" : "var-atencao";
  if (objetivo === "Ganho de massa") return dif > 0 ? "var-bom" : "var-atencao";
  return "";
}
const sinal = (n, casas = 1) => (n > 0 ? "+" : n < 0 ? "−" : "") + numBr(Math.abs(n), casas);

function viewAcompanhamento() {
  const f = estado.filtroAcomp, termo = f.busca.trim().toLowerCase();
  const base = alunosOrdenados(estado.alunos.filter((a) => emAtividade(a))).map((a) => ({ a, r: analisarEvolucao(a, estado.aulas) }));
  const cont = { evoluindo: 0, estavel: 0, atencao: 0, "sem-dados": 0 };
  base.forEach((x) => cont[x.r.status]++);
  const lista = base.filter(({ a, r }) => (!f.status || r.status === f.status) && (!f.nivel || Number(a.nivel) === f.nivel) &&
    (!termo || String(a.nome).toLowerCase().includes(termo)));
  const card = (st, rotulo) => `<div><button data-acao="filtroAcompStatus" data-s="${f.status === st ? "" : st}" aria-pressed="${f.status === st}">
    <b>${cont[st]}</b><span>${rotulo}</span></button></div>`;
  return `
  <div class="topo"><div><h1>Acompanhamento</h1><p>Quem está evoluindo? Peso, cintura e % de gordura comparados desde a primeira avaliação, junto com a frequência dos últimos 30 dias.</p></div>
    <button class="btn" data-acao="ir" data-view="chamada">${ic("chamada")} Fazer chamada</button></div>
  <section class="placar acomp" aria-label="Resumo por situação">
    ${card("evoluindo", "Evoluindo")}${card("estavel", "Estáveis")}${card("atencao", "Precisam de atenção")}${card("sem-dados", "Sem dados suficientes")}
  </section>
  <div class="barra-filtros" style="margin-top:22px">
    <label class="busca"><span class="sr-only">Buscar aluno</span>${ic("busca")}<input class="inp" type="search" placeholder="Buscar aluno" value="${esc(f.busca)}" data-filtro="acomp.busca"></label>
    <div class="chips" role="group" aria-label="Nível"><button class="chip" aria-pressed="${!f.nivel}" data-acao="filtroAcompNivel" data-n="0">Todos</button>
      ${NIVEIS.map((n) => `<button class="chip" aria-pressed="${f.nivel === n.id}" data-acao="filtroAcompNivel" data-n="${n.id}">${esc(n.nome)}</button>`).join("")}</div>
    ${f.status ? `<button class="btn mini fant" data-acao="filtroAcompStatus" data-s="">Mostrar todas as situações</button>` : ""}
  </div>
  ${lista.length ? `<div class="tabela-wrap"><table class="tabela"><thead><tr><th>Aluno</th><th>Objetivo</th><th>Peso (início → atual)</th><th>Variação</th><th>Cintura</th><th>Presença 30 dias</th><th>Situação</th></tr></thead><tbody>
    ${lista.map(({ a, r }) => {
      const p = r.peso, c = r.cintura, fr = r.freq30;
      return `<tr data-acao="abrirEvolucao" data-id="${esc(a.id)}" tabindex="0">
        <td><div style="display:flex;gap:12px;align-items:center">${avatarHtml(a)}<span class="nome"><b>${esc(a.nome)}</b><span>${esc(nivelNome(a.nivel))}</span></span></div></td>
        <td>${esc(a.objetivo || "—")}</td>
        <td>${p ? `${numBr(p.de, 1)} → <b>${numBr(p.para, 1)} kg</b>` : r.pesoAtual ? `${numBr(r.pesoAtual, 1)} kg` : "—"}</td>
        <td class="${variacaoClasse(p && p.dif, a.objetivo)}">${p ? `${sinal(p.dif)} kg${p.pct != null ? ` (${sinal(p.pct)}%)` : ""}` : "—"}</td>
        <td class="${c && c.dif <= -1 ? "var-bom" : c && c.dif >= 1 && a.objetivo !== "Ganho de massa" ? "var-atencao" : ""}">${c ? `${sinal(c.dif)} cm` : "—"}</td>
        <td>${fr.pct != null ? `${fr.pct}% <span class="mudo pequeno">(${fr.presencas}/${fr.presencas + fr.faltas})</span>` : '<span class="mudo">—</span>'}</td>
        <td>${statusHtml(r.status, r.titulo)}</td></tr>`; }).join("")}
  </tbody></table></div>
  <p class="mudo pequeno">Verde: mudança na direção do objetivo do aluno. Vermelho: na direção contrária. Clique no aluno para ver a evolução completa.</p>`
  : `<div class="lista">${base.length ? vazioHtml("Nenhum aluno nesta seleção", " Ajuste os filtros.")
    : vazioHtml("Nenhum aluno ativo", " Cadastre alunos, registre avaliações e faça chamadas para acompanhar a evolução.")}</div>`}`;
}

/* ------------------------------------------------------------------ aba Evolução da ficha */
function graficoBarrasFreq(meses) {
  const W = 640, H = 190, pl = 34, pr = 10, pt = 22, pb = 28;
  const larg = (W - pl - pr) / meses.length;
  const y = (v) => pt + (1 - v / 100) * (H - pt - pb);
  return `<svg class="grafico" viewBox="0 0 ${W} ${H}" role="img" aria-label="Frequência mensal">
    ${[0, 50, 100].map((v) => `<line x1="${pl}" x2="${W - pr}" y1="${y(v)}" y2="${y(v)}" style="stroke:var(--linha)"/>
      <text x="${pl - 6}" y="${y(v) + 4}" text-anchor="end" font-size="11" style="fill:var(--tinta-3)">${v}%</text>`).join("")}
    ${meses.map((m, i) => { const x = pl + i * larg + larg * 0.2, w = larg * 0.6;
      const cor = m.pct == null ? "var(--linha)" : m.pct >= 75 ? "var(--verde)" : m.pct >= 60 ? "var(--ouro)" : "var(--verm)";
      const v = m.pct == null ? 0 : m.pct;
      return `${m.pct == null ? "" : `<rect x="${x}" y="${y(v)}" width="${w}" height="${Math.max(2, y(0) - y(v))}" rx="3" style="fill:${cor}"/>`}
        <text x="${x + w / 2}" y="${m.pct == null ? y(0) - 6 : y(v) - 6}" text-anchor="middle" font-size="12" font-weight="600" style="fill:var(--tinta)">${m.pct == null ? "—" : m.pct + "%"}</text>
        <text x="${x + w / 2}" y="${H - 8}" text-anchor="middle" font-size="11" style="fill:var(--tinta-3)">${m.rotulo}</text>`; }).join("")}
  </svg>`;
}

function linhaComparacao(nome, d, unidade, casas, objetivo, menorMelhor) {
  if (!d) return `<tr><td>${nome}</td><td colspan="3" class="mudo">Não medido nas duas avaliações</td></tr>`;
  let classe = "";
  if (Math.abs(d.dif) >= (unidade === "kg" ? 0.5 : 0.5)) {
    if (menorMelhor === true) classe = d.dif < 0 ? "var-bom" : "var-atencao";
    else if (menorMelhor === "objetivo") classe = variacaoClasse(d.dif, objetivo);
  }
  return `<tr><td>${nome}</td><td>${numBr(d.de, casas)} ${unidade}</td><td>${numBr(d.para, casas)} ${unidade}</td>
    <td class="${classe}">${sinal(d.dif, casas)} ${unidade}${d.pct != null && unidade === "kg" ? ` (${sinal(d.pct)}%)` : ""}</td></tr>`;
}

function abaEvolucao(a) {
  const r = analisarEvolucao(a, estado.aulas);
  const lista = r.avaliacoes;
  const comp = estado.compAval;
  if (comp.alunoId !== a.id || !lista.some((v) => v.id === comp.de) || !lista.some((v) => v.id === comp.para)) {
    Object.assign(comp, { alunoId: a.id, de: lista[0] ? lista[0].id : null, para: lista.length ? lista[lista.length - 1].id : null });
  }
  let de = lista.find((v) => v.id === comp.de), para = lista.find((v) => v.id === comp.para);
  if (de && para && String(de.data) > String(para.data)) [de, para] = [para, de];
  const cmp = de && para && de.id !== para.id ? compararAvaliacoes(de, para, a.altura) : null;
  const meses = frequenciaMensal(a.id, estado.aulas, 6);
  const ultimas = estado.aulas.filter((x) => (x.presencas || {})[a.id])
    .sort((x, y) => (y.data + (y.horario || "")).localeCompare(x.data + (x.horario || ""))).slice(0, 8);
  const opcoes = (sel) => lista.map((v) => `<option value="${esc(v.id)}" ${v.id === sel ? "selected" : ""}>${fmtData(v.data)}${v.peso ? ` — ${numBr(v.peso, 1)} kg` : ""}</option>`).join("");
  return `
  <section class="painel">
    <div style="display:flex;flex-wrap:wrap;gap:12px;align-items:center;justify-content:space-between">
      <h3>Situação: ${statusHtml(r.status, r.titulo)}</h3>
      <div class="acoes"><button class="btn mini" data-acao="abaAluno" data-aba="avaliacoes">${ic("mais")} Registrar avaliação</button>
        <button class="btn mini" data-acao="ir" data-view="chamada">${ic("chamada")} Fazer chamada</button></div></div>
    ${r.mensagens.length ? msgsHtml(r.mensagens) : `<p class="mudo" style="margin-bottom:0">Registre pelo menos duas avaliações e faça chamadas para ver a evolução.</p>`}
  </section>
  <section class="placar acomp secao" style="margin-top:16px" aria-label="Números da evolução">
    <div><b>${r.pesoAtual ? numBr(r.pesoAtual, 1) : "—"}</b><span>Peso atual (kg)${r.peso ? ` · <span class="${variacaoClasse(r.peso.dif, a.objetivo)}">${sinal(r.peso.dif)} kg</span>` : ""}</span></div>
    <div><b>${r.cintura ? sinal(r.cintura.dif) : "—"}</b><span>Cintura (cm) desde a 1ª medida</span></div>
    <div><b>${r.freq30.pct != null ? r.freq30.pct + "%" : "—"}</b><span>Presença 30 dias · ${r.freq30.presencas} aula(s)</span></div>
    <div><b>${r.freqTotal.presencas + (Number(a.aulasAnteriores) || 0)}</b><span>Aulas no total${a.aulasAnteriores ? ` (${a.aulasAnteriores} creditadas)` : ""}${r.sequencia ? ` · ${r.sequencia} seguidas` : ""}</span></div>
  </section>
  ${lista.length >= 2 ? `<section class="painel secao" style="margin-top:16px">
    <div style="display:flex;flex-wrap:wrap;gap:12px;align-items:end;justify-content:space-between;margin-bottom:12px">
      <h3>Comparar avaliações</h3>
      <div class="acoes"><label class="campo"><span>De</span><select class="inp" data-comp="de">${opcoes(comp.de)}</select></label>
        <label class="campo"><span>Para</span><select class="inp" data-comp="para">${opcoes(comp.para)}</select></label></div></div>
    ${cmp ? `<div class="tabela-wrap"><table class="tabela"><thead><tr><th>Medida</th><th>${fmtData(cmp.de)}</th><th>${fmtData(cmp.para)}</th><th>Diferença</th></tr></thead><tbody style="cursor:default">
      ${linhaComparacao("Peso", cmp.peso, "kg", 1, a.objetivo, "objetivo")}
      ${linhaComparacao("IMC", cmp.imc, "", 1, a.objetivo, null)}
      ${linhaComparacao("Cintura", cmp.cintura, "cm", 1, a.objetivo, a.objetivo === "Ganho de massa" ? null : true)}
      ${linhaComparacao("% de gordura", cmp.gordura, "%", 1, a.objetivo, true)}
    </tbody></table></div><p class="mudo pequeno" style="margin-bottom:0">Intervalo de ${cmp.dias} dia(s) entre as avaliações.</p>`
    : `<p class="mudo">Escolha duas avaliações diferentes.</p>`}
  </section>` : ""}
  ${graficoEvolucaoHtml(a)}
  <div class="duas secao">
    <section class="painel"><h3 style="margin-bottom:8px">Frequência por mês</h3>${graficoBarrasFreq(meses)}
      <p class="mudo pequeno" style="margin-bottom:0">Presenças ÷ (presenças + faltas). Faltas justificadas não entram na conta.</p></section>
    <section class="painel"><h3 style="margin-bottom:12px">Últimas aulas</h3>
      ${ultimas.length ? `<ul class="itens">${ultimas.map((x) => { const s = x.presencas[a.id];
        return `<li><span>${esc(rotuloAula(x))}${x.turma ? ` · ${esc(x.turma)}` : ""}</span><span class="pill ${s === "P" ? "ok" : s === "F" ? "alerta" : ""}">${STATUS_PRESENCA[s]}</span></li>`; }).join("")}</ul>`
      : `<p class="mudo" style="margin:0">Nenhuma chamada registrada para este aluno.</p>`}</section>
  </div>`;
}
