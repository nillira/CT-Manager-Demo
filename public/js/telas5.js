"use strict";
/* =========================================================================
   TELAS (parte 5): habilidades e sparring, medidas corporais, gráficos de
   evolução e financeiro (mensalidades, pagamentos, despesas e análises)
   ========================================================================= */
const FORMAS_PAGAMENTO = ["Pix", "Dinheiro", "Cartão de débito", "Cartão de crédito", "Transferência", "Outro"];
const CATEGORIAS_DESPESA = ["Aluguel", "Energia", "Água", "Internet", "Equipamentos", "Limpeza", "Salários", "Impostos", "Marketing", "Outros"];

/* ================================================================== habilidades e sparring */
function resumoProfessorHtml(a, compacto = false) {
  const r = resumoHabilidades(a);
  const lista = (itens, cls) => itens.length ? `<ul class="hab-lista ${cls}">${itens.slice(0, compacto ? 8 : 40).map((h) => `<li>${esc(h.nome)}</li>`).join("")}
    ${compacto && itens.length > 8 ? `<li class="mudo">+ ${itens.length - 8}</li>` : ""}</ul>` : `<p class="mudo pequeno" style="margin:4px 0 0">Nenhuma.</p>`;
  const ultima = (a.avaliacoesTecnicas || []).slice(-1)[0];
  return `<section class="painel ${compacto ? "" : "secao"}">
    <div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:10px;align-items:baseline">
      <h3>Resumo para o professor</h3>
      <span class="mudo pequeno">${ultima ? `Última avaliação técnica: ${fmtData(ultima.data)} por ${esc(ultima.avaliador || "—")}` : "Ainda sem avaliação técnica"}</span></div>
    <div class="resumo-hab">
      <div><b class="var-bom">Domina (${r.domina.length})</b>${lista(r.domina, "bom")}</div>
      <div><b class="var-atencao">Precisa trabalhar (${r.trabalhar.length})</b>${lista(r.trabalhar, "ruim")}</div>
      <div><b>Em desenvolvimento (${r.desenvolvendo.length})</b>${lista(r.desenvolvendo, "")}</div>
    </div>
    ${r.naoAvaliadas ? `<p class="mudo pequeno" style="margin:10px 0 0">${r.naoAvaliadas} habilidade(s) ainda não avaliada(s).</p>` : ""}
  </section>`;
}

function abaHabilidades(a) {
  const ed = estado.habEdicao;
  if (!ed || ed.alunoId !== a.id) estado.habEdicao = { alunoId: a.id, notas: Object.fromEntries(HABILIDADES.map((h) => [h.id, notaHab(a, h.id)]).filter(([, n]) => n)), obs: "", alterado: false };
  const notas = estado.habEdicao.notas;
  const sp = situacaoSparring(a, estado.aulas);
  const editar = pode("alunos.editar");
  const tmp = Object.assign({}, a, { habilidades: notas, tecnicas: {} });
  const r = resumoHabilidades(tmp);
  const exigidas = new Set((progressoDe(a).tecnicas || []).map((t) => t.id));
  return `
  <section class="painel sparring ${sp.liberado ? "liberado" : ""}">
    <div><h3>Sparring</h3><p style="margin:6px 0 0">${esc(sp.texto)}</p>
      <p class="mudo pequeno" style="margin:4px 0 0">Regra do CT: mínimo de ${SPARRING_AULAS} aulas e aprovação do instrutor.</p></div>
    <div class="acoes">${editar ? (sp.liberado ? `<button class="btn" data-acao="revogarSparring" data-id="${esc(a.id)}">Revogar liberação</button>`
      : `<button class="btn prim" data-acao="liberarSparring" data-id="${esc(a.id)}" ${sp.podeLiberar ? "" : "disabled"}>${ic("graduacoes")} Liberar para sparring</button>`) : ""}</div>
  </section>
  ${resumoProfessorHtml(tmp)}
  <section class="secao">
    <div style="display:flex;flex-wrap:wrap;gap:12px;justify-content:space-between;align-items:center;margin-bottom:12px">
      <div><h2>Checklist de avaliação</h2><p class="mudo pequeno" style="margin:4px 0 0">Domínio geral: <b>${r.geral}%</b>. ★ = exigida para a próxima graduação.</p></div>
      ${editar ? `<div class="acoes"><button class="btn prim" data-acao="salvarHabilidades" data-id="${esc(a.id)}" ${estado.habEdicao.alterado ? "" : "disabled"}>${ic("salvar")} Salvar avaliação técnica</button></div>` : ""}
    </div>
    <div class="legenda-notas"><span><i class="n1"></i> Precisa trabalhar</span><span><i class="n2"></i> Em desenvolvimento</span><span><i class="n3"></i> Domina</span><span class="mudo">Clique de novo para limpar</span></div>
    ${CATEGORIAS_HAB.map((cat) => { const c = r.porCat.find((x) => x.id === cat.id);
      return `<details class="cat-hab" ${["iniciais", "fundamentos"].includes(cat.id) || c.avaliados ? "open" : ""}><summary><b>${esc(cat.nome)}</b>
        <span class="prog-cel" style="width:220px">${barraHtml(c.pct, c.pct >= 70 ? "var(--verde)" : c.pct >= 40 ? "var(--ouro)" : "var(--verm)")}<b>${c.pct}%</b></span></summary>
        <ul class="lista">${HABILIDADES.filter((h) => h.cat === cat.id).map((h) => `<li class="linha-chamada"><span class="principal"><b>${exigidas.has(h.id) ? "★ " : ""}${esc(h.nome)}</b></span>
          <span class="presenca notas" role="group" aria-label="${esc(h.nome)}">${[1, 2, 3].map((n) => `<button type="button" data-acao="notaHab" data-h="${esc(h.id)}" data-n="${n}"
            aria-pressed="${notas[h.id] === n}" ${editar ? "" : "disabled"}>${["Trabalhar", "Desenvolvendo", "Domina"][n - 1]}</button>`).join("")}</span></li>`).join("")}</ul></details>`; }).join("")}
    ${editar ? `<label class="campo" style="margin-top:14px"><span>Observações desta avaliação (o que priorizar nas próximas aulas)</span>
      <textarea class="inp" rows="2" maxlength="400" data-hab-obs>${esc(estado.habEdicao.obs)}</textarea></label>` : ""}
  </section>
  ${(a.avaliacoesTecnicas || []).length ? `<section class="secao"><h3 style="margin-bottom:10px">Histórico de avaliações técnicas</h3>
    <div class="tabela-wrap"><table class="tabela"><thead><tr><th>Data</th><th>Avaliador</th><th>Domínio geral</th>${CATEGORIAS_HAB.slice(0, 5).map((c) => `<th>${esc(c.nome.split(" ")[0])}</th>`).join("")}<th>Observações</th></tr></thead>
    <tbody style="cursor:default">${a.avaliacoesTecnicas.slice().reverse().map((t) => `<tr><td>${fmtData(t.data)}</td><td>${esc(t.avaliador || "—")}</td><td><b>${t.geral}%</b></td>
      ${CATEGORIAS_HAB.slice(0, 5).map((c) => `<td>${(t.resumo || {})[c.id] ?? "—"}%</td>`).join("")}<td>${esc(t.obs || "")}</td></tr>`).join("")}</tbody></table></div></section>` : ""}`;
}

/* ================================================================== avaliação física completa */
const campoMedida = (nome, rotulo, passo = "0.5") => `<label class="campo"><span>${rotulo}</span><input class="inp" type="number" name="${nome}" step="${passo}" min="10" max="250" inputmode="decimal"></label>`;

function abaAvaliacoesCompleta(a) {
  const lista = (a.avaliacoes || []).slice().sort((x, y) => String(x.data).localeCompare(String(y.data)));
  const ultima = lista[lista.length - 1];
  const c = analiseCorporal(a, ultima);
  return `
  <form class="painel" data-form="avaliacao" data-id="${esc(a.id)}" novalidate>
    <h3 style="margin-bottom:6px">Nova avaliação física</h3>
    <p class="mudo pequeno" style="margin:0 0 14px">Medidas em centímetros, com fita métrica e o aluno relaxado. Preencha só o que medir.</p>
    <div class="grade-form">
      <label class="campo"><span>Data *</span><input class="inp" type="date" name="data" value="${hojeISO()}" max="${hojeISO()}" required></label>
      <label class="campo"><span>Peso (kg)</span><input class="inp" type="number" name="peso" step="0.1" min="20" max="300" inputmode="decimal"></label>
      <label class="campo"><span>Altura (m)</span><input class="inp" type="number" name="altura" step="0.01" min="0.8" max="2.5" value="${esc(a.altura || "")}" inputmode="decimal"></label>
      <label class="campo"><span>% de gordura (se medido)</span><input class="inp" type="number" name="gordura" step="0.1" min="2" max="70" inputmode="decimal"></label>
    </div>
    <h4 class="sub-form">Tronco</h4>
    <div class="grade-form">${MEDIDAS_SIMPLES.map(([k, n]) => campoMedida(k, n)).join("")}</div>
    <h4 class="sub-form">Membros — lado direito e esquerdo</h4>
    <div class="pares">${MEDIDAS_PARES.map(([k, n]) => `<div class="par"><span>${n}</span>${campoMedida(k + "D", "Direito")}${campoMedida(k + "E", "Esquerdo")}</div>`).join("")}</div>
    <label class="campo" style="margin-top:14px"><span>Observações (condicionamento, metas)</span><input class="inp" name="obs" maxlength="300"></label>
    <div class="acoes" style="margin-top:16px"><button class="btn prim" type="submit">${ic("salvar")} Registrar avaliação</button></div>
  </form>
  ${ultima ? `<section class="painel secao" style="margin-top:16px"><h3 style="margin-bottom:12px">Análise da última avaliação (${fmtData(ultima.data)})</h3>
    <div class="placar acomp" style="margin-bottom:14px">
      <div><b>${c.imc ? numBr(c.imc, 1) : "—"}</b><span>IMC · ${esc(c.classeImc || "—")}</span></div>
      <div><b>${c.pesoMin ? `${numBr(c.pesoMin, 0)}–${numBr(c.pesoMax, 0)}` : "—"}</b><span>Peso adequado (kg)${c.acima ? ` · ${numBr(c.acima, 1)} kg acima` : c.abaixo ? ` · ${numBr(c.abaixo, 1)} kg abaixo` : ""}</span></div>
      <div><b class="${c.rcqElevada ? "var-atencao" : ""}">${c.rcq ? numBr(c.rcq, 2) : "—"}</b><span>Cintura / quadril</span></div>
      <div><b class="${c.rceElevada ? "var-atencao" : ""}">${c.rce ? numBr(c.rce, 2) : "—"}</b><span>Cintura / altura (ideal &lt; 0,50)</span></div>
    </div>
    ${c.alertas.length ? msgsHtml(c.alertas) : `<p class="mudo" style="margin:0">Indicadores dentro das referências.</p>`}
    ${c.assimetrias.length ? `<div class="tabela-wrap" style="margin-top:14px"><table class="tabela"><thead><tr><th>Medida</th><th>Direito</th><th>Esquerdo</th><th>Diferença</th></tr></thead><tbody style="cursor:default">
      ${c.assimetrias.map((x) => `<tr><td>${esc(x.nome)}</td><td>${numBr(x.d, 1)} cm</td><td>${numBr(x.e, 1)} cm</td>
        <td class="${x.pct >= 5 ? "var-atencao" : ""}">${x.pct ? `${numBr(x.pct, 1)}% (${x.maior} maior)` : "Iguais"}</td></tr>`).join("")}</tbody></table></div>` : ""}
    <p class="mudo pequeno" style="margin:12px 0 0">Referências: IMC (OMS), cintura/quadril acima de 0,90 (homens) ou 0,85 (mulheres), cintura/altura acima de 0,50. Indicadores de referência — não são diagnóstico.</p>
  </section>` : ""}
  <section class="secao">
    ${lista.length ? `<div class="tabela-wrap"><table class="tabela"><thead><tr><th>Data</th><th>Peso</th><th>IMC</th><th>Cintura</th><th>Quadril</th><th>Tórax</th><th>Braço D/E</th><th>Coxa D/E</th><th>Pant. D/E</th><th></th></tr></thead><tbody style="cursor:default">
      ${lista.slice().reverse().map((v) => { const par = (k) => { const d = valorMedida(v, k + "D"), e = valorMedida(v, k + "E"); return d || e ? `${d ? numBr(d, 1) : "—"} / ${e ? numBr(e, 1) : "—"}` : "—"; };
        const imc = calcularImc(v.peso, v.altura || a.altura);
        return `<tr><td>${fmtData(v.data)}</td><td>${v.peso ? numBr(v.peso, 1) : "—"}</td><td>${imc ? numBr(imc, 1) : "—"}</td><td>${v.cintura ? numBr(v.cintura, 1) : "—"}</td>
          <td>${valorMedida(v, "quadril") ? numBr(valorMedida(v, "quadril"), 1) : "—"}</td><td>${valorMedida(v, "torax") ? numBr(valorMedida(v, "torax"), 1) : "—"}</td>
          <td>${par("braco")}</td><td>${par("coxa")}</td><td>${par("panturrilha")}</td>
          <td>${pode("alunos.editar") ? `<button class="btn fant mini perigo" data-acao="excluirAvaliacao" data-id="${esc(a.id)}" data-av="${esc(v.id)}" aria-label="Excluir avaliação de ${fmtData(v.data)}">${ic("lixo")}</button>` : ""}</td></tr>`; }).join("")}
    </tbody></table></div>` : `<div class="lista">${vazioHtml("Nenhuma avaliação registrada", " Registre peso e medidas para acompanhar a evolução.")}</div>`}
  </section>`;
}

/* ================================================================== gráficos de evolução */
const OPCOES_GRAFICO = [["peso", "Peso"], ["imc", "IMC"], ["cintura", "Cintura"], ["quadril", "Quadril"], ["abdomen", "Abdômen"], ["torax", "Tórax"],
  ["braco", "Braço D/E"], ["bracoContraido", "Bíceps D/E"], ["coxa", "Coxa D/E"], ["panturrilha", "Panturrilha D/E"], ["gordura", "% gordura"], ["habilidades", "Domínio técnico"]];

function graficoMulti(series, unidade) {
  const todas = series.flatMap((s) => s.pontos);
  if (todas.length < 2) return `<p class="mudo pequeno">O gráfico aparece a partir de duas medições.</p>`;
  const datas = [...new Set(todas.map((p) => p.d))].sort();
  const W = 680, H = 230, pl = 46, pr = 16, pt = 22, pb = 30;
  const vs = todas.map((p) => p.v), min = Math.min(...vs), max = Math.max(...vs), mg = (max - min) * 0.2 || 1;
  const y0 = min - mg, y1 = max + mg;
  const x = (d) => pl + (datas.length === 1 ? (W - pl - pr) / 2 : (datas.indexOf(d) * (W - pl - pr)) / (datas.length - 1));
  const y = (v) => pt + (1 - (v - y0) / (y1 - y0)) * (H - pt - pb);
  const passo = Math.max(1, Math.ceil(datas.length / 8));
  return `<svg class="grafico" viewBox="0 0 ${W} ${H}" role="img" aria-label="Evolução (${esc(unidade)})">
    ${[y0, (y0 + y1) / 2, y1].map((v) => `<line x1="${pl}" x2="${W - pr}" y1="${y(v)}" y2="${y(v)}" style="stroke:var(--linha)"/>
      <text x="${pl - 8}" y="${y(v) + 4}" text-anchor="end" font-size="11" style="fill:var(--tinta-3)">${numBr(v, 1)}</text>`).join("")}
    ${datas.map((d, i) => i % passo === 0 || i === datas.length - 1 ? `<text x="${x(d)}" y="${H - 8}" text-anchor="middle" font-size="11" style="fill:var(--tinta-3)">${fmtData(d).slice(0, 5)}</text>` : "").join("")}
    ${series.map((s) => s.pontos.length ? `<polyline points="${s.pontos.map((p) => `${x(p.d).toFixed(1)},${y(p.v).toFixed(1)}`).join(" ")}" fill="none" style="stroke:${s.cor}" stroke-width="3" stroke-linejoin="round"/>
      ${s.pontos.map((p) => `<circle cx="${x(p.d)}" cy="${y(p.v)}" r="4.5" style="fill:var(--papel);stroke:${s.cor}" stroke-width="2.5"/>
        <text x="${x(p.d)}" y="${y(p.v) - 9}" text-anchor="middle" font-size="11.5" font-weight="600" style="fill:var(--tinta)">${numBr(p.v, 1)}</text>`).join("")}` : "").join("")}
  </svg>
  ${series.length > 1 ? `<div class="legenda-graf">${series.map((s) => `<span><i style="background:${s.cor}"></i>${esc(s.nome)}</span>`).join("")}</div>` : ""}`;
}

function seriesEvolucao(a, chave) {
  const lista = (a.avaliacoes || []).slice().sort((x, y) => String(x.data).localeCompare(String(y.data)));
  const de = (fn) => lista.map((v) => ({ d: v.data, v: fn(v) })).filter((p) => p.v != null && !isNaN(p.v) && p.v !== 0);
  if (chave === "peso") return { unidade: "kg", series: [{ nome: "Peso", cor: "var(--verm)", pontos: de((v) => v.peso) }] };
  if (chave === "imc") return { unidade: "IMC", series: [{ nome: "IMC", cor: "var(--azul)", pontos: de((v) => calcularImc(v.peso, v.altura || a.altura)) }] };
  if (chave === "gordura") return { unidade: "%", series: [{ nome: "% gordura", cor: "var(--b-cond)", pontos: de((v) => v.gordura) }] };
  if (chave === "habilidades") return { unidade: "%", series: [{ nome: "Domínio técnico", cor: "var(--verde)",
    pontos: (a.avaliacoesTecnicas || []).map((t) => ({ d: t.data, v: t.geral })) }] };
  if (MEDIDAS_PARES.some(([k]) => k === chave)) return { unidade: "cm", series: [
    { nome: "Direito", cor: "var(--verm)", pontos: de((v) => valorMedida(v, chave + "D")) },
    { nome: "Esquerdo", cor: "var(--azul)", pontos: de((v) => valorMedida(v, chave + "E")) }] };
  return { unidade: "cm", series: [{ nome: chave, cor: "var(--azul)", pontos: de((v) => valorMedida(v, chave)) }] };
}

function graficoEvolucaoHtml(a) {
  const atual = estado.grafEvol || "peso";
  const { unidade, series } = seriesEvolucao(a, atual);
  const nome = (OPCOES_GRAFICO.find(([k]) => k === atual) || [, ""])[1];
  return `<section class="painel secao" style="margin-top:16px">
    <div style="display:flex;flex-wrap:wrap;gap:10px;justify-content:space-between;align-items:center;margin-bottom:10px">
      <h3>Gráfico de evolução — ${esc(nome)}</h3>
      <div class="chips" role="group" aria-label="Escolha o gráfico">${OPCOES_GRAFICO.map(([k, n]) => `<button class="chip mini" aria-pressed="${k === atual}" data-acao="grafEvol" data-g="${k}">${n}</button>`).join("")}</div>
    </div>${graficoMulti(series, unidade)}</section>`;
}

/* ================================================================== financeiro */
function statusMensalidade(m, hoje = hojeISO()) {
  if (m.status === "paga") return { codigo: "paga", texto: `Paga em ${fmtData(m.pagoEm)}`, classe: "ok", dias: 0 };
  if (m.status === "isenta") return { codigo: "isenta", texto: "Isenta", classe: "", dias: 0 };
  if (m.status === "cancelada") return { codigo: "cancelada", texto: "Cancelada", classe: "", dias: 0 };
  const dias = diasEntre(m.vencimento, hoje);
  const alu = typeof alunoPorId === "function" ? alunoPorId(m.alunoId) : null;
  if (alu && alu.status === "Pausado" && alu.pausa && m.vencimento >= alu.pausa.inicio) return { codigo: "suspensa", texto: "Suspensa (matrícula pausada)", classe: "", dias: 0 };
  if (dias > 0) return { codigo: "atrasada", texto: `Atrasada há ${dias} dia${dias > 1 ? "s" : ""}`, classe: "alerta", dias };
  if (dias === 0) return { codigo: "hoje", texto: "Vence hoje", classe: "aviso-pill", dias: 0 };
  return { codigo: "aberta", texto: `Vence em ${-dias} dia${dias < -1 ? "s" : ""}`, classe: "", dias };
}
const valorLiquido = (m) => Math.max(0, Number(m.valor || 0) - Number(m.desconto || 0));

function situacaoFinanceira(alunoId) {
  const atrasadas = estado.mensalidades.filter((m) => m.alunoId === alunoId && statusMensalidade(m).codigo === "atrasada");
  return { emDebito: atrasadas.length > 0, qtd: atrasadas.length, total: atrasadas.reduce((s, m) => s + valorLiquido(m), 0),
    diasMax: atrasadas.reduce((s, m) => Math.max(s, statusMensalidade(m).dias), 0) };
}

function badgeFinanceiro(a) {
  if (!pode("financeiro")) return "";
  const s = situacaoFinanceira(a.id);
  if (s.emDebito) return `<span class="pill alerta">Em débito: ${reais(s.total)} · ${s.diasMax} dia(s)</span>`;
  if (a.mensalidade && a.mensalidade.isento) return `<span class="pill">Isento</span>`;
  return estado.mensalidades.some((m) => m.alunoId === a.id) ? `<span class="pill ok">Mensalidade em dia</span>` : "";
}

function linkCobranca(m, a) {
  const tel = String(a.telefone || "").replace(/\D/g, "");
  if (!tel) return "";
  const c = estado.config;
  const msg = `Olá, ${String(a.nome).split(" ")[0]}! Tudo bem? Lembrete do ${c.nomeCt}: a mensalidade de ${competenciaTexto(m.competencia)} (${reais(valorLiquido(m))}) ` +
    `venceu em ${fmtData(m.vencimento)}.${c.chavePix ? ` Chave Pix: ${c.chavePix}.` : ""} Qualquer dúvida, estamos à disposição. Obrigado!`;
  return `https://wa.me/${tel.length <= 11 ? "55" + tel : tel}?text=${encodeURIComponent(msg)}`;
}

function linhasMensalidades(lista, mostrarAluno = true) {
  return lista.map((m) => {
    const a = alunoPorId(m.alunoId) || { nome: "(aluno excluído)" };
    const st = statusMensalidade(m), link = st.codigo === "atrasada" || st.codigo === "hoje" ? linkCobranca(m, a) : "";
    return `<tr>${mostrarAluno ? `<td><button class="link-aluno" data-acao="abrirFinanceiroAluno" data-id="${esc(m.alunoId)}">${esc(a.nome)}</button></td>` : ""}
      <td>${esc(competenciaTexto(m.competencia))}</td><td>${fmtData(m.vencimento)}</td>
      <td>${reais(valorLiquido(m))}${m.desconto ? `<small class="mudo" style="display:block">desc. ${reais(m.desconto)}</small>` : ""}</td>
      <td><span class="pill ${st.classe}">${esc(st.texto)}</span>${m.forma ? `<small class="mudo" style="display:block">${esc(m.forma)}</small>` : ""}</td>
      <td><span class="acoes">${m.status === "aberta" ? `<button class="btn mini prim" data-acao="pagarMensalidade" data-id="${esc(m.id)}">Receber</button>
          ${link ? `<a class="btn mini" href="${esc(link)}" target="_blank" rel="noopener">${ic("zap")} Cobrar</a>` : ""}
          <button class="btn mini fant" data-acao="isentarMensalidade" data-id="${esc(m.id)}">Isentar</button>`
        : m.status === "paga" ? `<button class="btn mini" data-acao="reciboMensalidade" data-id="${esc(m.id)}">${ic("relatorios")} Recibo</button>
          <button class="btn mini fant" data-acao="reabrirMensalidade" data-id="${esc(m.id)}">Desfazer</button>`
        : `<button class="btn mini fant" data-acao="reabrirMensalidade" data-id="${esc(m.id)}">Reabrir</button>`}
        <button class="btn mini fant perigo" data-acao="excluirMensalidade" data-id="${esc(m.id)}" aria-label="Excluir mensalidade">${ic("lixo")}</button></span></td></tr>`;
  }).join("");
}

function abaFinanceiroAluno(a) {
  const p = a.mensalidade || {};
  const lista = estado.mensalidades.filter((m) => m.alunoId === a.id).sort((x, y) => String(y.competencia).localeCompare(String(x.competencia)));
  const s = situacaoFinanceira(a.id);
  const pago = lista.filter((m) => m.status === "paga").reduce((t, m) => t + Number(m.valorPago || 0), 0);
  return `<section class="placar acomp" aria-label="Resumo financeiro">
      <div><b>${p.isento ? "Isento" : p.valor ? reais(p.valor) : "—"}</b><span>Mensalidade${p.dia ? ` · vence dia ${p.dia}` : ""}</span></div>
      <div><b class="${s.emDebito ? "var-atencao" : "var-bom"}">${s.emDebito ? reais(s.total) : "Em dia"}</b><span>${s.emDebito ? `${s.qtd} em atraso · ${s.diasMax} dia(s)` : "Situação"}</span></div>
      <div><b>${reais(pago)}</b><span>Total já pago</span></div>
      <div><b>${lista.filter((m) => m.status === "paga").length}</b><span>Mensalidades pagas</span></div>
    </section>
    ${!p.valor && !p.isento ? `<div class="aviso info secao" style="margin-top:16px">${ic("info")}<div>Defina o valor e o dia de vencimento em <b>Editar → Mensalidade</b> para o sistema gerar as cobranças automaticamente.</div></div>` : ""}
    <section class="secao"><div style="display:flex;justify-content:space-between;align-items:baseline;gap:10px;margin-bottom:12px"><h3>Mensalidades</h3>
      <button class="btn mini" data-acao="gerarMensalidades">${ic("outro")} Atualizar cobranças</button></div>
    ${lista.length ? `<div class="tabela-wrap"><table class="tabela"><thead><tr><th>Competência</th><th>Vencimento</th><th>Valor</th><th>Situação</th><th></th></tr></thead>
      <tbody style="cursor:default">${linhasMensalidades(lista, false)}</tbody></table></div>`
      : `<div class="lista">${vazioHtml("Nenhuma mensalidade", " As cobranças são geradas automaticamente a partir do início da cobrança definido no cadastro.")}</div>`}</section>`;
}

function serieFinanceira(meses = 12) {
  const hoje = new Date(), out = [];
  for (let i = meses - 1; i >= 0; i--) {
    const d = new Date(hoje.getFullYear(), hoje.getMonth() - i, 1);
    const chave = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const recebido = estado.mensalidades.filter((m) => m.status === "paga" && String(m.pagoEm).startsWith(chave)).reduce((s, m) => s + Number(m.valorPago || 0), 0);
    const previsto = estado.mensalidades.filter((m) => m.competencia === chave && m.status !== "isenta" && m.status !== "cancelada").reduce((s, m) => s + valorLiquido(m), 0);
    const despesas = estado.despesas.filter((x) => String(x.data).startsWith(chave)).reduce((s, x) => s + Number(x.valor), 0);
    out.push({ chave, rotulo: `${MESES_CURTOS[d.getMonth()]}/${String(d.getFullYear()).slice(2)}`, recebido, previsto, despesas });
  }
  return out;
}

function graficoFinanceiro(serie) {
  const W = 760, H = 240, pl = 58, pr = 10, pt = 16, pb = 30;
  const max = Math.max(1, ...serie.flatMap((s) => [s.recebido, s.previsto, s.despesas]));
  const larg = (W - pl - pr) / serie.length, y = (v) => pt + (1 - v / max) * (H - pt - pb);
  return `<svg class="grafico" viewBox="0 0 ${W} ${H}" role="img" aria-label="Receitas e despesas por mês">
    ${[0, max / 2, max].map((v) => `<line x1="${pl}" x2="${W - pr}" y1="${y(v)}" y2="${y(v)}" style="stroke:var(--linha)"/>
      <text x="${pl - 6}" y="${y(v) + 4}" text-anchor="end" font-size="10.5" style="fill:var(--tinta-3)">${Math.round(v).toLocaleString("pt-BR")}</text>`).join("")}
    ${serie.map((s, i) => { const x = pl + i * larg, w = larg * 0.32;
      return `<rect x="${x + larg * 0.14}" y="${y(s.recebido)}" width="${w}" height="${y(0) - y(s.recebido)}" rx="2" style="fill:var(--verde)"><title>Recebido ${reais(s.recebido)}</title></rect>
        <rect x="${x + larg * 0.14 + w + 2}" y="${y(s.despesas)}" width="${w}" height="${y(0) - y(s.despesas)}" rx="2" style="fill:var(--verm)"><title>Despesas ${reais(s.despesas)}</title></rect>
        <line x1="${x + larg * 0.08}" x2="${x + larg * 0.92}" y1="${y(s.previsto)}" y2="${y(s.previsto)}" style="stroke:var(--ouro)" stroke-width="2.5" stroke-dasharray="5 3"><title>Previsto ${reais(s.previsto)}</title></line>
        <text x="${x + larg / 2}" y="${H - 9}" text-anchor="middle" font-size="10.5" style="fill:var(--tinta-3)">${s.rotulo}</text>`; }).join("")}
  </svg><div class="legenda-graf"><span><i style="background:var(--verde)"></i>Recebido</span><span><i style="background:var(--verm)"></i>Despesas</span>
    <span><i style="background:var(--ouro)"></i>Previsto (mensalidades do mês)</span></div>`;
}

function viewFinanceiro() {
  if (!pode("financeiro")) return `<div class="topo"><h1>Financeiro</h1></div><p>Seu perfil não tem acesso ao financeiro.</p>`;
  const aba = estado.abaFin || "geral";
  const abas = [["geral", "Visão geral"], ["mensalidades", "Mensalidades"], ["despesas", "Despesas"]];
  return `<div class="topo"><div><h1>Financeiro</h1><p>Mensalidades geradas automaticamente pelo dia de vencimento de cada aluno. O sistema conta os dias e mostra quem está em débito.</p></div>
    <div class="acoes"><button class="btn" data-acao="gerarMensalidades">${ic("outro")} Atualizar cobranças</button>
      <a class="btn" href="/api/exportar/mensalidades.csv">${ic("baixar")} Planilha</a></div></div>
  <div class="abas" role="tablist">${abas.map(([id, n]) => `<button role="tab" aria-selected="${aba === id}" data-acao="abaFin" data-aba="${id}">${n}</button>`).join("")}</div>
  ${aba === "mensalidades" ? finMensalidades() : aba === "despesas" ? finDespesas() : finGeral()}`;
}

function finGeral() {
  const mes = hojeISO().slice(0, 7), serie = serieFinanceira(12), atual = serie[serie.length - 1];
  const abertasVencidas = estado.mensalidades.filter((m) => statusMensalidade(m).codigo === "atrasada");
  const devedores = [...new Set(abertasVencidas.map((m) => m.alunoId))].map((id) => ({ a: alunoPorId(id), s: situacaoFinanceira(id) }))
    .filter((x) => x.a).sort((x, y) => y.s.diasMax - x.s.diasMax);
  const doMes = estado.mensalidades.filter((m) => m.competencia === mes && !["isenta", "cancelada"].includes(m.status));
  const pagasMes = doMes.filter((m) => m.status === "paga").length;
  const inad = doMes.length ? Math.round(((doMes.length - pagasMes) * 100) / doMes.length) : null;
  const ativos = estado.alunos.filter((a) => emAtividade(a));
  const semValor = ativos.filter((a) => !a.mensalidade || (!a.mensalidade.valor && !a.mensalidade.isento)).length;
  const formas = {};
  estado.mensalidades.filter((m) => m.status === "paga" && String(m.pagoEm).startsWith(mes)).forEach((m) => { formas[m.forma || "Outro"] = (formas[m.forma || "Outro"] || 0) + Number(m.valorPago || 0); });
  const resultado = atual.recebido - atual.despesas;
  const ticket = pagasMes ? atual.recebido / Math.max(1, estado.mensalidades.filter((m) => m.status === "paga" && String(m.pagoEm).startsWith(mes)).length) : 0;
  return `<section class="placar fin-strip" aria-label="Resumo do mês">
      <div><b class="var-bom">${reais(atual.recebido)}</b><span>Recebido em ${competenciaTexto(mes)}</span></div>
      <div><b>${reais(atual.previsto)}</b><span>Previsto no mês</span></div>
      <div><b class="${abertasVencidas.length ? "var-atencao" : ""}">${reais(abertasVencidas.reduce((s, m) => s + valorLiquido(m), 0))}</b><span>Em atraso · ${devedores.length} aluno(s)</span></div>
      <div><b class="${resultado < 0 ? "var-atencao" : ""}">${reais(resultado)}</b><span>Resultado do mês (recebido − despesas)</span></div>
    </section>
    <div class="duas secao">
      <section class="painel"><h3 style="margin-bottom:6px">Indicadores</h3><dl class="dados">
        ${dadoHtml("Inadimplência do mês", inad != null ? `${inad}% (${doMes.length - pagasMes} de ${doMes.length})` : "—")}
        ${dadoHtml("Ticket médio", ticket ? reais(ticket) : "—")}${dadoHtml("Despesas do mês", reais(atual.despesas))}
        ${dadoHtml("Alunos ativos sem mensalidade definida", semValor)}
        ${dadoHtml("Formas de pagamento (mês)", Object.entries(formas).map(([f, v]) => `${f}: ${reais(v)}`).join(" · ") || "—")}</dl></section>
      <section class="painel"><h3 style="margin-bottom:10px">Em débito</h3>
        ${devedores.length ? `<ul class="itens">${devedores.slice(0, 8).map(({ a, s }) => `<li><span><button class="link-aluno" data-acao="abrirFinanceiroAluno" data-id="${esc(a.id)}">${esc(a.nome)}</button>
          <small class="mudo" style="display:block">${s.qtd} mensalidade(s) · ${s.diasMax} dia(s) de atraso</small></span><b class="var-atencao">${reais(s.total)}</b></li>`).join("")}</ul>`
        : `<p class="mudo" style="margin:0">Nenhum aluno em débito. 👏</p>`}</section>
    </div>
    <section class="painel secao" style="margin-top:22px"><h3 style="margin-bottom:10px">Últimos 12 meses</h3>${graficoFinanceiro(serie)}</section>`;
}

function finMensalidades() {
  const f = estado.filtroFin || (estado.filtroFin = { mes: hojeISO().slice(0, 7), status: "", busca: "" });
  const termo = f.busca.trim().toLowerCase();
  const lista = estado.mensalidades.filter((m) => {
    const a = alunoPorId(m.alunoId), st = statusMensalidade(m).codigo;
    if (f.status === "atrasada" ? st !== "atrasada" : f.mes && m.competencia !== f.mes) return false;
    if (f.status && f.status !== "atrasada" && (f.status === "aberta" ? !["aberta", "hoje", "atrasada"].includes(st) : m.status !== f.status)) return false;
    return !termo || (a && a.nome.toLowerCase().includes(termo));
  }).sort((x, y) => String(x.vencimento).localeCompare(String(y.vencimento)) || String((alunoPorId(x.alunoId) || {}).nome).localeCompare(String((alunoPorId(y.alunoId) || {}).nome)));
  const total = (fn) => reais(lista.filter(fn).reduce((s, m) => s + (m.status === "paga" ? Number(m.valorPago || 0) : valorLiquido(m)), 0));
  return `<div class="barra-filtros">
      <label class="campo" style="flex:none"><span class="sr-only">Mês</span><input class="inp" type="month" data-fin="mes" value="${esc(f.mes)}" ${f.status === "atrasada" ? "disabled" : ""}></label>
      <label class="busca"><span class="sr-only">Buscar aluno</span>${ic("busca")}<input class="inp" type="search" placeholder="Buscar aluno" value="${esc(f.busca)}" data-filtro="fin.busca"></label>
      <div class="chips">${[["", "Todas"], ["aberta", "Em aberto"], ["atrasada", "Atrasadas (todos os meses)"], ["paga", "Pagas"], ["isenta", "Isentas"]].map(([v, t]) =>
        `<button class="chip" aria-pressed="${f.status === v}" data-acao="filtroFinStatus" data-s="${v}">${t}</button>`).join("")}</div></div>
    <p class="mudo pequeno">${lista.length} mensalidade(s) · recebido ${total((m) => m.status === "paga")} · em aberto ${total((m) => m.status === "aberta")}</p>
    ${lista.length ? `<div class="tabela-wrap"><table class="tabela"><thead><tr><th>Aluno</th><th>Competência</th><th>Vencimento</th><th>Valor</th><th>Situação</th><th></th></tr></thead>
      <tbody style="cursor:default">${linhasMensalidades(lista)}</tbody></table></div>`
      : `<div class="lista">${vazioHtml("Nenhuma mensalidade nesta seleção", " Defina valor e vencimento no cadastro dos alunos e clique em “Atualizar cobranças”.")}</div>`}`;
}

function finDespesas() {
  const mes = (estado.filtroFin && estado.filtroFin.mesDesp) || hojeISO().slice(0, 7);
  const lista = estado.despesas.filter((d) => String(d.data).startsWith(mes)).sort((x, y) => String(y.data).localeCompare(String(x.data)));
  const total = lista.reduce((s, d) => s + Number(d.valor), 0);
  const porCat = {};
  lista.forEach((d) => { porCat[d.categoria || "Outros"] = (porCat[d.categoria || "Outros"] || 0) + Number(d.valor); });
  return `<form class="painel" data-form="despesa" novalidate><h3 style="margin-bottom:12px">Lançar despesa</h3>
      <div class="grade-form">
        <label class="campo"><span>Data *</span><input class="inp" type="date" name="data" value="${hojeISO()}" max="${hojeISO()}" required></label>
        <label class="campo largo"><span>Descrição *</span><input class="inp" name="descricao" maxlength="120" required placeholder="Ex.: aluguel do espaço"></label>
        <label class="campo"><span>Categoria</span><select class="inp" name="categoria">${CATEGORIAS_DESPESA.map((c) => `<option>${c}</option>`).join("")}</select></label>
        <label class="campo"><span>Valor (R$) *</span><input class="inp" type="number" name="valor" step="0.01" min="0.01" required inputmode="decimal"></label>
      </div><div class="acoes" style="margin-top:14px"><button class="btn prim" type="submit">${ic("mais")} Lançar despesa</button></div></form>
    <div class="barra-filtros secao"><label class="campo" style="flex:none"><span>Mês</span><input class="inp" type="month" data-fin="mesDesp" value="${esc(mes)}"></label>
      <p style="margin:18px 0 0"><b>Total: ${reais(total)}</b> ${Object.entries(porCat).map(([c, v]) => `<span class="pill">${esc(c)}: ${reais(v)}</span>`).join(" ")}</p></div>
    ${lista.length ? `<div class="tabela-wrap"><table class="tabela"><thead><tr><th>Data</th><th>Descrição</th><th>Categoria</th><th>Valor</th><th></th></tr></thead><tbody style="cursor:default">
      ${lista.map((d) => `<tr><td>${fmtData(d.data)}</td><td>${esc(d.descricao)}</td><td>${esc(d.categoria || "—")}</td><td>${reais(d.valor)}</td>
        <td><button class="btn fant mini perigo" data-acao="excluirDespesa" data-id="${esc(d.id)}" aria-label="Excluir despesa">${ic("lixo")}</button></td></tr>`).join("")}</tbody></table></div>`
      : `<div class="lista">${vazioHtml("Nenhuma despesa neste mês", " Lance aluguel, contas e compras para ver o resultado do CT.")}</div>`}`;
}

function formPagamentoHtml(m) {
  const a = alunoPorId(m.alunoId) || { nome: "" };
  return `<p class="mudo" style="margin-top:0">${esc(a.nome)} — mensalidade de ${esc(competenciaTexto(m.competencia))}, vencimento ${fmtData(m.vencimento)}.</p>
  <div class="grade-form">
    <label class="campo"><span>Data do pagamento *</span><input class="inp" type="date" name="pagoEm" value="${hojeISO()}" max="${hojeISO()}" required></label>
    <label class="campo"><span>Desconto (R$)</span><input class="inp" type="number" name="desconto" step="0.01" min="0" max="${m.valor}" value="${m.desconto || 0}"></label>
    <label class="campo"><span>Valor recebido (R$) *</span><input class="inp" type="number" name="valorPago" step="0.01" min="0" value="${valorLiquido(m)}" required></label>
    <label class="campo"><span>Forma de pagamento</span><select class="inp" name="forma">${FORMAS_PAGAMENTO.map((x) => `<option>${x}</option>`).join("")}</select></label>
    <label class="campo largo"><span>Observação</span><input class="inp" name="obs" maxlength="200" value="${esc(m.obs || "")}"></label>
  </div><input type="hidden" name="id" value="${esc(m.id)}">`;
}
