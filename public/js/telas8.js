"use strict";
/* =========================================================================
   TELAS (parte 8): pausa de matrícula e acesso do aluno ao portal
   ========================================================================= */
const pillSituacao = (a) => a.status === "Inativo" ? `<span class="pill">Inativo</span>`
  : a.status === "Pausado" ? `<span class="pill aviso-pill">Pausado</span>` : `<span class="pill ok">Ativo</span>`;

const diasTexto = (n) => `${n} dia${n === 1 ? "" : "s"}`;

function botaoPausaHtml(a) {
  if (!pode("pausas")) return "";
  if (a.status === "Pausado") return `<button class="btn prim" data-acao="retomarMatricula" data-id="${esc(a.id)}">${ic("play")} Retomar matrícula</button>`;
  if (a.status === "Inativo") return "";
  return `<button class="btn" data-acao="pausarMatricula" data-id="${esc(a.id)}">${ic("pause")} Pausar matrícula</button>`;
}

function bannerPausaHtml(a) {
  if (a.status !== "Pausado" || !a.pausa) return "";
  const p = a.pausa, fora = Math.max(0, dias_entre(p.inicio, hojeISO()));
  const previsao = p.previsao ? ` · previsão de retorno: <b>${fmtData(p.previsao)}</b>${p.previsao < hojeISO() ? " (já passou)" : ""}` : "";
  return `<div class="aviso info" style="margin-top:14px" role="status">${ic("pause")}
    <div style="flex:1"><b>Matrícula pausada desde ${fmtData(p.inicio)}</b> (${diasTexto(fora)} fora) — ${esc(p.motivo)}${previsao}
      <div class="mudo pequeno" style="margin-top:4px">${esc(p.obs || "")}${p.obs ? " · " : ""}Sem cobrança enquanto estiver pausada. Os dias já pagos voltam a correr quando o aluno retornar.</div></div>
    ${pode("pausas") ? `<span class="acoes"><button class="btn mini prim" data-acao="retomarMatricula" data-id="${esc(a.id)}">Retomar</button>
      <button class="btn mini" data-acao="cancelarPausa" data-id="${esc(a.id)}" title="Use só se a pausa foi lançada por engano">Lançada por engano</button></span>` : ""}</div>`;
}

function historicoPausasHtml(a) {
  const h = (a.pausas || []).slice().reverse();
  if (!h.length) return "";
  return `<section class="painel secao" style="margin-top:16px"><h3 style="margin-bottom:6px">Pausas anteriores</h3>
    <p class="mudo pequeno" style="margin:0 0 10px">O tempo parado não conta como tempo de treino para a próxima graduação.</p>
    <div class="tabela-wrap"><table class="tabela"><thead><tr><th>Período</th><th>Fora</th><th>Motivo</th>${pode("financeiro") ? "<th>Próx. vencimento ao voltar</th>" : ""}</tr></thead><tbody style="cursor:default">
    ${h.map((x) => `<tr><td>${fmtData(x.inicio)} a ${fmtData(x.fim)}</td><td>${diasTexto(x.dias)}</td><td>${esc(x.motivo)}${x.obs ? ` <span class="mudo">— ${esc(x.obs)}</span>` : ""}</td>
      ${pode("financeiro") ? `<td>${x.proximoVencimento ? fmtData(x.proximoVencimento) : "—"}</td>` : ""}</tr>`).join("")}</tbody></table></div></section>`;
}

function painelAcessoHtml(a) {
  if (!pode("acessoAlunos")) return "";
  const ac = (estado.acessos || {})[a.id];
  const login = a.numero ? String(a.numero) : "";
  const nomeInicial = (typeof senhaPadraoAluno === "function") ? senhaPadraoAluno(a.nome) : "";
  return `<section class="painel secao" style="margin-top:16px"><div style="display:flex;flex-wrap:wrap;justify-content:space-between;gap:10px;align-items:baseline">
      <h3>Acesso do aluno ao portal</h3>
      ${ac ? `<span class="pill ${ac.ativo ? "ok" : ""}">${ac.ativo ? "Acesso ativo" : "Acesso desativado"}</span>` : `<span class="pill">Ainda não acessou</span>`}</div>
    <p class="mudo pequeno" style="margin:6px 0 10px">O aluno entra com o <b>número da matrícula</b> e vê só o próprio desempenho (frequência, graduação, evolução e mensalidades).
      Senha inicial: <b>primeiro nome + 123</b> (minúsculas, sem acento) — ele troca no primeiro acesso.</p>
    <dl class="dados">${dadoHtml("Login (matrícula)", login || "Defina o número da matrícula na ficha")}${dadoHtml("Senha inicial", ac && !ac.deveTrocarSenha ? "Já trocada pelo aluno" : nomeInicial)}
      ${dadoHtml("Último acesso", ac && ac.ultimoLogin ? fmtData(ac.ultimoLogin) : "Nunca")}</dl>
    <div class="acoes" style="margin-top:12px">
      <button class="btn mini" data-acao="redefinirSenhaAluno" data-id="${esc(a.id)}" ${login ? "" : "disabled"}>Redefinir para a senha inicial</button>
      ${ac ? `<button class="btn mini ${ac.ativo ? "perigo" : ""}" data-acao="acessoAluno" data-id="${esc(a.id)}" data-v="${ac.ativo ? 0 : 1}">${ac.ativo ? "Desativar acesso" : "Reativar acesso"}</button>` : ""}</div></section>`;
}

/* mesma regra do servidor: primeiro nome (minúsculo, sem acento) + 123 */
function senhaPadraoAluno(nome) {
  const primeiro = String(nome || "").trim().split(/\s+/)[0] || "";
  const limpo = primeiro.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
  return (limpo || "aluno") + "123";
}

/* ---- formulários de pausa e retorno */
function formPausarHtml(a) {
  return `<input type="hidden" name="id" value="${esc(a.id)}">
  <p style="margin-top:0">Pausar a matrícula de <b>${esc(a.nome)}</b> — por exemplo por doença, lesão ou viagem. Enquanto estiver pausada, ele sai da chamada e <b>não é cobrado</b>.
    Quando voltar, os dias que já estavam pagos continuam de onde pararam.</p>
  <div class="grade-form">
    <label class="campo"><span>Início da pausa *</span><input class="inp" type="date" name="inicio" required max="${hojeISO()}" value="${hojeISO()}"></label>
    <label class="campo"><span>Previsão de volta</span><input class="inp" type="date" name="previsao" min="${hojeISO()}"></label>
    <label class="campo largo"><span>Motivo *</span><select class="inp" name="motivo">${MOTIVOS_PAUSA.map((m) => `<option>${esc(m)}</option>`).join("")}</select></label>
    <label class="campo largo"><span>Observação</span><input class="inp" name="obs" maxlength="300" placeholder="Ex.: cirurgia no joelho, volta com liberação médica"></label></div>`;
}

function formRetomarHtml(a) {
  const p = a.pausa || {};
  return `<input type="hidden" name="id" value="${esc(a.id)}">
  <p style="margin-top:0"><b>${esc(a.nome)}</b> está com a matrícula pausada desde <b>${fmtData(p.inicio)}</b> (${esc(p.motivo || "")}).</p>
  <div class="grade-form"><label class="campo"><span>Data de retorno *</span><input class="inp" type="date" name="retorno" required min="${esc(p.inicio)}" max="${hojeISO()}" value="${hojeISO()}" data-pausa-previa="${esc(a.id)}"></label></div>
  <div id="previa-retorno" class="aviso info" style="margin-top:14px" role="status"></div>`;
}

function previaRetornoHtml(a, retorno) {
  const p = a.pausa || {};
  if (!retorno || retorno < p.inicio) return "Informe uma data de retorno válida.";
  const dias = dias_entre(p.inicio, retorno);
  if (!pode("financeiro")) return `Ficou fora por <b>${diasTexto(dias)}</b>. As cobranças serão ajustadas automaticamente.`;
  const plano = planoRetomada({ aluno: a, mensalidades: estado.mensalidades, inicio: p.inicio, retorno });
  if (!plano.cobranca) return `Ficou fora por <b>${diasTexto(dias)}</b>. Este aluno não tem mensalidade a cobrar.`;
  const pagos = plano.diasPagosRestantes
    ? `Tinha <b>${diasTexto(plano.diasPagosRestantes)}</b> já pagos quando pausou; eles voltam a correr a partir de hoje.` : `Não tinha dias pagos sobrando.`;
  return `Ficou fora por <b>${diasTexto(dias)}</b>. ${pagos}<br>Próximo vencimento: <b>${plano.proximoVencimento ? fmtData(plano.proximoVencimento) : "—"}</b>${plano.origem && plano.origem !== plano.proximoVencimento ? ` (antes: ${fmtData(plano.origem)})` : ""}.`;
}

/* ---- versão de demonstração: contas de teste na tela de login e faixa de aviso */
function demoContasHtml() {
  if (!estado.demo) return "";
  return `<div class="demo-contas"><p class="pequeno" style="margin:16px 0 8px"><b>Versão de demonstração.</b> Os dados são fictícios. Escolha um perfil para entrar:</p>
    ${estado.demo.contas.map((c) => `<button type="button" class="btn demo-conta" data-acao="entrarDemo" data-login="${esc(c.login)}" data-senha="${esc(c.senha)}">
      <b>${esc(c.rotulo)}</b><span>${esc(c.descricao)}</span></button>`).join("")}</div>`;
}

function mostrarFaixaDemo() {
  const faixa = $("#faixa-demo");
  document.body.classList.add("modo-demo");
  if (faixa) { faixa.hidden = false; faixa.textContent = "Demonstração · dados fictícios · alterações não são salvas de verdade"; }
}
