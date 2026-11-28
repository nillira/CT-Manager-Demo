"use strict";
/* =========================================================================
   AÇÕES: graduações, relatórios, usuários e conta
   ========================================================================= */
async function salvarAlunoParcial(alunoId, mudanca, mensagem) {
  const a = alunoPorId(alunoId);
  if (!a) return false;
  try { await Store.salvar("alunos", Object.assign({}, limparObjeto(a), mudanca)); } catch (e) { return false; }
  if (mensagem) toast(mensagem);
  render();
  return true;
}

function abrirModalForm(titulo, form, corpo, textoOk = "Salvar", largura = 720) {
  abrirModal({ titulo, form, largura, corpo: corpo + `<p class="erro-form" role="alert" style="color:var(--verm);font-weight:600;margin:14px 0 0" hidden></p>`,
    rodape: `<button type="button" class="btn" data-acao="fecharModal">Cancelar</button><button type="submit" class="btn prim">${ic("salvar")} ${textoOk}</button>` });
}
function erroForm(f, msg) { const e = $(".erro-form", f); if (e) { e.textContent = msg; e.hidden = false; } else toast(msg, true); }

Object.assign(ACOES, {
  /* ---------------- graduações */
  abaGrad: (el) => { estado.abaGrad = el.dataset.aba; render(); },
  filtroGradProntos: (el) => { estado.filtroGrad.prontos = el.dataset.v === "1"; render(); },
  abrirGraduacaoAluno: (el) => ir("aluno", { alunoId: el.dataset.id, abaAluno: "graduacao" }),
  statusTecnica: (el) => {
    const a = alunoPorId(el.dataset.id);
    if (!a) return;
    const tecnicas = Object.assign({}, a.tecnicas || {});
    const s = el.dataset.s === "P0" ? "" : el.dataset.s;
    if (s) tecnicas[el.dataset.t] = s; else delete tecnicas[el.dataset.t];
    salvarAlunoParcial(a.id, { tecnicas });
  },
  registrarExame: (el) => { const a = alunoPorId(el.dataset.id); if (a) abrirModalForm(`Registrar exame — ${a.nome}`, "exame", formExameHtml(a), "Registrar exame", 680); },
  excluirExame: async (el) => {
    const a = alunoPorId(el.dataset.id);
    if (!a || !(await confirmar("Excluir este registro de exame? A graduação atual do aluno não é alterada.", { textoOk: "Excluir", perigo: true }))) return;
    salvarAlunoParcial(a.id, { exames: (a.exames || []).filter((x) => x.id !== el.dataset.e) }, "Exame excluído.");
  },
  novaGraduacao: () => abrirModalForm("Nova graduação", "graduacao", formGraduacaoHtml({ cor: "#FFFFFF", mesesMin: 3, aulasMin: 24, tecnicas: [] }), "Adicionar", 820),
  editarGraduacao: (el) => { const g = estado.sistemaGrad.find((x) => x.id === el.dataset.id); if (g) abrirModalForm(`Editar ${g.nome}`, "graduacao", formGraduacaoHtml(g), "Salvar", 820); },
  moverGraduacao: async (el) => {
    const l = ordenarSistema(estado.sistemaGrad), i = l.findIndex((g) => g.id === el.dataset.id), j = i + Number(el.dataset.d);
    if (i < 0 || j < 0 || j >= l.length) return;
    [l[i], l[j]] = [l[j], l[i]];
    try { await Store.salvarSistema(l); } catch (e) { return; }
    render();
  },
  excluirGraduacao: async (el) => {
    const g = estado.sistemaGrad.find((x) => x.id === el.dataset.id);
    if (!g) return;
    const usando = estado.alunos.filter((a) => graduacaoDoAluno(a, estado.sistemaGrad).atual?.id === g.id).length;
    if (usando) { toast(`${usando} aluno(s) estão nesta graduação. Altere a graduação deles antes de excluir.`, true); return; }
    if (estado.sistemaGrad.length <= 1) { toast("O sistema precisa de pelo menos uma graduação.", true); return; }
    if (!(await confirmar(`Excluir a graduação "${g.nome}"?`, { textoOk: "Excluir", perigo: true }))) return;
    try { await Store.salvarSistema(ordenarSistema(estado.sistemaGrad).filter((x) => x.id !== g.id)); } catch (e) { return; }
    render();
  },
  restaurarSistemaPadrao: async () => {
    if (!(await confirmar("Substituir o sistema atual pelo padrão Prajied (14 graduações)? Alunos cujas graduações não existirem no padrão ficarão sem graduação definida.", { textoOk: "Restaurar padrão" }))) return;
    try { await Store.salvarSistema(limparObjeto(SISTEMA_PADRAO)); } catch (e) { return; }
    toast("Sistema padrão restaurado."); render();
  },

  /* ---------------- relatórios */
  relatorioAluno: (el) => { const a = alunoPorId(el.dataset.id || estado.rel.alunoId); if (a) abrirDocumento(relatorioAlunoDoc(a), `relatorio-${slug(a.nome)}.html`); },
  relatorioAlunoBaixar: () => { const a = alunoPorId(estado.rel.alunoId); if (a) baixarArquivo(`relatorio-${slug(a.nome)}-${hojeISO()}.html`, relatorioAlunoDoc(a)); },
  fichaGraduacao: (el) => { const a = alunoPorId(el.dataset.id || estado.rel.alunoId); if (a) abrirDocumento(fichaGraduacaoDoc(a), `ficha-graduacao-${slug(a.nome)}.html`); },
  relatorioFrequencia: () => abrirDocumento(frequenciaMensalDoc(estado.rel.mes || hojeISO().slice(0, 7), estado.rel.turma), `frequencia-${estado.rel.mes}.html`),
  relatorioAcompanhamento: () => abrirDocumento(acompanhamentoDoc(), `acompanhamento-${hojeISO()}.html`),

  /* ---------------- conta, usuários, backup e logs */
  minhaSenha: () => abrirModalForm("Alterar minha senha", "minhaSenha", `<div class="grade-form">
      <label class="campo largo"><span>Senha atual</span><input class="inp" type="password" name="atual" required autocomplete="current-password"></label>
      <label class="campo"><span>Nova senha (mín. ${estado.usuario.perfil === "Aluno" ? 6 : 8})</span><input class="inp" type="password" name="nova" required autocomplete="new-password"></label>
      <label class="campo"><span>Repita a nova senha</span><input class="inp" type="password" name="confirma" required autocomplete="new-password"></label></div>`, "Alterar senha", 560),
  encerrarSessoes: async (el) => {
    const x = (estado.usuarios || []).find((u) => String(u.id) === el.dataset.id);
    if (!x || !(await confirmar(`Desconectar ${x.nome} de todos os aparelhos? A pessoa precisará entrar de novo.`, { textoOk: "Desconectar" }))) return;
    try { await Api.req("POST", `/api/usuarios/${x.id}/encerrar-sessoes`); toast("Sessões encerradas."); } catch (e) { Store.tratarErro(e); }
    carregarUsuarios();
  },
  novoUsuario: () => abrirModalForm("Novo usuário", "usuario", formUsuarioHtml({}), "Criar usuário", 640),
  editarUsuario: (el) => { const x = (estado.usuarios || []).find((u) => String(u.id) === el.dataset.id); if (x) abrirModalForm(`Editar ${x.nome}`, "usuario", formUsuarioHtml(x), "Salvar", 640); },
  senhaUsuario: (el) => {
    const x = (estado.usuarios || []).find((u) => String(u.id) === el.dataset.id);
    if (x) abrirModalForm(`Redefinir senha — ${x.nome}`, "senhaUsuario", `<p class="mudo" style="margin-top:0">O usuário será desconectado e deverá trocar a senha no próximo acesso.</p>
      <label class="campo"><span>Nova senha provisória (mín. 8, com letras e números)</span><input class="inp" type="password" name="senha" required autocomplete="new-password"></label>
      <input type="hidden" name="id" value="${x.id}">`, "Redefinir", 520);
  },
  excluirUsuario: async (el) => {
    const x = (estado.usuarios || []).find((u) => String(u.id) === el.dataset.id);
    if (!x || !(await confirmar(`Excluir o usuário ${x.nome} (${x.login})? Prefira desativar se quiser manter o histórico de quem fez o quê.`, { textoOk: "Excluir", perigo: true }))) return;
    try { await Api.req("DELETE", `/api/usuarios/${x.id}`); toast("Usuário excluído."); } catch (e) { Store.tratarErro(e); }
    carregarUsuarios();
  },
  backupServidor: async () => {
    try { const r = await Api.req("POST", "/api/backup/agora"); toast(`Cópia criada no servidor: ${r.arquivo}`); } catch (e) { Store.tratarErro(e); }
  },
  carregarLogs: async () => {
    try { estado.logs = (await Api.req("GET", "/api/logs")).logs; render(); } catch (e) { Store.tratarErro(e); }
  },
});

Object.assign(FORMS, {
  exame: async (f) => {
    const fd = new FormData(f), a = alunoPorId(String(fd.get("alunoId")));
    if (!a) return;
    const data = String(fd.get("data") || ""), g = estado.sistemaGrad.find((x) => x.id === fd.get("graduacaoId"));
    if (!data || data > hojeISO()) return erroForm(f, "Informe uma data válida (não pode ser no futuro).");
    if (!g) return erroForm(f, "Escolha a graduação avaliada.");
    const exame = { id: uid("e"), data, graduacaoId: g.id, graduacaoNome: g.nome, resultado: String(fd.get("resultado")),
      professor: String(fd.get("professor") || "").trim(), obs: String(fd.get("obs") || "").trim() };
    const mudanca = { exames: (a.exames || []).concat([exame]) };
    if (exame.resultado === "Aprovado") Object.assign(mudanca, { graduacaoId: g.id, graduacao: g.nome, dataGraduacao: data });
    const ok = await salvarAlunoParcial(a.id, mudanca, exame.resultado === "Aprovado" ? `${a.nome} agora é ${g.nome}. Parabéns!` : `Exame registrado: ${exame.resultado}.`);
    if (ok) fecharModal();
  },
  graduacao: async (f) => {
    const fd = new FormData(f), v = (k) => String(fd.get(k) ?? "").trim();
    const nome = v("nome");
    if (nome.length < 2) return erroForm(f, "Informe o nome da graduação.");
    const meses = Number(v("mesesMin")), aulas = Number(v("aulasMin"));
    if (!(meses >= 0 && meses <= 120) || !(aulas >= 0 && aulas <= 2000)) return erroForm(f, "Tempo (0 a 120 meses) e aulas (0 a 2000) inválidos.");
    const lista = ordenarSistema(estado.sistemaGrad);
    const id = v("id") || uid("gr");
    const g = { id, nome, khan: v("khan"), cor: v("cor").toUpperCase(), ponta: fd.get("temPonta") === "on" ? v("ponta").toUpperCase() : null,
      mesesMin: meses, aulasMin: aulas, tecnicas: fd.getAll("tecnicas") };
    const i = lista.findIndex((x) => x.id === id);
    if (i >= 0) lista[i] = Object.assign({}, lista[i], g); else lista.push(g);
    try { await Store.salvarSistema(lista); } catch (e) { return; }
    // mantém o nome da graduação atualizado na ficha dos alunos
    for (const a of estado.alunos.filter((x) => x.graduacaoId === id && x.graduacao !== nome)) {
      try { await Store.salvar("alunos", Object.assign({}, a, { graduacao: nome })); } catch (e) { break; }
    }
    fecharModal(); toast("Sistema de graduação salvo."); render();
  },
  minhaSenha: async (f) => {
    const fd = new FormData(f);
    if (fd.get("nova") !== fd.get("confirma")) return erroForm(f, "As senhas novas não conferem.");
    try { await Api.req("POST", "/api/senha", { atual: fd.get("atual"), nova: fd.get("nova") }); }
    catch (e) { return erroForm(f, e.message); }
    fecharModal(); toast("Senha alterada. Outros aparelhos conectados com a sua conta foram desconectados.");
  },
  usuario: async (f) => {
    const fd = new FormData(f), id = String(fd.get("id") || "");
    const corpo = { nome: fd.get("nome"), login: String(fd.get("login") || "").trim().toLowerCase(), perfil: fd.get("perfil") };
    // só guarda as diferenças em relação ao perfil: assim, se o perfil mudar de modelo, o ajuste individual continua valendo
    const padrao = new Set((estado.perfisPerm || {})[corpo.perfil] || []), marcadas = new Set(fd.getAll("perm"));
    const ids = (estado.catalogoPerm || []).filter((p) => !p.reservada).map((p) => p.id);
    corpo.extras = { mais: ids.filter((p) => marcadas.has(p) && !padrao.has(p)), menos: ids.filter((p) => !marcadas.has(p) && padrao.has(p)) };
    try {
      if (id) await Api.req("PUT", `/api/usuarios/${id}`, Object.assign(corpo, { ativo: fd.get("ativo") === "on" }));
      else await Api.req("POST", "/api/usuarios", Object.assign(corpo, { senha: fd.get("senha") }));
    } catch (e) { return erroForm(f, e.message); }
    fecharModal(); toast(id ? "Usuário atualizado." : "Usuário criado. Informe a senha provisória a ele.");
    if (id && Number(id) === estado.usuario.id) { const r = await Api.req("GET", "/api/eu"); estado.usuario = r.usuario; }
    carregarUsuarios();
  },
  senhaUsuario: async (f) => {
    const fd = new FormData(f);
    try { await Api.req("POST", `/api/usuarios/${fd.get("id")}/senha`, { senha: fd.get("senha") }); } catch (e) { return erroForm(f, e.message); }
    fecharModal(); toast("Senha redefinida.");
  },
});

document.addEventListener("change", (e) => {
  const el = e.target;
  if (el.dataset.rel) { estado.rel[el.dataset.rel] = el.value; render(); }
});
