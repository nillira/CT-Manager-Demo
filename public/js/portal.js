"use strict";
/* =========================================================================
   PORTAL DO ALUNO — o aluno entra com a matrícula e vê só o próprio desempenho (somente leitura).
   Os dados vêm de /api/portal, que já entrega apenas o que pertence a este aluno.
   ========================================================================= */
async function entrarNoPortal() {
  try { Store.aplicar(await Api.req("GET", "/api/portal")); }
  catch (e) {
    if (e.trocarSenha) { mostrarTrocaSenha(); return; }
    mostrarLogin(e.status === 401 ? "" : e.message); return;
  }
  clearInterval(Store.timer);   // o portal não consulta /api/versao: o aluno atualiza pelo botão ou ao reabrir
  $("#tela-login").hidden = true; $("#tela-login").innerHTML = "";
  $(".app").hidden = true;
  $("#portal").hidden = false;
  renderPortal();
}

const meuCadastro = () => estado.alunos[0] || null;

function statCard(valor, rotulo, dica = "") {
  return `<div class="pt-stat"><b>${esc(valor)}</b><span>${esc(rotulo)}</span>${dica ? `<small>${esc(dica)}</small>` : ""}</div>`;
}

function barrasMensais(a) {
  const meses = frequenciaMensal(a.id, estado.aulas, 6);
  const maximo = Math.max(1, ...meses.map((m) => m.presencas + m.faltas));
  return `<div class="pt-barras" role="img" aria-label="Presenças nos últimos 6 meses">${meses.map((m) => `
    <div class="pt-barra"><div class="pt-coluna" title="${m.presencas} presença(s), ${m.faltas} falta(s)">
      <i class="pt-p" style="height:${(m.presencas / maximo) * 100}%"></i><i class="pt-f" style="height:${(m.faltas / maximo) * 100}%"></i></div>
      <b>${m.presencas}</b><span>${esc(m.rotulo)}</span></div>`).join("")}</div>
    <p class="mudo pequeno" style="margin:8px 0 0"><span class="pt-leg pt-p"></span> presenças <span class="pt-leg pt-f"></span> faltas</p>`;
}

function portalGraduacao(a) {
  const p = progressoDe(a);
  if (!p.atual) return `<p class="mudo">Sua graduação ainda não foi definida. Fale com o professor.</p>`;
  const topo = `<div style="display:flex;gap:14px;align-items:center;flex-wrap:wrap">${prajiedHtml(p.atual, true)}
    <div><b style="font-size:18px">${esc(p.atual ? p.atual.nome : "Sem graduação")}</b>${a.dataGraduacao ? `<div class="mudo pequeno">desde ${fmtData(a.dataGraduacao)}</div>` : ""}</div></div>`;
  if (p.maximo) return topo + `<p style="margin:14px 0 0">${esc(p.mensagem)}</p>`;
  const linha = (rotulo, feito, total, unidade) => `<li><span>${esc(rotulo)}</span><b>${feito}/${total}${unidade}</b>
    ${barraHtml(total ? Math.min(100, Math.round((feito / total) * 100)) : 100, feito >= total ? "var(--verde)" : "var(--ouro)")}</li>`;
  return `${topo}
    <p style="margin:16px 0 6px">Próxima: <b>${esc(p.proxima.nome)}</b> — ${p.progresso}% do caminho</p>${barraHtml(p.progresso)}
    <ul class="pt-reqs">
      ${linha("Aulas desde a última graduação", Math.min(p.aulasFeitas, p.proxima.aulasMin), p.proxima.aulasMin, "")}
      ${p.proxima.mesesMin ? linha("Tempo de treino", Math.min(p.meses, p.proxima.mesesMin), p.proxima.mesesMin, " meses") : ""}
      ${p.tecnicas.length ? linha("Técnicas dominadas", p.aprovadas, p.tecnicas.length, "") : ""}</ul>
    ${p.tecnicas.length ? `<details class="pt-det"><summary>Ver técnicas exigidas</summary><ul class="pt-tecs">${p.tecnicas.map((t) =>
      `<li class="${t.nota === 3 ? "ok" : ""}"><span aria-hidden="true">${t.nota === 3 ? "✓" : t.nota ? "◐" : "○"}</span> ${esc(t.nome)}</li>`).join("")}</ul></details>` : ""}
    <p class="mudo pequeno" style="margin:12px 0 0">${p.requisitosOk ? "Você já cumpre os requisitos mínimos — converse com o professor sobre o exame." : esc(p.mensagem)}</p>`;
}

function portalHabilidades(a) {
  const r = resumoHabilidades(a);
  if (r.porCat.every((c) => !c.avaliados)) return `<p class="mudo">Suas habilidades ainda não foram avaliadas pelo professor.</p>`;
  return `<div class="pt-habs">${r.porCat.map((c) => `<div><span>${esc(c.nome)}</span><b>${c.pct}%</b>${barraHtml(c.pct, "var(--azul)")}</div>`).join("")}</div>
    <p class="mudo pequeno" style="margin:10px 0 0">${r.domina.length} habilidade(s) dominada(s), ${r.desenvolvendo.length} em desenvolvimento.</p>
    ${r.trabalhar.length ? `<details class="pt-det"><summary>Para melhorar (${r.trabalhar.length})</summary><ul class="pt-tecs">${r.trabalhar.map((h) => `<li>${esc(h.nome)}</li>`).join("")}</ul></details>` : ""}`;
}

function portalCorpo(a) {
  const av = (a.avaliacoes || []).slice().sort((x, y) => String(x.data).localeCompare(String(y.data)));
  if (!av.length) return `<p class="mudo">Nenhuma medida registrada ainda.</p>`;
  const u = av[av.length - 1], primeira = av[0], pesos = av.filter((v) => v.peso).map((v) => ({ d: v.data, v: v.peso }));
  const variacao = pesos.length > 1 ? pesos[pesos.length - 1].v - pesos[0].v : null;
  return `<dl class="dados">${dadoHtml("Última medição", fmtData(u.data))}${dadoHtml("Peso", u.peso ? `${numBr(u.peso, 1)} kg` : "")}
    ${dadoHtml("Cintura", u.cintura ? `${numBr(u.cintura, 1)} cm` : "")}${dadoHtml("Gordura corporal", u.gordura ? `${numBr(u.gordura, 1)}%` : "")}
    ${variacao !== null ? dadoHtml(`Desde ${fmtData(primeira.data)}`, `${variacao > 0 ? "+" : ""}${numBr(variacao, 1)} kg`) : ""}</dl>
    ${pesos.length > 1 ? `<div style="margin-top:10px">${graficoLinha(pesos, "kg", "var(--azul)")}</div>` : ""}`;
}

function portalFinanceiro(a) {
  const m = a.mensalidade;
  if (!m || m.isento || !(Number(m.valor) > 0)) return `<p class="mudo">Sem mensalidade a pagar.</p>`;
  const lista = estado.mensalidades.slice().sort((x, y) => y.vencimento.localeCompare(x.vencimento));
  const abertas = lista.filter((x) => ["aberta", "atrasada", "hoje"].includes(statusMensalidade(x).codigo)).sort((x, y) => x.vencimento.localeCompare(y.vencimento));
  const prox = abertas[0];
  const st = prox ? statusMensalidade(prox) : null;
  const pix = (estado.config || {}).chavePix;
  const resumo = a.status === "Pausado" ? `<div class="aviso info">${ic("pause")}<div>Sua matrícula está pausada: <b>não há cobrança</b> enquanto você estiver fora. Os dias já pagos voltam a contar quando você retornar.</div></div>`
    : prox ? `<div class="pt-prox ${st.codigo === "atrasada" ? "atraso" : ""}"><span>${st.codigo === "atrasada" ? "Em atraso" : "Próximo vencimento"}</span>
        <b>${fmtData(prox.vencimento)}</b><span>${reais(valorLiquido(prox))} · ${esc(st.texto)}</span></div>`
      : `<div class="pt-prox ok"><span>Situação</span><b>Em dia</b><span>Nenhuma mensalidade em aberto.</span></div>`;
  return `${resumo}${pix && a.status !== "Pausado" ? `<p class="pequeno" style="margin:12px 0 0">Pagamento por Pix: <b style="user-select:all">${esc(pix)}</b></p>` : ""}
    ${lista.length ? `<ul class="pt-lista">${lista.slice(0, 6).map((x) => { const s = statusMensalidade(x);
      return `<li><span>${esc(competenciaTexto(x.competencia))}</span><span>${reais(valorLiquido(x))}</span><span class="pill ${s.classe === "ok" ? "ok" : s.classe === "alerta" ? "alerta" : ""}">${esc(s.codigo === "paga" ? "Paga" : s.texto)}</span></li>`; }).join("")}</ul>` : ""}`;
}

function portalAulas(a) {
  const ultimas = estado.aulas.slice().sort((x, y) => (y.data + (y.horario || "")).localeCompare(x.data + (x.horario || ""))).slice(0, 10);
  if (!ultimas.length) return `<p class="mudo">Nenhuma aula registrada ainda.</p>`;
  const nome = { P: "Presente", F: "Faltou", J: "Falta justificada" };
  return `<ul class="pt-lista">${ultimas.map((x) => { const s = (x.presencas || {})[a.id];
    return `<li><span>${fmtData(x.data)}${x.horario ? ` · ${esc(x.horario)}` : ""}</span><span>${esc(x.turma || "")}</span><span class="pill ${s === "P" ? "ok" : s === "F" ? "alerta" : ""}">${nome[s] || "—"}</span></li>`; }).join("")}</ul>`;
}

function renderPortal() {
  const raiz = $("#portal"), a = meuCadastro();
  if (!raiz) return;
  if (!a) { raiz.innerHTML = `<div class="pt-wrap"><p>Cadastro não encontrado.</p><button class="btn" data-acao="sair">Sair</button></div>`; return; }
  const ct = estado.config || {};
  const st = estatisticasPresenca(a.id, estado.aulas), seq = sequenciaPresencas(a.id, estado.aulas);
  const desde30 = isoMenosDias(30), em30 = estatisticasPresenca(a.id, estado.aulas, desde30);
  const exames = (a.exames || []).slice().sort((x, y) => String(y.data).localeCompare(String(x.data)));
  const turmas = nomesTurmas(a);
  raiz.innerHTML = `
  <header class="pt-topo"><div class="pt-marca"><span class="marca-selo" aria-hidden="true">CT</span><b>${esc(ct.nomeCt || "CT Manager")}</b></div>
    <div class="acoes"><button class="btn mini" data-acao="portalAtualizar" aria-label="Atualizar dados">Atualizar</button>
      <button class="btn mini" data-acao="minhaSenha">Alterar senha</button><button class="btn mini" data-acao="sair">${ic("sair")} Sair</button></div></header>
  <main class="pt-wrap" id="portal-conteudo" tabindex="-1">
    <section class="pt-hero">${avatarHtml(a)}
      <div><h1>Olá, ${esc((a.apelido || a.nome).split(" ")[0])}!</h1>
        <div class="meta"><span>Matrícula nº ${String(a.numero || "").padStart(4, "0")}</span>${faixaHtml(a.nivel)}<span>${esc(a.graduacao || "Sem graduação")}</span>${pillSituacao(a)}</div>
        ${turmas.length ? `<div class="meta">${turmas.map((n) => `<span class="pill">${esc(n)}</span>`).join("")}</div>` : ""}</div></section>
    ${a.status === "Pausado" && a.pausa ? `<div class="aviso info" role="status">${ic("pause")}<div><b>Matrícula pausada desde ${fmtData(a.pausa.inicio)}</b> (${esc(a.pausa.motivo)})${a.pausa.previsao ? ` · previsão de volta: ${fmtData(a.pausa.previsao)}` : ""}.<br>Quando voltar, é só avisar o CT.</div></div>` : ""}
    <div class="pt-placar">${statCard(st.presencas, "aulas feitas", `${em30.presencas} nos últimos 30 dias`)}${statCard(st.pct == null ? "—" : `${st.pct}%`, "frequência", "presentes ÷ (presentes + faltas)")}
      ${statCard(seq, seq === 1 ? "aula seguida" : "aulas seguidas", "sem faltar")}${statCard(st.ultimaPresenca ? fmtData(st.ultimaPresenca).slice(0, 5) : "—", "última aula")}</div>
    <section class="painel"><h2>Graduação</h2>${portalGraduacao(a)}</section>
    <section class="painel"><h2>Frequência</h2>${barrasMensais(a)}</section>
    <section class="painel"><h2>Habilidades</h2>${portalHabilidades(a)}</section>
    <section class="painel"><h2>Corpo e medidas</h2>${portalCorpo(a)}</section>
    ${exames.length ? `<section class="painel"><h2>Exames de graduação</h2><ul class="pt-lista">${exames.map((e) => `<li><span>${fmtData(e.data)}</span><span>${esc(e.graduacaoNome || "")}</span><span class="pill ${e.resultado === "Aprovado" ? "ok" : ""}">${esc(e.resultado)}</span></li>`).join("")}</ul></section>` : ""}
    <section class="painel"><h2>Mensalidade</h2>${portalFinanceiro(a)}</section>
    <section class="painel"><h2>Últimas aulas</h2>${portalAulas(a)}</section>
    <p class="mudo pequeno" style="text-align:center;margin:8px 0 24px">${esc(ct.nomeCt || "")}${ct.telefone ? ` · ${esc(ct.telefone)}` : ""}<br>Dados somente para consulta. Para corrigir algo, fale com o professor.</p>
  </main>`;
}

Object.assign(ACOES, {
  portalAtualizar: async () => {
    try { Store.aplicar(await Api.req("GET", "/api/portal")); renderPortal(); toast("Dados atualizados."); } catch (e) { Store.tratarErro(e); }
  },
});
