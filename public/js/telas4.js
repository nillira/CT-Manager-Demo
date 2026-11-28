"use strict";
/* =========================================================================
   TELAS (parte 4): graduações, relatórios e configurações
   ========================================================================= */
const prajiedHtml = (g, grande = false) => g
  ? `<span class="prajied${grande ? " grande" : ""}" style="--c:${esc(g.cor)};--p:${esc(g.ponta || g.cor)}" title="${esc(g.nome)}"></span>`
  : `<span class="prajied vazia" title="Sem graduação"></span>`;
const progressoDe = (a) => progressoGraduacao(a, estado.sistemaGrad, estado.aulas, golpesTodos(), hojeISO());
const barraHtml = (pct, cor = "var(--ouro)") => `<span class="barra-prog" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100"><i style="width:${clamp(pct, 0, 100)}%;background:${cor}"></i></span>`;

/* ------------------------------------------------------------------ graduações */
function viewGraduacoes() {
  const aba = estado.abaGrad;
  const abas = [["progressao", "Progressão dos alunos"], ["exames", "Exames realizados"], ["sistema", "Sistema de graduação"]];
  return `
  <div class="topo"><div><h1>Graduações</h1><p>Progressão calculada pelas aulas desde a última graduação, tempo mínimo e técnicas obrigatórias aprovadas. O sistema indica — a decisão de graduar é sempre do professor.</p></div></div>
  <div class="abas" role="tablist">${abas.map(([id, nome]) => `<button role="tab" aria-selected="${aba === id}" data-acao="abaGrad" data-aba="${id}">${nome}</button>`).join("")}</div>
  ${aba === "exames" ? listaExames() : aba === "sistema" ? sistemaGraduacaoHtml() : progressaoAlunos()}`;
}

function progressaoAlunos() {
  const f = estado.filtroGrad, termo = f.busca.trim().toLowerCase();
  const linhas = alunosOrdenados(estado.alunos.filter((a) => emAtividade(a))).map((a) => ({ a, p: progressoDe(a) }))
    .filter(({ a, p }) => (!f.prontos || p.requisitosOk) && (!termo || a.nome.toLowerCase().includes(termo)))
    .sort((x, y) => y.p.progresso - x.p.progresso);
  const prontos = estado.alunos.filter((a) => emAtividade(a) && progressoDe(a).requisitosOk).length;
  return `<div class="barra-filtros">
      <label class="busca"><span class="sr-only">Buscar aluno</span>${ic("busca")}<input class="inp" type="search" placeholder="Buscar aluno" value="${esc(f.busca)}" data-filtro="grad.busca"></label>
      <div class="chips"><button class="chip" aria-pressed="${!f.prontos}" data-acao="filtroGradProntos" data-v="0">Todos</button>
        <button class="chip" aria-pressed="${f.prontos}" data-acao="filtroGradProntos" data-v="1">Requisitos atingidos (${prontos})</button></div></div>
  ${linhas.length ? `<div class="tabela-wrap"><table class="tabela"><thead><tr><th>Aluno</th><th>Graduação atual</th><th>Próxima</th><th>Aulas</th><th>Tempo mín.</th><th>Habilidades</th><th>Progresso</th></tr></thead><tbody>
    ${linhas.map(({ a, p }) => `<tr data-acao="abrirGraduacaoAluno" data-id="${esc(a.id)}" tabindex="0">
      <td><span class="nome"><b>${esc(a.nome)}</b><span>${esc(nivelNome(a.nivel))}</span></span></td>
      <td><span class="grad-cel">${prajiedHtml(p.atual)}${esc(p.atual ? p.atual.nome.replace("Prajied ", "") : "—")}</span></td>
      <td>${p.proxima ? `<span class="grad-cel">${prajiedHtml(p.proxima)}${esc(p.proxima.nome.replace("Prajied ", ""))}</span>` : '<span class="mudo">Máxima</span>'}</td>
      <td>${p.proxima ? `${p.aulasFeitas}/${p.proxima.aulasMin}` : "—"}</td>
      <td>${p.proxima && p.proxima.mesesMin ? `${p.meses}/${p.proxima.mesesMin} meses` : "—"}</td>
      <td>${p.proxima ? `${p.aprovadas}/${p.tecnicas.length}` : "—"}</td>
      <td style="min-width:150px">${p.proxima ? `<span class="prog-cel">${barraHtml(p.progresso, p.requisitosOk ? "var(--verde)" : "var(--ouro)")}<b>${p.progresso}%</b></span>` : "—"}</td></tr>`).join("")}
  </tbody></table></div>
  <p class="mudo pequeno">Progresso: aulas 50% + habilidades dominadas 50% (com tempo mínimo configurado: 40/20/40). Clique no aluno para registrar exame.</p>`
  : `<div class="lista">${vazioHtml("Nenhum aluno nesta seleção", " Ajuste o filtro ou cadastre alunos.")}</div>`}`;
}

function listaExames() {
  const exames = estado.alunos.flatMap((a) => (a.exames || []).map((e) => ({ e, a }))).sort((x, y) => String(y.e.data).localeCompare(String(x.e.data)));
  if (!exames.length) return `<div class="lista">${vazioHtml("Nenhum exame registrado", " Registre exames pela ficha do aluno, na aba Graduação.")}</div>`;
  const cls = { "Aprovado": "ok", "Não aprovado": "alerta", "Reavaliar": "" };
  return `<div class="tabela-wrap"><table class="tabela"><thead><tr><th>Data</th><th>Aluno</th><th>Graduação avaliada</th><th>Resultado</th><th>Professor</th><th>Observações</th></tr></thead><tbody>
    ${exames.map(({ e, a }) => `<tr data-acao="abrirGraduacaoAluno" data-id="${esc(a.id)}" tabindex="0"><td>${fmtData(e.data)}</td><td>${esc(a.nome)}</td>
      <td>${esc(e.graduacaoNome)}</td><td><span class="pill ${cls[e.resultado] || ""}">${esc(e.resultado)}</span></td><td>${esc(e.professor || "—")}</td><td>${esc(e.obs || "")}</td></tr>`).join("")}
  </tbody></table></div>`;
}

function sistemaGraduacaoHtml() {
  const lista = ordenarSistema(estado.sistemaGrad);
  const editar = pode("graduacoes");
  const uso = (g) => estado.alunos.filter((a) => graduacaoDoAluno(a, estado.sistemaGrad).atual?.id === g.id).length;
  return `<div class="aviso info" style="margin-bottom:16px">${ic("info")}<div>O padrão Prajied/Khan é um ponto de partida. Ajuste nomes, cores, tempo mínimo, aulas mínimas e técnicas obrigatórias conforme a sua federação ou o regulamento do CT.</div></div>
  ${editar ? `<div class="acoes" style="margin-bottom:14px"><button class="btn prim" data-acao="novaGraduacao">${ic("mais")} Adicionar graduação</button>
    <button class="btn" data-acao="restaurarSistemaPadrao">Restaurar padrão Prajied</button></div>` : ""}
  <ul class="lista">${lista.map((g, i) => `<li class="linha" style="cursor:default">
    <b style="font:800 20px/1 var(--f-titulo);width:28px">${i + 1}</b>${prajiedHtml(g, true)}
    <span class="principal"><b>${esc(g.nome)}${g.khan ? ` <span class="mudo" style="font-weight:500">· ${esc(g.khan)}</span>` : ""}</b>
      <span>${i === 0 ? "Graduação inicial" : `${g.mesesMin} meses · ${g.aulasMin} aulas · ${(g.tecnicas || []).length} técnica(s) obrigatória(s)`} · ${uso(g)} aluno(s)</span></span>
    ${editar ? `<span class="acoes"><button class="btn mini fant" data-acao="moverGraduacao" data-id="${esc(g.id)}" data-d="-1" ${i === 0 ? "disabled" : ""} aria-label="Subir">▲</button>
      <button class="btn mini fant" data-acao="moverGraduacao" data-id="${esc(g.id)}" data-d="1" ${i === lista.length - 1 ? "disabled" : ""} aria-label="Descer">▼</button>
      <button class="btn mini" data-acao="editarGraduacao" data-id="${esc(g.id)}">${ic("editar")} Editar</button>
      <button class="btn mini perigo" data-acao="excluirGraduacao" data-id="${esc(g.id)}" aria-label="Excluir ${esc(g.nome)}">${ic("lixo")}</button></span>` : ""}</li>`).join("")}</ul>`;
}

function abaGraduacaoAluno(a) {
  const p = progressoDe(a);
  const exames = (a.exames || []).slice().sort((x, y) => String(y.data).localeCompare(String(x.data)));
  const editar = pode("alunos.editar");
  const comp = p.componentes || { aulas: 100, tempo: 100, tecnicas: 100 };
  return `
  <section class="painel">
    <div class="grad-topo">
      <div><span class="mudo pequeno">Graduação atual</span><div class="grad-cel grande">${prajiedHtml(p.atual, true)}<b>${esc(p.atual ? p.atual.nome : "Não definida")}</b></div>
        ${a.dataGraduacao ? `<span class="mudo pequeno">desde ${fmtData(a.dataGraduacao)}</span>` : ""}</div>
      ${p.proxima ? `<span class="seta-grad" aria-hidden="true">→</span><div><span class="mudo pequeno">Próxima</span><div class="grad-cel grande">${prajiedHtml(p.proxima, true)}<b>${esc(p.proxima.nome)}</b></div>
        ${p.proxima.khan ? `<span class="mudo pequeno">${esc(p.proxima.khan)}</span>` : ""}</div>` : ""}
      <div class="acoes" style="margin-left:auto">${editar ? `<button class="btn prim" data-acao="registrarExame" data-id="${esc(a.id)}">${ic("graduacoes")} Registrar exame</button>` : ""}
        <button class="btn" data-acao="fichaGraduacao" data-id="${esc(a.id)}">${ic("relatorios")} Ficha de exame</button></div>
    </div>
    ${p.proxima ? `<div class="prog-grande">${barraHtml(p.progresso, p.requisitosOk ? "var(--verde)" : "var(--ouro)")}<b>${p.progresso}%</b></div>
      <div class="componentes">
        <div><span>Aulas desde a graduação</span><b>${p.aulasFeitas} de ${p.proxima.aulasMin}</b>${barraHtml(comp.aulas)}</div>
        ${p.proxima.mesesMin ? `<div><span>Tempo</span><b>${p.meses} de ${p.proxima.mesesMin} meses</b>${barraHtml(comp.tempo)}</div>` : ""}
        <div><span>Habilidades dominadas</span><b>${p.aprovadas} de ${p.tecnicas.length}</b>${barraHtml(comp.tecnicas)}</div></div>
      <div class="aviso ${p.requisitosOk ? "info" : ""}" style="margin-top:14px;${p.requisitosOk ? "" : "border-color:var(--linha);background:var(--papel-2)"}">${ic(p.requisitosOk ? "graduacoes" : "info")}<div>${esc(p.mensagem)}</div></div>`
    : `<p class="mudo" style="margin-bottom:0">${esc(p.mensagem)}</p>`}
  </section>
  ${p.proxima && p.tecnicas.length ? `<section class="painel secao" style="margin-top:16px"><h3 style="margin-bottom:6px">Habilidades exigidas para ${esc(p.proxima.nome)}</h3>
    <p class="mudo pequeno" style="margin-top:0">Precisam estar como <b>Domina</b> no checklist. Avalie na aba <button class="btn fant mini" data-acao="abaAluno" data-aba="habilidades">Habilidades e sparring</button></p>
    <ul class="itens">${p.tecnicas.map((t) => `<li><span>${esc(t.nome)}</span><span class="pill ${t.nota === 3 ? "ok" : t.nota === 1 ? "alerta" : ""}">${t.nota ? NOTAS_HAB[t.nota] : "Não avaliada"}</span></li>`).join("")}</ul></section>` : ""}
  <section class="secao"><h3 style="margin-bottom:12px">Histórico de exames</h3>
    ${exames.length ? `<div class="tabela-wrap"><table class="tabela"><thead><tr><th>Data</th><th>Graduação avaliada</th><th>Resultado</th><th>Professor</th><th>Observações</th><th></th></tr></thead><tbody style="cursor:default">
      ${exames.map((e) => `<tr><td>${fmtData(e.data)}</td><td>${esc(e.graduacaoNome)}</td><td><span class="pill ${e.resultado === "Aprovado" ? "ok" : e.resultado === "Não aprovado" ? "alerta" : ""}">${esc(e.resultado)}</span></td>
        <td>${esc(e.professor || "—")}</td><td>${esc(e.obs || "")}</td>
        <td>${editar ? `<button class="btn fant mini perigo" data-acao="excluirExame" data-id="${esc(a.id)}" data-e="${esc(e.id)}" aria-label="Excluir exame">${ic("lixo")}</button>` : ""}</td></tr>`).join("")}
    </tbody></table></div>` : `<div class="lista">${vazioHtml("Nenhum exame registrado", " Quando o aluno fizer exame de graduação, registre aqui o resultado.")}</div>`}</section>`;
}

function formExameHtml(a) {
  const lista = ordenarSistema(estado.sistemaGrad), p = progressoDe(a);
  const alvo = (p.proxima || p.atual || lista[0] || {}).id;
  return `<p class="mudo" style="margin-top:0">${esc(a.nome)} — graduação atual: <b>${esc(p.atual ? p.atual.nome : "não definida")}</b>.
    Somente o resultado <b>Aprovado</b> atualiza a graduação do aluno.</p>
  <div class="grade-form">
    <label class="campo"><span>Data do exame *</span><input class="inp" type="date" name="data" max="${hojeISO()}" value="${hojeISO()}" required></label>
    <label class="campo"><span>Graduação avaliada *</span><select class="inp" name="graduacaoId">${lista.map((g) => `<option value="${esc(g.id)}" ${g.id === alvo ? "selected" : ""}>${esc(g.nome)}</option>`).join("")}</select></label>
    <label class="campo"><span>Resultado *</span><select class="inp" name="resultado">${RESULTADOS_EXAME.map((r) => `<option>${r}</option>`).join("")}</select></label>
    <label class="campo"><span>Professor responsável</span><input class="inp" name="professor" maxlength="80" value="${esc((estado.usuario || {}).nome || "")}"></label>
    <label class="campo largo"><span>Observações</span><textarea class="inp" name="obs" rows="3" maxlength="500"></textarea></label>
  </div><input type="hidden" name="alunoId" value="${esc(a.id)}">`;
}

function formGraduacaoHtml(g) {
  const tecs = new Set(g.tecnicas || []);
  const grupos = {};
  golpesTodos().forEach((x) => { (grupos[x.cat] = grupos[x.cat] || []).push(x); });
  return `<div class="grade-form">
    <label class="campo largo"><span>Nome *</span><input class="inp" name="nome" required maxlength="80" value="${esc(g.nome)}"></label>
    <label class="campo"><span>Khan / grau</span><input class="inp" name="khan" maxlength="30" value="${esc(g.khan)}"></label>
    <label class="campo"><span>Cor da faixa</span><input class="inp cor" type="color" name="cor" value="${esc(g.cor || "#FFFFFF")}"></label>
    <label class="check" style="align-self:end;min-height:42px"><input type="checkbox" name="temPonta" ${g.ponta ? "checked" : ""}> Tem ponta de outra cor</label>
    <label class="campo"><span>Cor da ponta</span><input class="inp cor" type="color" name="ponta" value="${esc(g.ponta || "#C8102E")}"></label>
    <label class="campo"><span>Tempo mínimo (meses)</span><input class="inp" type="number" name="mesesMin" min="0" max="120" value="${esc(g.mesesMin ?? 3)}"></label>
    <label class="campo"><span>Aulas mínimas</span><input class="inp" type="number" name="aulasMin" min="0" max="2000" value="${esc(g.aulasMin ?? 24)}"></label>
  </div>
  <fieldset style="margin:22px 0 0"><legend>Técnicas obrigatórias</legend>
    ${Object.entries(grupos).map(([cat, itens]) => `<h4 style="margin:12px 0 6px;font-size:14px;color:var(--tinta-2)">${esc(CATEGORIAS_GOLPE[cat] || cat)}</h4>
      <div class="chips">${itens.map((x) => `<label class="check chip" style="padding:6px 12px"><input type="checkbox" name="tecnicas" value="${esc(x.id)}" ${tecs.has(x.id) ? "checked" : ""}> ${esc(x.nome)}</label>`).join("")}</div>`).join("")}
  </fieldset><input type="hidden" name="id" value="${esc(g.id || "")}">`;
}

/* ------------------------------------------------------------------ relatórios */
function viewRelatorios() {
  const r = estado.rel;
  if (!r.mes) r.mes = hojeISO().slice(0, 7);
  const opcoesAluno = alunosOrdenados().map((a) => `<option value="${esc(a.id)}" ${a.id === r.alunoId ? "selected" : ""}>${esc(a.nome)}${a.status === "Inativo" ? " (inativo)" : ""}</option>`).join("");
  const turmas = [...new Set(estado.aulas.map((x) => x.turma).filter(Boolean))].sort();
  const cartao = (titulo, texto, conteudo) => `<section class="painel rel-card"><h2>${titulo}</h2><p class="mudo">${texto}</p>${conteudo}</section>`;
  return `
  <div class="topo"><div><h1>Relatórios</h1><p>Os relatórios abrem prontos para imprimir. Para gerar PDF, escolha <b>Salvar como PDF</b> na janela de impressão.</p></div></div>
  <label class="campo" style="max-width:420px;margin-bottom:18px"><span>Aluno</span><select class="inp" data-rel="alunoId"><option value="">Selecione o aluno</option>${opcoesAluno}</select></label>
  <div class="rel-grade">
    ${cartao("Relatório completo do aluno", "Dados, saúde declarada, evolução de peso e medidas com gráfico, frequência, graduação e campos de assinatura.",
      `<div class="acoes"><button class="btn prim" data-acao="relatorioAluno" ${r.alunoId ? "" : "disabled"}>${ic("imprimir")} Abrir / PDF</button>
        <button class="btn" data-acao="relatorioAlunoBaixar" ${r.alunoId ? "" : "disabled"}>${ic("baixar")} Baixar</button></div>`)}
    ${cartao("Ficha de exame de graduação", "Graduação atual e pretendida, requisitos, técnicas obrigatórias para conferência e resultado com assinaturas.",
      `<div class="acoes"><button class="btn prim" data-acao="fichaGraduacao" ${r.alunoId ? "" : "disabled"}>${ic("imprimir")} Abrir / PDF</button></div>`)}
    ${cartao("Frequência mensal", "Grade de presença de todos os alunos nas aulas do mês, com total e porcentagem.",
      `<div class="grade-form" style="margin-bottom:14px"><label class="campo"><span>Mês</span><input class="inp" type="month" data-rel="mes" value="${esc(r.mes)}" max="${hojeISO().slice(0, 7)}"></label>
        <label class="campo"><span>Turma</span><select class="inp" data-rel="turma"><option value="">Todas</option>${turmas.map((t) => `<option ${t === r.turma ? "selected" : ""}>${esc(t)}</option>`).join("")}</select></label></div>
       <div class="acoes"><button class="btn prim" data-acao="relatorioFrequencia">${ic("imprimir")} Abrir / PDF</button></div>`)}
    ${cartao("Acompanhamento geral", "Todos os alunos ativos: situação, peso inicial e atual, variação, cintura e presença dos últimos 30 dias.",
      `<div class="acoes"><button class="btn prim" data-acao="relatorioAcompanhamento">${ic("imprimir")} Abrir / PDF</button></div>`)}
    ${cartao("Planilhas para Excel", "Exporta os dados em CSV, que abre direto no Excel com acentuação correta.",
      `<div class="acoes"><a class="btn" href="/api/exportar/alunos.csv">${ic("baixar")} Alunos</a><a class="btn" href="/api/exportar/avaliacoes.csv">${ic("baixar")} Avaliações</a>
        <a class="btn" href="/api/exportar/presencas.csv">${ic("baixar")} Presenças</a></div>`)}
  </div>`;
}

const CSS_DOC = `:root{--linha:#D8DDE4;--tinta:#131A2A;--tinta-2:#566174;--tinta-3:#8792A3;--papel:#fff;--verm:#C8102E;--azul:#1F4E9C;--verde:#1E7F4F;--ouro:#F2B705}
*{box-sizing:border-box}body{font:13px/1.45 "Segoe UI",system-ui,Arial,sans-serif;color:#131A2A;margin:0;padding:24px}
@page{size:A4;margin:14mm}@media print{body{padding:0}.quebra{break-before:page}}
.cab{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:4px solid #F2B705;padding-bottom:8px;margin-bottom:16px}
.cab b{font-size:15px;letter-spacing:.04em}.cab small{color:#566174}
h1{font-size:24px;margin:0 0 4px;text-transform:uppercase}h2{font-size:14px;text-transform:uppercase;color:#1F4E9C;margin:20px 0 8px;border-left:4px solid #F2B705;padding-left:8px}
table{width:100%;border-collapse:collapse;margin:4px 0 8px}th,td{border-bottom:1px solid #D8DDE4;padding:5px 6px;text-align:left;vertical-align:top}th{background:#F3F5F8;font-size:11px;color:#566174}
.kv{display:grid;grid-template-columns:repeat(3,1fr);gap:6px 18px}.kv div span{display:block;font-size:10.5px;color:#566174}
.alerta{border:1.5px solid #C8102E;background:#FDF1F3;padding:8px 10px;border-radius:6px;margin:8px 0}
.ok{color:#1E7F4F;font-weight:600}.ruim{color:#C8102E;font-weight:600}.mudo{color:#566174}
.faixa{display:inline-block;width:42px;height:11px;border-radius:2px;border:1px solid #999;vertical-align:middle;margin-right:6px}
.linhas div{border-bottom:1px solid #999;height:26px}.assin{display:grid;grid-template-columns:1fr 1fr;gap:40px;margin-top:46px;text-align:center}
.assin div{border-top:1px solid #131A2A;padding-top:4px}.caixas span{margin-right:26px;font-size:14px}
.grade td,.grade th{text-align:center;padding:4px 2px;font-size:11px}.grade td:first-child,.grade th:first-child{text-align:left}
.rod{margin-top:24px;font-size:10px;color:#8792A3;text-align:center}svg{max-width:100%;height:auto}`;

function documento(titulo, corpo, paisagem = false) {
  const c = estado.config;
  return `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>${esc(titulo)}</title><style>${CSS_DOC}${paisagem ? "@page{size:A4 landscape}" : ""}</style></head><body>
  <div class="cab"><div><b>${esc(c.nomeCt)}</b><br><small>${esc([c.cidade, c.telefone].filter(Boolean).join(" · "))}</small></div><small>Emitido em ${fmtData(hojeISO())}</small></div>
  ${corpo}<div class="rod">${esc(c.nomeCt)} · Muay Thai • Disciplina • Técnica • Evolução</div></body></html>`;
}
const kv = (pares) => `<div class="kv">${pares.map(([k, v]) => `<div><span>${esc(k)}</span>${v === null || v === undefined || v === "" ? "—" : esc(v)}</div>`).join("")}</div>`;
const faixaDoc = (g) => g ? `<span class="faixa" style="background:linear-gradient(90deg,${g.cor} 0 70%,${g.ponta || g.cor} 70%)"></span>${esc(g.nome)}` : "Não definida";
const assinaturas = (a, b) => `<div class="assin"><div>${a}</div><div>${b}</div></div><p class="mudo" style="margin-top:14px">Data: ____/____/________</p>`;

function relatorioAlunoDoc(a) {
  const r = analisarEvolucao(a, estado.aulas), p = progressoDe(a), s = a.saude || {}, e = a.emergencia || {};
  const imc = calcularImc(r.pesoAtual, a.altura), saude = alertasSaude(a);
  const meses = frequenciaMensal(a.id, estado.aulas, 6);
  const peso = r.avaliacoes.filter((v) => v.peso).map((v) => ({ d: v.data, v: Number(v.peso) }));
  const corpo = `
  <h1>Relatório do aluno</h1><p class="mudo" style="margin:0 0 6px">${esc(a.nome)}${a.apelido ? ` (${esc(a.apelido)})` : ""}</p>
  <h2>Identificação</h2>${kv([["Nível", nivelNome(a.nivel)], ["Situação", a.status || "Ativo"], ["Matrícula", a.matricula ? fmtData(a.matricula) : ""],
    ["Nascimento", a.nascimento ? `${fmtData(a.nascimento)} (${idadeDe(a.nascimento)} anos)` : ""], ["Sexo", a.sexo], ["Telefone", a.telefone],
    ["Objetivo", a.objetivo], ["Treinos por semana", a.treinosSemana], ["Contato de emergência", [e.nome, e.parentesco, e.telefone].filter(Boolean).join(" · ")]])}
  <h2>Saúde (informações declaradas)</h2>
  ${saude.length ? `<div class="alerta"><b>Atenção:</b> estas informações devem ser analisadas por profissional habilitado. O sistema não faz diagnóstico.<ul style="margin:4px 0 0">${saude.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>` : `<p class="mudo">Nenhuma condição, lesão ou resposta positiva no PAR-Q declarada.</p>`}
  ${kv([["Liberação médica", s.liberacao || "Não informado"], ["Restrições alimentares", (a.restricoes || []).map((x) => (RESTRICOES.find((y) => y.id === x) || {}).nome).filter(Boolean).join(", ")], ["Alergias", a.alergias]])}
  <h2>Evolução — ${esc(r.titulo)}</h2>
  ${r.mensagens.length ? `<ul>${r.mensagens.map((m) => `<li class="${m.tipo === "bom" ? "ok" : m.tipo === "atencao" ? "ruim" : ""}">${esc(m.texto)}</li>`).join("")}</ul>` : ""}
  ${kv([["Peso atual", r.pesoAtual ? `${numBr(r.pesoAtual, 1)} kg` : ""], ["Altura", a.altura ? `${numBr(alturaMetros(a.altura), 2)} m` : ""], ["IMC", imc ? `${numBr(imc, 1)} — ${classificarImc(imc)}` : ""]])}
  ${peso.length >= 2 ? `<div style="max-width:620px;margin-top:8px">${graficoLinha(peso, "kg", "#C8102E")}</div>` : ""}
  ${r.avaliacoes.length ? `<table><thead><tr><th>Data</th><th>Peso</th><th>IMC</th><th>Cintura</th><th>% gordura</th><th>Observações</th></tr></thead><tbody>
    ${r.avaliacoes.map((v) => `<tr><td>${fmtData(v.data)}</td><td>${v.peso ? numBr(v.peso, 1) + " kg" : "—"}</td><td>${v.peso && a.altura ? numBr(calcularImc(v.peso, a.altura), 1) : "—"}</td>
      <td>${v.cintura ? numBr(v.cintura, 1) + " cm" : "—"}</td><td>${v.gordura ? numBr(v.gordura, 1) + "%" : "—"}</td><td>${esc(v.obs || "")}</td></tr>`).join("")}</tbody></table>` : `<p class="mudo">Nenhuma avaliação registrada.</p>`}
  <h2>Frequência</h2>
  ${kv([["Presença (30 dias)", r.freq30.pct != null ? `${r.freq30.pct}% (${r.freq30.presencas} aulas)` : "Sem registros"], ["Aulas no total", r.freqTotal.presencas],
    ["Faltas no total", `${r.freqTotal.faltas} (+${r.freqTotal.justificadas} justificadas)`]])}
  <table><thead><tr>${meses.map((m) => `<th>${m.rotulo}</th>`).join("")}</tr></thead><tbody><tr>${meses.map((m) => `<td>${m.pct != null ? `${m.pct}% (${m.presencas})` : "—"}</td>`).join("")}</tr></tbody></table>
  <h2>Graduação</h2>
  ${kv([["Atual", ""], ["Desde", a.dataGraduacao ? fmtData(a.dataGraduacao) : ""], ["Próxima", p.proxima ? p.proxima.nome : "Graduação máxima"]]).replace("<div><span>Atual</span>—</div>", `<div><span>Atual</span>${faixaDoc(p.atual)}</div>`)}
  ${p.proxima ? `<p>Progresso estimado: <b>${p.progresso}%</b> — aulas ${p.aulasFeitas}/${p.proxima.aulasMin}, tempo ${p.meses}/${p.proxima.mesesMin} meses, técnicas ${p.aprovadas}/${p.tecnicas.length}. ${esc(p.mensagem)}</p>` : ""}
  ${(a.exames || []).length ? `<table><thead><tr><th>Data</th><th>Graduação avaliada</th><th>Resultado</th><th>Professor</th></tr></thead><tbody>
    ${a.exames.map((x) => `<tr><td>${fmtData(x.data)}</td><td>${esc(x.graduacaoNome)}</td><td>${esc(x.resultado)}</td><td>${esc(x.professor || "")}</td></tr>`).join("")}</tbody></table>` : ""}
  <h2>Observações do professor</h2>${a.obs ? `<p style="white-space:pre-wrap">${esc(a.obs)}</p>` : ""}<div class="linhas">${"<div></div>".repeat(5)}</div>
  ${assinaturas("Professor / Instrutor", "Aluno ou responsável")}`;
  return documento(`Relatório — ${a.nome}`, corpo);
}

function fichaGraduacaoDoc(a) {
  const p = progressoDe(a);
  const st = (ok) => ok ? '<span class="ok">Atingido</span>' : '<span class="ruim">Em andamento</span>';
  const corpo = `<h1>Ficha de exame de graduação</h1><p class="mudo" style="margin:0">${esc(a.nome)} · ${esc(nivelNome(a.nivel))}</p>
  <h2>Graduação</h2>${kv([["Atual", ""], ["Pretendida", ""], ["Última graduação", a.dataGraduacao ? fmtData(a.dataGraduacao) : ""]])
    .replace("<div><span>Atual</span>—</div>", `<div><span>Atual</span>${faixaDoc(p.atual)}</div>`)
    .replace("<div><span>Pretendida</span>—</div>", `<div><span>Pretendida</span>${faixaDoc(p.proxima)}</div>`)}
  ${p.proxima ? `<h2>Requisitos mínimos</h2><table><thead><tr><th>Requisito</th><th>Exigido</th><th>Aluno</th><th>Situação</th></tr></thead><tbody>
    <tr><td>Aulas desde a última graduação</td><td>${p.proxima.aulasMin}</td><td>${p.aulasFeitas}</td><td>${st(p.aulasFeitas >= p.proxima.aulasMin)}</td></tr>
    ${p.proxima.mesesMin ? `<tr><td>Tempo mínimo</td><td>${p.proxima.mesesMin} meses</td><td>${p.meses} meses</td><td>${st(p.meses >= p.proxima.mesesMin)}</td></tr>` : ""}
    <tr><td>Habilidades exigidas dominadas (checklist)</td><td>${p.tecnicas.length}</td><td>${p.aprovadas}</td><td>${st(p.aprovadas >= p.tecnicas.length)}</td></tr></tbody></table>
  <h2>Técnicas — conferência no exame</h2>
  <table><thead><tr><th>Técnica</th><th>No treino</th><th>Executou no exame</th><th>Observação</th></tr></thead><tbody>
    ${p.tecnicas.map((t) => `<tr><td>${esc(t.nome)}</td><td>${t.nota ? NOTAS_HAB[t.nota] : "Não avaliada"}</td><td>[ &nbsp; ] Sim &nbsp; [ &nbsp; ] Não</td><td style="width:35%"></td></tr>`).join("") || `<tr><td colspan="4" class="mudo">Nenhuma técnica obrigatória cadastrada para esta graduação.</td></tr>`}</tbody></table>
  <p class="mudo">${esc(p.mensagem)} Os indicadores são referência — a aprovação é decisão do professor responsável.</p>` : `<p>${esc(p.mensagem)}</p>`}
  <h2>Observações do examinador</h2><div class="linhas">${"<div></div>".repeat(4)}</div>
  <h2>Resultado</h2><p class="caixas"><span>[ &nbsp; ] Aprovado</span><span>[ &nbsp; ] Reavaliar</span><span>[ &nbsp; ] Não aprovado</span></p>
  ${assinaturas("Professor responsável", "Aluno")}`;
  return documento(`Ficha de graduação — ${a.nome}`, corpo);
}

function frequenciaMensalDoc(mes, turma) {
  const aulas = estado.aulas.filter((x) => String(x.data).startsWith(mes) && (!turma || x.turma === turma))
    .sort((x, y) => (x.data + (x.horario || "")).localeCompare(y.data + (y.horario || "")));
  const ids = new Set(aulas.flatMap((x) => Object.keys(x.presencas || {})));
  const alunos = alunosOrdenados(estado.alunos.filter((a) => ids.has(a.id) || (emAtividade(a) && !turma)));
  const [ano, m] = mes.split("-");
  const titulo = `Frequência — ${MESES_CURTOS[Number(m) - 1]}/${ano}${turma ? ` · ${turma}` : ""}`;
  const corpo = `<h1>${esc(titulo)}</h1><p class="mudo">${aulas.length} aula(s) no período. P = presente · F = falta · J = falta justificada.</p>
  ${aulas.length ? `<table class="grade"><thead><tr><th>Aluno</th>${aulas.map((x) => `<th>${x.data.slice(8, 10)}</th>`).join("")}<th>P</th><th>F</th><th>%</th></tr></thead><tbody>
    ${alunos.map((a) => { let P = 0, F = 0;
      const cels = aulas.map((x) => { const s = (x.presencas || {})[a.id] || ""; if (s === "P") P++; if (s === "F") F++; return `<td>${s || "·"}</td>`; }).join("");
      return `<tr><td>${esc(a.nome)}</td>${cels}<td><b>${P}</b></td><td>${F}</td><td>${P + F ? Math.round((P * 100) / (P + F)) + "%" : "—"}</td></tr>`; }).join("")}
  </tbody></table>` : `<p>Nenhuma aula registrada neste mês.</p>`}`;
  return documento(titulo, corpo, true);
}

function acompanhamentoDoc() {
  const linhas = alunosOrdenados(estado.alunos.filter((a) => emAtividade(a))).map((a) => ({ a, r: analisarEvolucao(a, estado.aulas) }));
  const corpo = `<h1>Acompanhamento geral</h1><p class="mudo">${linhas.length} aluno(s) ativo(s). Variação comparando a primeira e a última avaliação.</p>
  <table><thead><tr><th>Aluno</th><th>Objetivo</th><th>Peso inicial → atual</th><th>Variação</th><th>Cintura</th><th>Presença 30 dias</th><th>Situação</th></tr></thead><tbody>
  ${linhas.map(({ a, r }) => `<tr><td>${esc(a.nome)}</td><td>${esc(a.objetivo || "—")}</td>
    <td>${r.peso ? `${numBr(r.peso.de, 1)} → ${numBr(r.peso.para, 1)} kg` : r.pesoAtual ? `${numBr(r.pesoAtual, 1)} kg` : "—"}</td>
    <td class="${variacaoClasse(r.peso && r.peso.dif, a.objetivo) === "var-bom" ? "ok" : variacaoClasse(r.peso && r.peso.dif, a.objetivo) === "var-atencao" ? "ruim" : ""}">${r.peso ? `${sinal(r.peso.dif)} kg` : "—"}</td>
    <td>${r.cintura ? `${sinal(r.cintura.dif)} cm` : "—"}</td><td>${r.freq30.pct != null ? r.freq30.pct + "%" : "—"}</td><td>${esc(r.titulo)}</td></tr>`).join("")}
  </tbody></table>`;
  return documento("Acompanhamento geral", corpo, true);
}

/* ------------------------------------------------------------------ configurações */
function viewConfiguracoes() {
  const cfg = estado.config, u = estado.usuario || {};
  let tema = "auto"; try { tema = localStorage.getItem("pfc-tema") || "auto"; } catch (e) { /* ok */ }
  if (pode("usuarios") && estado.usuarios === null) { estado.usuarios = []; carregarUsuarios(); }
  return `
  <div class="topo"><div><h1>Configurações</h1><p>Dados do CT, sua conta, usuários, cópias de segurança e registro de atividades.</p></div></div>
  ${pode("config") ? `<form class="painel" data-form="config" novalidate><h2 style="margin-bottom:16px">Dados do CT</h2>
    <div class="grade-form">
      <label class="campo"><span>Nome do CT *</span><input class="inp" name="nomeCt" required maxlength="60" value="${esc(cfg.nomeCt)}"></label>
      <label class="campo"><span>Cidade</span><input class="inp" name="cidade" maxlength="60" value="${esc(cfg.cidade)}"></label>
      <label class="campo"><span>Telefone / WhatsApp</span><input class="inp" name="telefone" maxlength="20" value="${esc(cfg.telefone)}"></label>
      <label class="campo largo"><span>Endereço</span><input class="inp" name="endereco" maxlength="120" value="${esc(cfg.endereco)}"></label>
      <label class="campo"><span>Chave Pix (vai na mensagem de cobrança)</span><input class="inp" name="chavePix" maxlength="80" value="${esc(cfg.chavePix)}"></label>
      <label class="campo"><span>Mensalidade padrão (R$)</span><input class="inp" type="number" step="0.01" min="0" name="valorPadrao" value="${esc(cfg.valorPadrao ?? "")}"></label>
      <label class="campo"><span>Dia de vencimento padrão</span><input class="inp" type="number" min="1" max="28" name="diaPadrao" value="${esc(cfg.diaPadrao ?? "")}"></label>
    </div><div class="acoes" style="margin-top:18px"><button class="btn prim" type="submit">${ic("salvar")} Salvar dados do CT</button></div></form>` : ""}
  <div class="duas secao">
    <section class="painel"><h2 style="margin-bottom:12px">Minha conta</h2>
      <p style="margin-top:0"><b>${esc(u.nome)}</b> · ${esc(u.login)} · ${esc(u.perfil)}</p>
      <div class="acoes"><button class="btn" data-acao="minhaSenha">Alterar minha senha</button><button class="btn" data-acao="sair">${ic("sair")} Sair</button></div></section>
    <section class="painel"><h2 style="margin-bottom:12px">Aparência</h2>
      <div class="chips" role="group" aria-label="Tema">${[["auto", "Automático"], ["light", "Claro"], ["dark", "Escuro"]].map(([v, t]) =>
        `<button class="chip" aria-pressed="${tema === v}" data-acao="tema" data-t="${v}">${t}</button>`).join("")}</div></section>
  </div>
  ${pode("usuarios") ? `<section class="painel secao" style="margin-top:22px"><div style="display:flex;justify-content:space-between;align-items:baseline;gap:12px;margin-bottom:12px">
      <h2>Usuários</h2><button class="btn prim mini" data-acao="novoUsuario">${ic("mais")} Novo usuário</button></div>
    <p class="mudo pequeno" style="margin-top:0">Cada pessoa da equipe tem um perfil (Administrador, Professor, Instrutor ou Recepção) e você pode liberar ou tirar permissões individualmente em “Editar”.
      As contas dos alunos ficam na ficha de cada aluno.</p>
    ${(estado.usuarios || []).length ? `<div class="tabela-wrap"><table class="tabela"><thead><tr><th>Nome</th><th>Login</th><th>Perfil</th><th>Situação</th><th>Último acesso</th><th></th></tr></thead><tbody style="cursor:default">
      ${estado.usuarios.map((x) => `<tr><td>${esc(x.nome)}${x.extras && (x.extras.mais.length || x.extras.menos.length) ? ` <span class="pill" title="Permissões ajustadas: +${x.extras.mais.length} / −${x.extras.menos.length}">personalizado</span>` : ""}</td><td>${esc(x.login)}</td><td>${esc(x.perfil)}</td>
        <td><span class="pill ${x.ativo ? "ok" : ""}">${x.ativo ? "Ativo" : "Desativado"}</span>${x.sessoes ? ` <span class="mudo pequeno">${x.sessoes} sessão(ões)</span>` : ""}</td><td>${x.ultimoLogin ? fmtData(x.ultimoLogin) : "Nunca"}</td>
        <td><span class="acoes"><button class="btn mini" data-acao="editarUsuario" data-id="${x.id}">${ic("editar")} Editar</button>
          <button class="btn mini" data-acao="senhaUsuario" data-id="${x.id}">Redefinir senha</button>
          ${x.id !== u.id && x.sessoes ? `<button class="btn mini" data-acao="encerrarSessoes" data-id="${x.id}">Desconectar</button>` : ""}
          ${x.id !== u.id ? `<button class="btn mini perigo" data-acao="excluirUsuario" data-id="${x.id}" aria-label="Excluir ${esc(x.nome)}">${ic("lixo")}</button>` : ""}</span></td></tr>`).join("")}
    </tbody></table></div>` : `<p class="mudo">Carregando usuários…</p>`}</section>` : ""}
  ${pode("backup") ? `<section class="painel secao" style="margin-top:22px"><h2 style="margin-bottom:12px">Backup</h2>
    <p style="margin-top:0">O servidor faz uma cópia automática do banco de dados todos os dias (pasta <code>backups/</code>, últimas 30 cópias). Você também pode baixar um backup completo em JSON e guardar em outro lugar.</p>
    <div class="acoes"><a class="btn" href="/api/backup">${ic("baixar")} Baixar backup completo</a>
      <button class="btn" data-acao="backupServidor">${ic("salvar")} Criar cópia agora no servidor</button>
      <label class="btn perigo">${ic("salvar")} Restaurar backup<input type="file" accept=".json,application/json" data-importar hidden></label></div></section>` : ""}
  ${pode("logs") ? `<section class="painel secao" style="margin-top:22px"><div style="display:flex;justify-content:space-between;align-items:baseline;gap:12px;margin-bottom:12px">
      <h2>Registro de atividades</h2><button class="btn mini" data-acao="carregarLogs">${estado.logs ? "Atualizar" : "Mostrar"}</button></div>
    ${estado.logs ? (estado.logs.length ? `<div class="tabela-wrap" style="max-height:420px;overflow:auto"><table class="tabela"><thead><tr><th>Data (UTC)</th><th>Usuário</th><th>Ação</th><th>Detalhe</th></tr></thead><tbody style="cursor:default">
      ${estado.logs.map((l) => `<tr><td>${esc(String(l.data).replace("T", " ").slice(0, 16))}</td><td>${esc(l.usuario || "—")}</td><td>${esc(l.acao)}</td><td>${esc(l.detalhe || "")}</td></tr>`).join("")}</tbody></table></div>`
      : `<p class="mudo">Nenhum registro.</p>`) : `<p class="mudo pequeno" style="margin:0">Quem entrou, o que salvou ou excluiu — para auditoria.</p>`}</section>` : ""}`;
}

async function carregarUsuarios() {
  try { const r = await Api.req("GET", "/api/usuarios"); estado.usuarios = r.usuarios; estado.catalogoPerm = r.catalogo; estado.perfisPerm = r.perfis; } catch (e) { estado.usuarios = []; Store.tratarErro(e); }
  agendarRender();
}

function formUsuarioHtml(x = {}) {
  const perfis = estado.perfisPerm || { Administrador: [], Professor: [], Instrutor: [], "Recepção": [] };
  const perfil = x.perfil || "Instrutor", extras = x.extras || { mais: [], menos: [] };
  const efetivas = new Set((perfis[perfil] || []).filter((p) => !extras.menos.includes(p)).concat(extras.mais));
  const proprio = x.id && estado.usuario && x.id === estado.usuario.id;
  return `<div class="grade-form">
    <label class="campo largo"><span>Nome *</span><input class="inp" name="nome" required maxlength="80" value="${esc(x.nome)}"></label>
    <label class="campo"><span>Login *</span><input class="inp" name="login" required maxlength="40" value="${esc(x.login)}" autocomplete="off"><small>Com pelo menos uma letra: minúsculas, números, ponto ou hífen (mín. 3)</small></label>
    <label class="campo"><span>Perfil *</span><select class="inp" name="perfil" data-perfil-usuario ${proprio ? "disabled" : ""}>${Object.keys(perfis).map((p) => `<option ${perfil === p ? "selected" : ""}>${esc(p)}</option>`).join("")}</select>${proprio ? `<input type="hidden" name="perfil" value="${esc(perfil)}">` : ""}</label>
    ${x.id ? `<label class="check" style="align-self:end;min-height:42px"><input type="checkbox" name="ativo" ${x.ativo !== false ? "checked" : ""} ${proprio ? "disabled" : ""}> Usuário ativo</label>`
    : `<label class="campo"><span>Senha provisória *</span><input class="inp" type="password" name="senha" minlength="8" required autocomplete="new-password"><small>Mín. 8 caracteres, com letras e números. A pessoa troca no primeiro acesso.</small></label>`}
  </div>
  <fieldset id="perm-usuario" style="margin-top:16px"><legend>Permissões</legend>
    <p class="mudo pequeno" style="margin:0 0 8px">Marcadas conforme o perfil. Marque ou desmarque para ajustar só esta pessoa. O Administrador sempre tem acesso total.</p>
    <div class="perm-grade">${(estado.catalogoPerm || []).filter((p) => !p.reservada).map((p) => `<label class="check"><input type="checkbox" name="perm" value="${esc(p.id)}" ${efetivas.has(p.id) ? "checked" : ""} ${perfil === "Administrador" ? "disabled" : ""}> ${esc(p.rotulo)}</label>`).join("")}</div>
  </fieldset>
  <input type="hidden" name="id" value="${esc(x.id || "")}">`;
}
