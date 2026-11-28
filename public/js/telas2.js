"use strict";
/* =========================================================================
   TELAS (parte 2): treinos, alimentação, bancos, cronômetro, configurações
   ========================================================================= */

/* ------------------------------------------------------------------ montar treino */
function viewTreinos() {
  const salvos = estado.treinos.length;
  return `
  <div class="topo"><div><h1>Montar treino</h1>
    <p>Treinos automáticos de Muay Thai ou funcionais para os níveis Básico, Intermediário, Avançado e Atleta, ajustados ao número de alunos.</p></div>
    <button class="btn" data-acao="ir" data-view="voz">🔊 Treino por voz</button></div>
  <div class="abas" role="tablist">
    <button role="tab" aria-selected="${estado.abaTreinos === "montar"}" data-acao="abaTreinos" data-aba="montar">Montar treino</button>
    <button role="tab" aria-selected="${estado.abaTreinos === "salvos"}" data-acao="abaTreinos" data-aba="salvos">Treinos salvos (${salvos})</button>
  </div>
  ${estado.abaTreinos === "salvos" ? listaTreinosSalvos() : gerador()}`;
}

function gerador() {
  const g = estado.gerador;
  const aluno = alunoPorId(g.alunoId);
  const nv = NIVEIS.find((n) => n.id === g.nivel);
  return `<div class="gerador">
    <form class="painel gerador-form" data-form="gerador" novalidate>
      <label class="campo"><span>Para quem</span>
        <select class="inp" data-gerador="alunoId"><option value="">Turma (sem aluno específico)</option>
          ${alunosOrdenados(estado.alunos.filter((a) => emAtividade(a))).map((a) => `<option value="${esc(a.id)}" ${a.id === g.alunoId ? "selected" : ""}>${esc(a.nome)} — ${esc(nivelNome(a.nivel))}</option>`).join("")}
        </select></label>
      ${aluno ? avisoSaudeHtml(aluno, true) : ""}${aluno ? infoAdaptacaoHtml(aluno) : ""}
      <div class="campo"><span>Nível</span>
        <div class="seletor-nivel" role="group" aria-label="Nível do treino">${NIVEIS.map((n) => `<button type="button" aria-pressed="${g.nivel === n.id}" data-acao="gerNivel" data-n="${n.id}" style="--cor:var(--nv${n.id})"><b>${esc(n.nome)}</b><span></span></button>`).join("")}</div>
        <small>${esc(nv.resumo)}</small></div>
      <div class="campo"><span>Duração</span>
        <div class="chips" role="group" aria-label="Duração">${[30, 45, 60, 75, 90, 120].map((m) => `<button type="button" class="chip" aria-pressed="${g.duracao === m}" data-acao="gerDuracao" data-m="${m}">${minutosTexto(m)}</button>`).join("")}</div></div>
      <label class="campo"><span>Objetivo</span><select class="inp" data-gerador="objetivo">${OBJETIVOS.map((o) => `<option ${o === g.objetivo ? "selected" : ""}>${esc(o)}</option>`).join("")}</select></label>
      <div class="campo"><span>Tipo de treino</span>
        <div class="chips" role="group" aria-label="Tipo de treino">${[["muaythai", "Muay Thai"], ["funcional", "Funcional / livre (crossfit, agilidade, corrida)"]].map(([v, t]) =>
          `<button type="button" class="chip" aria-pressed="${(g.modalidade || "muaythai") === v}" data-acao="gerModalidade" data-m="${v}">${t}</button>`).join("")}</div></div>
      <label class="campo"><span>Número de alunos na aula</span><input class="inp" type="number" min="1" max="80" placeholder="Ex.: 4, 10, 20" value="${esc(g.alunos || "")}" data-gerador="alunos">
        <small>Até 4: treino com mais recursos e correção individual · 10 ou mais: treino mais simples, por estações e ao comando.</small></label>
      ${(g.modalidade || "muaythai") === "muaythai" ? `<div class="campo"><span>Foco técnico</span>
        <div class="chips" role="group" aria-label="Foco técnico">${Object.entries(FOCOS).map(([id, f]) => {
          const bloqueado = id === "clinch" && g.nivel === 1;
          return `<button type="button" class="chip" aria-pressed="${g.foco === id}" data-acao="gerFoco" data-f="${id}" ${bloqueado ? 'disabled title="Clinch a partir do Intermediário"' : ""}>${esc(f.nome)}</button>`; }).join("")}</div></div>` : ""}
      <div class="campo"><span>Organização do treino</span>
        <div class="chips" role="group" aria-label="Organização">${[["individual", "Individual / turma"], ["dupla", "Em duplas"], ["trio", "Em trios"]].map(([v, t]) =>
          `<button type="button" class="chip" aria-pressed="${(g.organizacao || "individual") === v}" data-acao="gerOrg" data-o="${v}">${t}</button>`).join("")}</div>
        <small>Em dupla ou trio: aquecimento em grupo e exercícios onde um ataca, o outro defende e devolve.</small></div>
      <fieldset style="margin:0"><legend style="font-size:16px">Equipamentos disponíveis</legend>
        <div style="display:grid;gap:8px">
          ${[["saco", "Saco de pancada"], ["aparador", "Aparadores (pads / manopla)"], ["corda", "Corda de pular"], ["protecao", "Proteção para sparring (luvas, caneleira, bucal)"],
            ["bambole", "Bambolês"], ["chapeu", "Chapéus chineses (marcadores)"], ["cone", "Cones"], ["espaco", "Espaço amplo para corrida"]]
            .map(([k, t]) => `<label class="check"><input type="checkbox" data-equip="${k}" ${g.equip[k] ? "checked" : ""}> ${esc(t)}</label>`).join("")}
        </div></fieldset>
      <button class="btn prim" type="submit" style="width:100%">${ic("treinos")} ${estado.treinoAtual ? "Montar novo treino" : "Montar treino"}</button>
    </form>
    <div id="resultado-treino">${estado.treinoAtual ? fichaTreinoHtml(estado.treinoAtual, estado.treinoSalvo)
      : `<div class="painel"><h2 style="margin-bottom:10px">Como o treino é montado</h2>
          <p class="mudo" style="margin-top:0">O tempo é dividido automaticamente entre seis blocos, ajustados ao nível e ao objetivo:</p>
          ${linhaTempoHtml({ blocos: [{ tipo: "aquecimento", nome: "Aquecimento", min: 9 }, { tipo: "mobilidade", nome: "Mobilidade", min: 4 },
            { tipo: "tecnica", nome: "Técnica", min: 14 }, { tipo: "rounds", nome: "Rounds", min: 18, rounds: [1, 2, 3, 4, 5], roundMin: 3 },
            { tipo: "condicionamento", nome: "Condicionamento", min: 9 }, { tipo: "alongamento", nome: "Volta à calma", min: 6 }] })}
          <ul style="margin:18px 0 0;padding-left:18px;display:grid;gap:6px" class="mudo">
            <li>Básico: rounds de 2 min, combinações de 2–3 golpes, sem sparring.</li>
            <li>Intermediário: rounds de 3 min, combinações de 3–4 golpes, defesas e clinch básico.</li>
            <li>Avançado: cotovelos e joelhos avançados, clinch e sparring técnico leve (com proteção).</li>
            <li>Atleta: volume de luta, combinações de até 6 golpes e condicionamento intenso.</li></ul></div>`}</div>
  </div>`;
}

function linhaTempoHtml(t) {
  return `<div class="linha-tempo" aria-hidden="true">${t.blocos.map((b) => {
    let interno = "";
    if (b.tipo === "rounds" && b.rounds) interno = b.rounds.map((_, i) => `<em></em>${i < b.rounds.length - 1 ? '<em class="desc"></em>' : ""}`).join("");
    return `<div style="--min:${b.min};--cor:${CORES_BLOCO[b.tipo]}"><i>${interno}</i><b>${b.min}'</b><span>${esc(b.nome)}</span></div>`; }).join("")}</div>`;
}

function itensHtml(itens) {
  return `<ul class="itens">${itens.map((i) => `<li><b>${esc(i.nome)}</b>${i.dose ? `<span class="dose">${esc(i.dose)}</span>` : ""}${i.desc ? `<p>${esc(i.desc)}</p>` : ""}</li>`).join("")}</ul>`;
}

function fichaTreinoHtml(t, salvo) {
  const focoNome = t.modalidade === "funcional" ? "Funcional / livre" : (FOCOS[t.foco] || FOCOS.misto).nome;
  const blocos = t.blocos.map((b) => {
    let corpo = "";
    if (b.tipo === "tecnica") {
      corpo = `<div class="destaques">${b.destaques.map((d) => `<div><b>${esc(d.nome)}</b>${d.thai ? `<small>${esc(d.thai)}</small>` : ""}
          ${d.dicas && d.dicas.length ? `<small style="display:block">${esc(d.dicas.slice(0, 2).join(" · "))}</small>` : ""}</div>`).join("")}</div>
        <p class="mudo pequeno" style="margin:0">Combinações — ${b.reps} repetições por lado, em sombra ou no aparador:</p>
        <ol class="combos">${b.combos.map((c) => `<li><span class="combo">${esc(c)}</span></li>`).join("")}</ol>
        ${b.defesa ? `<p style="margin:14px 0 0"><b>Defesa e contra-ataque:</b> ${esc(b.defesa)}</p>` : ""}
        ${(b.drills || []).length ? `<div class="drills">${b.drills.map((d) => `<div class="drill"><b>${esc(d.titulo)}</b><small class="mudo">${esc(d.dose)}</small>
          <ol>${d.passos.map((x) => `<li>${esc(x)}</li>`).join("")}</ol></div>`).join("")}</div>` : ""}`;
    } else if (b.tipo === "rounds") {
      corpo = `<p class="mudo pequeno" style="margin:0 0 10px">${b.rounds.length} rounds de ${b.roundMin} min com ${b.descanso} min de descanso</p>
        <ol class="rounds">${b.rounds.map((r) => `<li><b>R${r.numero}</b><span class="est">${esc(r.estacao)}</span><span class="tar">${esc(r.tarefa)}</span></li>`).join("")}</ol>
        <div class="acoes" style="margin-top:12px"><button class="btn escuro mini" data-acao="cronRounds">${ic("play")} Iniciar cronômetro dos rounds</button></div>`;
    } else if (b.tipo === "condicionamento") {
      corpo = `<p class="mudo pequeno" style="margin:0 0 10px">Circuito: ${b.voltas} volta(s) · ${b.trab} s de trabalho / ${b.desc} s de descanso por exercício</p>
        ${itensHtml(b.itens)}
        <div class="acoes" style="margin-top:12px"><button class="btn mini" data-acao="cronCircuito">${ic("play")} Cronômetro do circuito</button></div>`;
    } else if (b.tipo === "grupo") {
      corpo = `${b.itens.length ? itensHtml(b.itens) : ""}<div class="drills">${b.drills.map((d) => `<div class="drill"><b>${esc(d.titulo)}</b><small class="mudo">${esc(d.dose)}</small>
          <ol>${d.passos.map((x) => `<li>${esc(x)}</li>`).join("")}</ol></div>`).join("")}</div>
        ${salvo ? "" : `<div class="acoes" style="margin-top:10px"><button class="btn mini fant perigo" data-acao="removerBloco" data-i="${t.blocos.indexOf(b)}">${ic("x")} Remover este bloco</button></div>`}`;
    } else {
      corpo = (b.formato ? `<p class="mudo pequeno" style="margin:0 0 10px"><b>${esc(b.formato.split(" — ")[0])}</b> — ${esc(b.formato.split(" — ")[1] || "")}</p>` : "") + itensHtml(b.itens)
        + (b.tipo === "wod" ? `<div class="acoes" style="margin-top:12px"><button class="btn escuro mini" data-acao="cronWod">${ic("play")} Cronômetro do treino principal</button></div>` : "");
    }
    return `<section class="bloco" style="--cor:${CORES_BLOCO[b.tipo]}"><div class="bloco-tempo">${b.min}<small>min</small></div>
      <div><h3>${esc(b.nome)}</h3>${corpo}</div></section>`;
  }).join("");
  return `<article class="ficha-treino">
    <header><h2>${esc(t.titulo)}</h2>
      <div class="meta">${faixaHtml(t.nivel)}<span>${minutosTexto(t.duracao)}</span><span>${esc(t.objetivo)}</span><span>${esc(focoNome)}</span>
        <span>${esc(t.alunoNome || "Turma")}</span><span>${fmtData(t.criadoEm)}</span></div>
      ${(t.observacoes || []).map((o) => `<div class="aviso info">${ic("info")}<div>${esc(o)}</div></div>`).join("")}</header>
    ${linhaTempoHtml(t)}
    ${blocos}
    <footer><div class="acoes">
      ${salvo ? `<button class="btn" disabled>${ic("salvar")} Salvo</button>` : `<button class="btn prim" data-acao="salvarTreino">${ic("salvar")} Salvar treino</button>`}
      <button class="btn" data-acao="outroTreino">${ic("outro")} Montar outro</button>
      <button class="btn" data-acao="addBloco" data-o="dupla">${ic("mais")} Bloco em dupla</button>
      <button class="btn" data-acao="addBloco" data-o="trio">${ic("mais")} Bloco em trio</button>
      <button class="btn" data-acao="chamadaDoTreino">${ic("chamada")} Fazer chamada desta aula</button>
      <button class="btn" data-acao="copiarTreino">${ic("zap")} Copiar para WhatsApp</button>
      <button class="btn" data-acao="baixarTreino">${ic("baixar")} Baixar PDF</button>
      <button class="btn" data-acao="imprimirTreino">${ic("imprimir")} Imprimir</button>
      ${salvo ? `<button class="btn perigo" data-acao="excluirTreino" data-id="${esc(t.id)}">${ic("lixo")} Excluir</button>` : ""}
    </div></footer></article>`;
}

function listaTreinosSalvos() {
  const f = estado.filtroTreinos, termo = f.busca.trim().toLowerCase();
  const lista = estado.treinos.filter((t) => (!f.nivel || Number(t.nivel) === f.nivel) &&
    (!termo || [t.titulo, t.alunoNome, t.objetivo].some((v) => String(v || "").toLowerCase().includes(termo))))
    .sort((a, b) => String(b.criadoEm).localeCompare(String(a.criadoEm)));
  return `<div class="barra-filtros">
    <label class="busca"><span class="sr-only">Buscar treino</span>${ic("busca")}<input class="inp" type="search" placeholder="Buscar por aluno, título ou objetivo" value="${esc(f.busca)}" data-filtro="treinos.busca"></label>
    <div class="chips" role="group" aria-label="Filtrar por nível"><button class="chip" aria-pressed="${!f.nivel}" data-acao="filtroTreinosNivel" data-n="0">Todos</button>
      ${NIVEIS.map((n) => `<button class="chip" aria-pressed="${f.nivel === n.id}" data-acao="filtroTreinosNivel" data-n="${n.id}">${esc(n.nome)}</button>`).join("")}</div></div>
  ${lista.length ? `<ul class="lista">${lista.map((t) => `<li><button class="linha" data-acao="abrirTreino" data-id="${esc(t.id)}">${faixaHtml(t.nivel)}
      <span class="principal"><b>${esc(t.titulo)}</b><span>${esc(t.alunoNome || "Turma")} · ${minutosTexto(t.duracao)} · ${esc(t.objetivo)} · ${fmtData(t.criadoEm)}</span></span></button></li>`).join("")}</ul>`
    : `<div class="lista">${vazioHtml(estado.treinos.length ? "Nenhum treino encontrado" : "Nenhum treino salvo",
      estado.treinos.length ? " Ajuste a busca ou o filtro." : " Monte um treino e clique em “Salvar treino”.")}</div>`}`;
}

/* ficha autônoma (download e impressão) */
function fichaTreinoDocumento(t) {
  const corpo = t.blocos.map((b) => {
    let h = `<h3>${esc(b.nome)} — ${b.min} min</h3>`;
    if (b.tipo === "tecnica") {
      h += `<p>Técnicas: ${b.destaques.map((d) => esc(d.nome + (d.thai ? ` (${d.thai})` : ""))).join(", ")}</p>
        <p>Combinações (${b.reps}x por lado):</p><ol>${b.combos.map((c) => `<li>${esc(c)}</li>`).join("")}</ol>
        ${b.defesa ? `<p>Defesa e contra-ataque: ${esc(b.defesa)}</p>` : ""}
        ${(b.drills || []).map((d) => `<p><b>${esc(d.titulo)}</b> (${esc(d.dose)})</p><ol>${d.passos.map((x) => `<li>${esc(x)}</li>`).join("")}</ol>`).join("")}`;
    } else if (b.tipo === "rounds") {
      h += `<p>${b.rounds.length} rounds de ${b.roundMin} min · descanso ${b.descanso} min</p><ol>${b.rounds.map((r) => `<li><b>${esc(r.estacao)}:</b> ${esc(r.tarefa)}</li>`).join("")}</ol>`;
    } else if (b.tipo === "condicionamento") {
      h += `<p>${b.voltas} volta(s) · ${b.trab}s trabalho / ${b.desc}s descanso</p><ul>${b.itens.map((i) => `<li>${esc(i.nome)}</li>`).join("")}</ul>`;
    } else h += `<ul>${b.itens.map((i) => `<li><b>${esc(i.nome)}</b>${i.dose ? ` — ${esc(i.dose)}` : ""}</li>`).join("")}</ul>`;
    return h;
  }).join("");
  return `<div><p style="margin:0;font-weight:700">${esc(estado.config.nomeCt)}</p><h1 style="margin:4px 0 6px">${esc(t.titulo)}</h1>
    <p>${esc(t.alunoNome || "Turma")} · Nível ${esc(nivelNome(t.nivel))} · ${minutosTexto(t.duracao)} · ${esc(t.objetivo)} · ${fmtData(t.criadoEm)}</p>${corpo}
    <p style="margin-top:20px;font-size:10pt">Muay Thai • Disciplina • Técnica • Evolução</p></div>`;
}
function documentoHtml(titulo, corpo) {
  return `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(titulo)}</title>
  <style>body{font:15px/1.5 "Segoe UI",system-ui,sans-serif;color:#131A2A;max-width:760px;margin:32px auto;padding:0 18px}
  h1{font-size:28px;text-transform:uppercase;border-bottom:4px solid #F2B705;padding-bottom:8px}h3{margin:22px 0 6px;text-transform:uppercase;font-size:16px;color:#1F4E9C}
  li{margin-bottom:3px}table{border-collapse:collapse;width:100%}td,th{border-bottom:1px solid #ddd;padding:6px;text-align:left}
  @media print{body{margin:0}}</style></head><body>${corpo}</body></html>`;
}

/* ------------------------------------------------------------------ alimentação */
function dadosNutriAtuais() {
  const n = estado.nutri, a = alunoPorId(n.alunoId);
  if (a) return { peso: pesoAtual(a), altura: a.altura, idade: idadeDe(a.nascimento), sexo: a.sexo, treinosSemana: a.treinosSemana,
    objetivo: a.objetivo, duracaoTreino: n.duracaoTreino, nome: a.nome };
  const m = n.manual;
  return { peso: m.peso, altura: m.altura, idade: idadeDe(m.nascimento), sexo: m.sexo, treinosSemana: m.treinosSemana, objetivo: m.objetivo, duracaoTreino: n.duracaoTreino };
}

function viewAlimentacao() {
  const n = estado.nutri, a = alunoPorId(n.alunoId), m = n.manual;
  const d = dadosNutriAtuais();
  return `
  <div class="topo"><div><h1>Alimentação</h1><p>Calcule a necessidade calórica e os macronutrientes do aluno e gere um cardápio de referência com alimentos do dia a dia.</p></div></div>
  <form class="painel" data-form="nutri" novalidate>
    <div class="grade-form">
      <label class="campo"><span>Aluno</span><select class="inp" data-nutri="alunoId"><option value="">Preencher manualmente</option>
        ${alunosOrdenados().map((x) => `<option value="${esc(x.id)}" ${x.id === n.alunoId ? "selected" : ""}>${esc(x.nome)}</option>`).join("")}</select></label>
      <label class="campo"><span>Duração média do treino</span><select class="inp" data-nutri="duracaoTreino">
        ${[45, 60, 90, 120].map((v) => `<option value="${v}" ${Number(n.duracaoTreino) === v ? "selected" : ""}>${minutosTexto(v)}</option>`).join("")}</select></label>
    </div>
    ${a ? `<dl class="dados" style="margin-top:18px">
        ${dadoHtml("Peso", d.peso ? `${numBr(d.peso, 1)} kg` : "")}${dadoHtml("Altura", d.altura ? `${numBr(alturaMetros(d.altura), 2)} m` : "")}
        ${dadoHtml("Idade", d.idade != null ? `${d.idade} anos` : "")}${dadoHtml("Sexo", d.sexo)}
        ${dadoHtml("Treinos por semana", d.treinosSemana)}${dadoHtml("Objetivo", d.objetivo)}</dl>
        <p class="mudo pequeno" style="margin-bottom:0">Dados do cadastro do aluno. <button type="button" class="btn fant mini" data-acao="editarAluno" data-id="${esc(a.id)}">Editar cadastro</button></p>`
    : `<div class="grade-form" style="margin-top:16px">
        <label class="campo"><span>Peso (kg)</span><input class="inp" type="number" step="0.1" min="20" max="300" data-manual="peso" value="${esc(m.peso)}" inputmode="decimal"></label>
        <label class="campo"><span>Altura (m ou cm)</span><input class="inp" type="number" step="0.01" min="0.8" max="250" data-manual="altura" value="${esc(m.altura)}" inputmode="decimal"></label>
        <label class="campo"><span>Data de nascimento</span><input class="inp" type="date" max="${hojeISO()}" data-manual="nascimento" value="${esc(m.nascimento)}"></label>
        <label class="campo"><span>Sexo</span><select class="inp" data-manual="sexo">${["", "Masculino", "Feminino", "Prefiro não informar"].map((s) => `<option value="${s}" ${m.sexo === s ? "selected" : ""}>${s || "Não informado"}</option>`).join("")}</select></label>
        <label class="campo"><span>Treinos por semana</span><input class="inp" type="number" min="0" max="14" data-manual="treinosSemana" value="${esc(m.treinosSemana)}"></label>
        <label class="campo"><span>Objetivo</span><select class="inp" data-manual="objetivo">${OBJETIVOS.map((o) => `<option ${o === m.objetivo ? "selected" : ""}>${esc(o)}</option>`).join("")}</select></label>
      </div>`}
    <div class="campo" style="margin-top:18px"><span>Restrições alimentares</span>
      <div class="chips">${RESTRICOES.map((r) => `<button type="button" class="chip" aria-pressed="${n.restricoes.includes(r.id)}" data-acao="nutriRestricao" data-r="${r.id}">${esc(r.nome)}</button>`).join("")}</div>
      ${a && a.alergias ? `<small>Observação do cadastro: ${esc(a.alergias)}</small>` : ""}</div>
    <div class="acoes" style="margin-top:20px"><button class="btn prim" type="submit">${ic("alimentacao")} Calcular e gerar cardápio</button></div>
  </form>
  <div class="secao">${n.resultado ? (n.resultado.ok ? resultadoNutriHtml(n.resultado, n.cardapio, { alunoId: n.alunoId })
    : `<div class="aviso info">${ic("info")}<div>${esc(n.resultado.erro)}</div></div>`) : ""}</div>`;
}

function resultadoNutriHtml(r, cardapio, { salvo = false, alunoId = "" } = {}) {
  const pk = r.peso ? r.proteina / r.peso : 0;
  const macros = [["Proteínas", r.proteina, r.proteina * 4, "var(--verm)", `${numBr(pk, 1)} g/kg`],
    ["Carboidratos", r.carbo, r.carbo * 4, "var(--ouro)", ""], ["Gorduras", r.gordura, r.gordura * 9, "var(--azul)", ""]];
  return `
  ${r.alertas && r.alertas.length ? `<div class="aviso" style="margin-bottom:16px">${ic("alerta")}<div>${r.alertas.map((x) => esc(x)).join("<br>")}</div></div>` : ""}
  <section class="painel nutri-resumo">
    <div class="kcal-grande"><b>${numBr(r.kcal)}</b><span>kcal por dia</span>
      <p class="mudo pequeno" style="margin:10px 0 0">${esc(r.modoNome)}</p>
      <p style="margin:14px 0 0"><b>Água:</b> cerca de ${numBr(r.agua / 1000, 1)} litros por dia</p></div>
    <div>${macros.map(([nome, g, kcal, cor, extra]) => `<div class="macro" style="--cor:${cor}"><span>${nome}${extra ? `<small class="mudo" style="display:block">${extra}</small>` : ""}</span>
        <div class="barra"><i style="width:${clamp(Math.round((kcal / r.kcal) * 100), 0, 100)}%"></i></div><b>${numBr(g)} g</b></div>`).join("")}
      <p class="mudo pequeno" style="margin:6px 0 0">Gasto em repouso (Mifflin-St Jeor): ${numBr(r.tmb)} kcal × fator de atividade ${numBr(r.fator, 3)} = ${numBr(r.get)} kcal.
        IMC ${r.imc ? numBr(r.imc, 1) + " — " + classificarImc(r.imc) : "—"}.</p></div>
  </section>
  ${cardapio ? `<section class="secao"><header><h2>Cardápio de referência</h2><p>Total do dia: ${numBr(cardapio.dia.kcal)} kcal · P ${numBr(cardapio.dia.p)} g · C ${numBr(cardapio.dia.c)} g · G ${numBr(cardapio.dia.g)} g</p></header>
    <div class="refeicoes">${cardapio.refeicoes.map((rf) => `<article class="refeicao"><header><h3>${esc(rf.nome)}</h3><small>${esc(rf.hora)}</small></header>
      <ul>${rf.itens.map((i) => `<li><span>${esc(i.nome)}</span><span>${esc(i.texto)}</span></li>`).join("")}</ul>
      <footer>${numBr(rf.total.kcal)} kcal · P ${rf.total.p} g · C ${rf.total.c} g · G ${rf.total.g} g</footer></article>`).join("")}</div>
    <div class="acoes" style="margin-top:16px">
      ${salvo ? "" : `<button class="btn" data-acao="outroCardapio">${ic("outro")} Gerar outro cardápio</button>`}
      ${!salvo && alunoId ? `<button class="btn prim" data-acao="salvarPlano">${ic("salvar")} Salvar no aluno</button>` : ""}
      ${salvo ? `<button class="btn" data-acao="nutriDoAluno" data-id="${esc(alunoId)}">${ic("outro")} Gerar novo plano</button>` : ""}
      <button class="btn" data-acao="copiarCardapio" data-origem="${salvo ? "aluno" : "tela"}">${ic("zap")} Copiar para WhatsApp</button>
      <button class="btn" data-acao="baixarCardapio" data-origem="${salvo ? "aluno" : "tela"}">${ic("baixar")} Baixar</button>
    </div></section>` : ""}
  <div class="aviso info secao">${ic("info")}<div>Plano de referência calculado por fórmulas e tabelas de composição de alimentos (valores aproximados).
    Não substitui o nutricionista — ajuste com um profissional, principalmente para atletas em corte de peso, menores de idade, gestantes e pessoas com doenças.
    O sistema não monta protocolos de desidratação para pesagem.</div></div>`;
}

function cardapioTexto(r, c, nome) {
  const L = [`*${estado.config.nomeCt}*`, `*Plano alimentar de referência${nome ? " — " + nome : ""}*`,
    `${numBr(r.kcal)} kcal/dia · Proteínas ${r.proteina} g · Carboidratos ${r.carbo} g · Gorduras ${r.gordura} g`,
    `Água: cerca de ${numBr(r.agua / 1000, 1)} L por dia`];
  c.refeicoes.forEach((rf) => { L.push("", `*${rf.nome}* (${rf.hora})`); rf.itens.forEach((i) => L.push(`• ${i.nome} — ${i.texto}`)); });
  L.push("", "Referência geral. Ajustes individuais devem ser feitos com nutricionista.");
  return L.join("\n");
}

/* ------------------------------------------------------------------ bancos */
function itemBancoHtml(item, tipo) {
  const custom = !!item.colecao;
  let titulo = `<b>${esc(item.nome)}</b>`, sub = "", corpo = "";
  if (tipo === "golpe") {
    sub = [item.thai, CATEGORIAS_GOLPE[item.cat]].filter(Boolean).join(" · ");
    corpo = `<p>${esc(item.desc)}</p><div class="cols">
      ${item.dicas && item.dicas.length ? `<div><h4>Pontos-chave</h4><ul>${item.dicas.map((d) => `<li>${esc(d)}</li>`).join("")}</ul></div>` : ""}
      ${item.erros && item.erros.length ? `<div><h4>Erros comuns</h4><ul>${item.erros.map((d) => `<li>${esc(d)}</li>`).join("")}</ul></div>` : ""}</div>`;
  } else if (tipo === "alongamento") {
    sub = `${item.regiao} · ${item.tipo === "dinamico" ? "Dinâmico (antes do treino)" : "Estático (depois do treino)"} · ${item.dose}`;
    corpo = `<p>${esc(item.desc)}</p>${item.cuidados ? `<p><b>Cuidados:</b> ${esc(item.cuidados)}</p>` : ""}`;
  } else {
    sub = `${TIPOS_AQUEC[item.tipo] || item.tipo} · ${item.dose}${item.equip ? " · precisa de corda" : ""}`;
    corpo = `<p>${esc(item.desc)}</p>${item.dicas ? `<p><b>Dica:</b> ${esc(item.dicas)}</p>` : ""}`;
  }
  return `<details class="item-banco"><summary><span>${titulo}<span class="thai">${esc(sub)}</span></span>${faixaHtml(item.nivel)}
    <span class="seta">${ic("seta")}</span></summary><div class="corpo">${corpo}
    ${custom && pode("banco") ? `<div class="acoes"><span class="pill">Cadastrado pelo CT</span><button class="btn mini" data-acao="editarItemBanco" data-id="${esc(item.id)}">${ic("editar")} Editar</button>
      <button class="btn mini perigo" data-acao="excluirItemBanco" data-id="${esc(item.id)}">${ic("lixo")} Excluir</button></div>` : ""}</div></details>`;
}

const TIPOS_AQUEC = { cardio: "Cardio", mobilidade: "Mobilidade", tecnico: "Técnico", forca: "Força", tradicao: "Tradição" };

function filtrar(lista, termo, campos) {
  termo = termo.trim().toLowerCase();
  return termo ? lista.filter((i) => campos.some((c) => String(i[c] || "").toLowerCase().includes(termo))) : lista;
}

function viewGolpes() {
  const f = estado.filtroGolpes, s = estado.sorteio;
  const lista = filtrar(golpesTodos(), f.busca, ["nome", "thai", "desc"])
    .filter((g) => (!f.cat || g.cat === f.cat) && (!f.nivel || g.nivel <= f.nivel))
    .sort((a, b) => a.nivel - b.nivel || Object.keys(CATEGORIAS_GOLPE).indexOf(a.cat) - Object.keys(CATEGORIAS_GOLPE).indexOf(b.cat));
  return `
  <div class="topo"><div><h1>Banco de golpes</h1><p>${golpesTodos().length} técnicas de Muay Thai com execução, pontos-chave e erros comuns. São usadas na montagem automática dos treinos.</p></div>
    ${pode("banco") ? `<button class="btn prim" data-acao="novoItemBanco" data-tipo="golpe">${ic("mais")} Adicionar golpe</button>` : ""}</div>
  <section class="painel sorteio" style="margin-bottom:22px">
    <div style="display:flex;flex-wrap:wrap;gap:12px;align-items:end;justify-content:space-between">
      <h2>Sorteio de combinações</h2>
      <div class="acoes">
        <select class="inp" style="width:auto" data-sorteio="nivel" aria-label="Nível">${NIVEIS.map((n) => `<option value="${n.id}" ${s.nivel === n.id ? "selected" : ""}>${esc(n.nome)}</option>`).join("")}</select>
        <select class="inp" style="width:auto" data-sorteio="foco" aria-label="Foco">${Object.entries(FOCOS).filter(([id]) => !(id === "clinch" && s.nivel === 1)).map(([id, x]) => `<option value="${id}" ${s.foco === id ? "selected" : ""}>${esc(x.nome)}</option>`).join("")}</select>
        <button class="btn escuro" data-acao="sortear">${ic("outro")} Sortear</button></div></div>
    ${s.combo ? `<p class="combo" style="margin:0" aria-live="polite">${esc(s.combo)}</p>` : `<p class="mudo" style="margin:0">Sorteie uma combinação para usar na aula, no aparador ou na sombra.</p>`}
  </section>
  <div class="barra-filtros">
    <label class="busca"><span class="sr-only">Buscar golpe</span>${ic("busca")}<input class="inp" type="search" placeholder="Buscar golpe" value="${esc(f.busca)}" data-filtro="golpes.busca"></label>
    <select class="inp" style="width:auto" data-filtro="golpes.nivel" aria-label="Até o nível"><option value="0">Todos os níveis</option>
      ${NIVEIS.map((n) => `<option value="${n.id}" ${f.nivel === n.id ? "selected" : ""}>Até ${esc(n.nome)}</option>`).join("")}</select>
  </div>
  <div class="chips" style="margin:-6px 0 18px" role="group" aria-label="Categoria">
    <button class="chip" aria-pressed="${!f.cat}" data-acao="filtroGolpesCat" data-c="">Todos</button>
    ${Object.entries(CATEGORIAS_GOLPE).map(([id, nome]) => `<button class="chip" aria-pressed="${f.cat === id}" data-acao="filtroGolpesCat" data-c="${id}">${esc(nome)}</button>`).join("")}</div>
  <div class="banco">${lista.length ? lista.map((g) => itemBancoHtml(g, "golpe")).join("") : `<div class="lista">${vazioHtml("Nenhum golpe encontrado", " Ajuste a busca ou os filtros.")}</div>`}</div>`;
}

function viewAlongamentos() {
  const f = estado.filtroAlong;
  const lista = filtrar(alongTodos(), f.busca, ["nome", "regiao", "desc"]).filter((a) => !f.tipo || a.tipo === f.tipo);
  return `
  <div class="topo"><div><h1>Banco de alongamentos</h1><p>Dinâmicos para preparar o corpo antes do treino e estáticos para a volta à calma. Quadril, posteriores e adutores recebem atenção especial — base dos chutes.</p></div>
    ${pode("banco") ? `<button class="btn prim" data-acao="novoItemBanco" data-tipo="alongamento">${ic("mais")} Adicionar alongamento</button>` : ""}</div>
  <div class="barra-filtros">
    <label class="busca"><span class="sr-only">Buscar</span>${ic("busca")}<input class="inp" type="search" placeholder="Buscar por nome ou região do corpo" value="${esc(f.busca)}" data-filtro="along.busca"></label>
    <div class="chips" role="group" aria-label="Tipo">${[["", "Todos"], ["dinamico", "Dinâmicos (antes)"], ["estatico", "Estáticos (depois)"]]
      .map(([v, t]) => `<button class="chip" aria-pressed="${f.tipo === v}" data-acao="filtroAlongTipo" data-t="${v}">${t}</button>`).join("")}</div></div>
  <div class="banco">${lista.length ? lista.map((a) => itemBancoHtml(a, "alongamento")).join("") : `<div class="lista">${vazioHtml("Nada encontrado", " Ajuste a busca ou o filtro.")}</div>`}</div>`;
}

function viewAquecimentos() {
  const f = estado.filtroAquec;
  const lista = filtrar(aquecTodos(), f.busca, ["nome", "desc"]).filter((a) => !f.tipo || a.tipo === f.tipo);
  return `
  <div class="topo"><div><h1>Banco de aquecimentos</h1><p>Exercícios para elevar a temperatura do corpo, ativar as articulações e entrar no ritmo da aula.</p></div>
    ${pode("banco") ? `<button class="btn prim" data-acao="novoItemBanco" data-tipo="aquecimento">${ic("mais")} Adicionar aquecimento</button>` : ""}</div>
  <div class="barra-filtros">
    <label class="busca"><span class="sr-only">Buscar</span>${ic("busca")}<input class="inp" type="search" placeholder="Buscar aquecimento" value="${esc(f.busca)}" data-filtro="aquec.busca"></label>
    <div class="chips" role="group" aria-label="Tipo"><button class="chip" aria-pressed="${!f.tipo}" data-acao="filtroAquecTipo" data-t="">Todos</button>
      ${Object.entries(TIPOS_AQUEC).map(([v, t]) => `<button class="chip" aria-pressed="${f.tipo === v}" data-acao="filtroAquecTipo" data-t="${v}">${t}</button>`).join("")}</div></div>
  <div class="banco">${lista.length ? lista.map((a) => itemBancoHtml(a, "aquecimento")).join("") : `<div class="lista">${vazioHtml("Nada encontrado", " Ajuste a busca ou o filtro.")}</div>`}</div>`;
}

function formItemBancoHtml(tipo, item = {}) {
  const nv = `<label class="campo"><span>Nível mínimo</span><select class="inp" name="nivel">${NIVEIS.map((n) => `<option value="${n.id}" ${Number(item.nivel || 1) === n.id ? "selected" : ""}>${esc(n.nome)}</option>`).join("")}</select></label>`;
  const nome = `<label class="campo largo"><span>Nome *</span><input class="inp" name="nome" required maxlength="80" value="${esc(item.nome)}"></label>`;
  const desc = `<label class="campo largo"><span>Execução *</span><textarea class="inp" name="desc" required maxlength="800" rows="3">${esc(item.desc)}</textarea></label>`;
  if (tipo === "golpe") return `<div class="grade-form">${nome}
    <label class="campo"><span>Nome tailandês</span><input class="inp" name="thai" maxlength="60" value="${esc(item.thai)}"></label>
    <label class="campo"><span>Categoria</span><select class="inp" name="cat">${Object.entries(CATEGORIAS_GOLPE).map(([v, t]) => `<option value="${v}" ${item.cat === v ? "selected" : ""}>${t}</option>`).join("")}</select></label>
    ${nv}${desc}
    <label class="campo largo"><span>Pontos-chave (um por linha)</span><textarea class="inp" name="dicas" rows="3" maxlength="600">${esc((item.dicas || []).join("\n"))}</textarea></label>
    <label class="campo largo"><span>Erros comuns (um por linha)</span><textarea class="inp" name="erros" rows="3" maxlength="600">${esc((item.erros || []).join("\n"))}</textarea></label></div>`;
  if (tipo === "alongamento") return `<div class="grade-form">${nome}
    <label class="campo"><span>Região do corpo *</span><input class="inp" name="regiao" required maxlength="60" value="${esc(item.regiao)}"></label>
    <label class="campo"><span>Tipo</span><select class="inp" name="tipo"><option value="dinamico" ${item.tipo === "dinamico" ? "selected" : ""}>Dinâmico (antes do treino)</option>
      <option value="estatico" ${item.tipo === "estatico" ? "selected" : ""}>Estático (depois do treino)</option></select></label>
    <label class="campo"><span>Dose</span><input class="inp" name="dose" maxlength="40" value="${esc(item.dose || "30 s por lado")}"></label>${nv}${desc}
    <label class="campo largo"><span>Cuidados</span><input class="inp" name="cuidados" maxlength="200" value="${esc(item.cuidados)}"></label></div>`;
  return `<div class="grade-form">${nome}
    <label class="campo"><span>Tipo</span><select class="inp" name="tipo">${Object.entries(TIPOS_AQUEC).map(([v, t]) => `<option value="${v}" ${item.tipo === v ? "selected" : ""}>${t}</option>`).join("")}</select></label>
    <label class="campo"><span>Dose</span><input class="inp" name="dose" maxlength="40" value="${esc(item.dose || "2 min")}"></label>${nv}
    <label class="check" style="align-self:end;min-height:42px"><input type="checkbox" name="corda" ${item.equip === "corda" ? "checked" : ""}> Precisa de corda</label>${desc}
    <label class="campo largo"><span>Dica</span><input class="inp" name="dicas" maxlength="200" value="${esc(item.dicas)}"></label></div>`;
}

/* ------------------------------------------------------------------ cronômetro */
const PRESETS_CRON = [
  { nome: "Básico", rounds: 3, min: 2, desc: 60, nv: 1 }, { nome: "Intermediário", rounds: 5, min: 3, desc: 60, nv: 2 },
  { nome: "Avançado", rounds: 6, min: 3, desc: 60, nv: 3 }, { nome: "Atleta", rounds: 8, min: 3, desc: 60, nv: 4 },
  { nome: "Luta oficial", rounds: 5, min: 3, desc: 120, nv: 4 },
];
function viewCronometro() {
  const c = estado.cron;
  return `
  <div class="topo"><div><h1>Cronômetro de rounds</h1><p>Sino no início de cada round, aviso aos 10 segundos finais e contagem regressiva no descanso. Deixe o som do aparelho ligado.</p></div></div>
  <div class="presets">${PRESETS_CRON.map((p, i) => `<button class="preset" data-acao="cronPreset" data-i="${i}">${faixaHtml(p.nv)}
    <b>${p.rounds} × ${p.min}:00</b><span class="mudo">${esc(p.nome)} · descanso ${mmss(p.desc)}</span></button>`).join("")}</div>
  <form class="painel secao" data-form="cronometro" novalidate><h2 style="margin-bottom:16px">Personalizado</h2>
    <div class="grade-form">
      <label class="campo"><span>Rounds</span><input class="inp" type="number" name="rounds" min="1" max="30" value="${c.rounds}" required></label>
      <label class="campo"><span>Duração do round (min)</span><input class="inp" type="number" name="roundMin" min="0.5" max="10" step="0.5" value="${c.roundMin}" required></label>
      <label class="campo"><span>Descanso (s)</span><input class="inp" type="number" name="descanso" min="0" max="300" step="5" value="${c.descanso}" required></label>
    </div>
    <div class="acoes" style="margin-top:18px"><button class="btn prim" type="submit">${ic("play")} Iniciar</button></div></form>`;
}
