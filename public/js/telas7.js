"use strict";
/* =========================================================================
   TELAS (parte 7): avaliação rápida de golpes e técnicas por turma
   ========================================================================= */
function viewAvaliarTurma() {
  const s = estado.avalTurma || (estado.avalTurma = { turmaId: "", cat: "iniciais", hab: "", notas: {} });
  const habs = HABILIDADES.filter((h) => h.cat === s.cat);
  if (!habs.some((h) => h.id === s.hab)) s.hab = habs[0].id;
  const alunos = alunosOrdenados(s.turmaId ? alunosDaTurma(s.turmaId) : estado.alunos.filter((a) => emAtividade(a)));
  const nota = (a) => (s.notas[a.id] !== undefined ? s.notas[a.id] : notaHab(a, s.hab));
  const alteradas = Object.keys(s.notas).length;
  const idx = habs.findIndex((h) => h.id === s.hab);
  const cont = [1, 2, 3].map((n) => alunos.filter((a) => nota(a) === n).length);
  return `
  <div class="topo"><div><h1>Avaliar golpes</h1><p>Avaliação rápida da turma: escolha a técnica e marque cada aluno. As notas vão para o checklist de habilidades de cada um e contam para a graduação.</p></div></div>
  <section class="painel">
    <div class="grade-form">
      <label class="campo"><span>Turma</span><select class="inp" data-aval="turmaId"><option value="">Todos os alunos ativos</option>
        ${(estado.turmas || []).filter((t) => t.ativa !== false).map((t) => `<option value="${esc(t.id)}" ${t.id === s.turmaId ? "selected" : ""}>${esc(t.nome)}</option>`).join("")}</select></label>
      <label class="campo"><span>Categoria</span><select class="inp" data-aval="cat">${CATEGORIAS_HAB.map((c) => `<option value="${c.id}" ${c.id === s.cat ? "selected" : ""}>${esc(c.nome)}</option>`).join("")}</select></label>
      <label class="campo largo"><span>Técnica / habilidade avaliada</span><select class="inp" data-aval="hab">${habs.map((h) => `<option value="${h.id}" ${h.id === s.hab ? "selected" : ""}>${esc(h.nome)}</option>`).join("")}</select></label>
    </div>
    <div class="acoes" style="margin-top:14px">
      <button class="btn" data-acao="avalNavegar" data-d="-1" ${idx <= 0 ? "disabled" : ""}>‹ Anterior</button>
      <button class="btn" data-acao="avalNavegar" data-d="1" ${idx >= habs.length - 1 ? "disabled" : ""}>Próxima técnica ›</button>
      <span class="mudo pequeno" style="align-self:center">${cont[2]} domina · ${cont[1]} em desenvolvimento · ${cont[0]} precisa trabalhar · ${alunos.length - cont.reduce((x, y) => x + y, 0)} não avaliado(s)</span>
    </div>
  </section>
  <div class="legenda-notas secao"><span><i class="n1"></i> Precisa trabalhar</span><span><i class="n2"></i> Em desenvolvimento</span><span><i class="n3"></i> Domina</span><span class="mudo">Clique de novo para limpar</span></div>
  ${alunos.length ? `<ul class="lista">${alunos.map((a) => `<li class="linha-chamada">${avatarHtml(a)}<span class="principal"><b>${esc(a.nome)}</b>
      <span>${faixaHtml(a.nivel)}${s.notas[a.id] !== undefined ? ` · <span class="pill aviso-pill">alterado</span>` : ""}</span></span>
      <span class="presenca notas" role="group" aria-label="${esc(a.nome)}">${[1, 2, 3].map((n) => `<button type="button" data-acao="avalNota" data-id="${esc(a.id)}" data-n="${n}"
        aria-pressed="${nota(a) === n}" ${pode("alunos.editar") ? "" : "disabled"}>${["Trabalhar", "Desenvolvendo", "Domina"][n - 1]}</button>`).join("")}</span></li>`).join("")}</ul>`
  : `<div class="lista">${vazioHtml("Nenhum aluno", " Escolha outra turma ou matricule alunos.")}</div>`}
  <div class="acoes secao"><button class="btn prim" data-acao="avalSalvar" ${alteradas ? "" : "disabled"}>${ic("salvar")} Salvar ${alteradas || ""} avaliação(ões)</button>
    ${alteradas ? `<button class="btn fant" data-acao="avalDescartar">Descartar alterações</button>` : ""}</div>`;
}
