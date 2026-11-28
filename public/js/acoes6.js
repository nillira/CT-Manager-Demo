"use strict";
/* =========================================================================
   AÇÕES: pausa de matrícula e acesso do aluno ao portal
   ========================================================================= */
async function recarregarDepoisDe(fn) {
  try { await fn(); } catch (e) { Store.tratarErro(e); return false; }
  await Store.carregar();
  render();
  return true;
}

Object.assign(ACOES, {
  entrarDemo: (el) => {
    const f = $("#tela-login form");
    if (!f) return;
    f.querySelector("[name=login]").value = el.dataset.login; f.querySelector("[name=senha]").value = el.dataset.senha;
    FORMS.login(f);
  },
  pausarMatricula: (el) => { const a = alunoPorId(el.dataset.id); if (a) abrirModalForm(`Pausar matrícula — ${a.nome}`, "pausar", formPausarHtml(a), "Pausar matrícula", 600); },
  retomarMatricula: (el) => {
    const a = alunoPorId(el.dataset.id);
    if (!a || !a.pausa) return;
    abrirModalForm(`Retomar matrícula — ${a.nome}`, "retomar", formRetomarHtml(a), "Retomar matrícula", 600);
    atualizarPreviaRetorno();
  },
  cancelarPausa: async (el) => {
    const a = alunoPorId(el.dataset.id);
    if (!a || !(await confirmar("Cancelar esta pausa? Use só se foi lançada por engano: a matrícula volta a ficar ativa e nada é alterado nas cobranças.", { textoOk: "Cancelar pausa", perigo: true, titulo: "Pausa lançada por engano" }))) return;
    if (await recarregarDepoisDe(() => Api.req("DELETE", `/api/alunos/${encodeURIComponent(a.id)}/pausa`))) toast("Pausa cancelada.");
  },
  redefinirSenhaAluno: async (el) => {
    const a = alunoPorId(el.dataset.id);
    if (!a || !(await confirmar(`Voltar a senha de ${a.nome} para a inicial (${senhaPadraoAluno(a.nome)})? Ele será desconectado e troca a senha no próximo acesso.`, { textoOk: "Redefinir", titulo: "Redefinir senha do aluno" }))) return;
    let r;
    try { r = await Api.req("POST", `/api/alunos/${encodeURIComponent(a.id)}/acesso/senha`); } catch (e) { Store.tratarErro(e); return; }
    await Store.carregar(); render();
    toast(`Login ${r.login} · senha inicial ${r.senhaInicial}`);
  },
  acessoAluno: async (el) => {
    const a = alunoPorId(el.dataset.id), ativo = el.dataset.v === "1";
    if (!a) return;
    if (!ativo && !(await confirmar(`Desativar o acesso de ${a.nome} ao portal? Ele será desconectado.`, { textoOk: "Desativar", perigo: true }))) return;
    if (await recarregarDepoisDe(() => Api.req("PUT", `/api/alunos/${encodeURIComponent(a.id)}/acesso`, { ativo }))) toast(ativo ? "Acesso reativado." : "Acesso desativado.");
  },
});

Object.assign(FORMS, {
  pausar: async (f) => {
    const fd = new FormData(f), v = (k) => String(fd.get(k) || "").trim();
    const a = alunoPorId(v("id"));
    if (!a) return;
    if (!v("inicio") || v("inicio") > hojeISO()) return erroForm(f, "O início da pausa não pode ser no futuro.");
    if (v("previsao") && v("previsao") < v("inicio")) return erroForm(f, "A previsão de volta não pode ser antes do início.");
    const ok = await recarregarDepoisDe(() => Api.req("POST", `/api/alunos/${encodeURIComponent(a.id)}/pausar`, { inicio: v("inicio"), previsao: v("previsao"), motivo: v("motivo"), obs: v("obs") }));
    if (ok) { fecharModal(); toast(`Matrícula de ${a.nome} pausada.`); }
  },
  retomar: async (f) => {
    const fd = new FormData(f), v = (k) => String(fd.get(k) || "").trim();
    const a = alunoPorId(v("id"));
    if (!a) return;
    let r;
    try { r = await Api.req("POST", `/api/alunos/${encodeURIComponent(a.id)}/retomar`, { retorno: v("retorno") }); } catch (e) { return erroForm(f, e.message); }
    await Store.carregar(); fecharModal(); render();
    toast(r.plano && r.plano.proximoVencimento ? `${a.nome} voltou. Próximo vencimento: ${fmtData(r.plano.proximoVencimento)}.` : `${a.nome} voltou aos treinos.`);
  },
});

function atualizarPreviaRetorno() {
  const campo = $("#modal [data-pausa-previa]"), caixa = $("#previa-retorno");
  if (!campo || !caixa) return;
  const a = alunoPorId(campo.dataset.pausaPrevia);
  if (a) caixa.innerHTML = previaRetornoHtml(a, campo.value);
}
document.addEventListener("input", (e) => { if (e.target.matches && e.target.matches("[data-pausa-previa]")) atualizarPreviaRetorno(); });

/* ao trocar o perfil no formulário de usuário, as permissões marcadas passam a seguir o modelo do novo perfil */
document.addEventListener("change", (e) => {
  if (!e.target.matches || !e.target.matches("[data-perfil-usuario]")) return;
  const padrao = new Set((estado.perfisPerm || {})[e.target.value] || []), admin = e.target.value === "Administrador";
  document.querySelectorAll("#perm-usuario input[name=perm]").forEach((c) => { c.checked = padrao.has(c.value); c.disabled = admin; });
});
