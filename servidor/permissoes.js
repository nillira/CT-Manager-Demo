"use strict";
/* Perfis e permissões (sem dependências: usado pelo servidor e pela validação).
   Cada usuário tem um perfil (modelo de permissões) e pode ter permissões a mais ou a menos que o perfil. */

/* id da permissão -> texto mostrado na tela de usuários */
const CATALOGO = [
  { id: "alunos.editar", rotulo: "Cadastrar e editar alunos, medidas e habilidades" },
  { id: "alunos.excluir", rotulo: "Excluir alunos" },
  { id: "pausas", rotulo: "Pausar e retomar matrículas" },
  { id: "acessoAlunos", rotulo: "Acesso dos alunos ao portal (redefinir senha, ativar/desativar)" },
  { id: "aulas", rotulo: "Fazer chamada e gerir aulas" },
  { id: "treinos", rotulo: "Montar e salvar treinos" },
  { id: "banco", rotulo: "Editar banco de golpes e exercícios" },
  { id: "turmas", rotulo: "Gerir turmas e cronograma" },
  { id: "graduacoes", rotulo: "Sistema de graduação" },
  { id: "financeiro", rotulo: "Financeiro: mensalidades, pagamentos e despesas" },
  { id: "config", rotulo: "Dados do CT" },
  { id: "backup", rotulo: "Backup e restauração" },
  { id: "logs", rotulo: "Registro de atividades" },
  { id: "usuarios", rotulo: "Gerir usuários e permissões", reservada: true },   // só o perfil Administrador
];
const TODAS = CATALOGO.map((p) => p.id);
const DELEGAVEIS = CATALOGO.filter((p) => !p.reservada).map((p) => p.id);

/* modelos de permissão por perfil da equipe */
const PERFIS = {
  Administrador: TODAS,
  Professor: ["alunos.editar", "alunos.excluir", "pausas", "acessoAlunos", "aulas", "treinos", "banco", "config", "graduacoes", "turmas"],
  Instrutor: ["alunos.editar", "aulas", "treinos"],
  "Recepção": ["alunos.editar", "pausas", "acessoAlunos", "aulas", "turmas", "financeiro"],
};
const PERFIS_EQUIPE = Object.keys(PERFIS);
const PERFIL_ALUNO = "Aluno";   // conta do portal do aluno: não tem nenhuma permissão da equipe

function lerExtras(texto) {
  try {
    const o = typeof texto === "string" ? JSON.parse(texto) : texto;
    const so = (l) => (Array.isArray(l) ? l.filter((p) => DELEGAVEIS.includes(p)) : []);
    return o && typeof o === "object" ? { mais: so(o.mais), menos: so(o.menos) } : { mais: [], menos: [] };
  } catch (e) { return { mais: [], menos: [] }; }
}

/* permissões efetivas = modelo do perfil + extras − retiradas (o Administrador sempre tem tudo) */
function permissoesDe(perfil, extras) {
  if (perfil === "Administrador") return TODAS.slice();
  if (!PERFIS[perfil]) return [];
  const e = lerExtras(extras);
  return Array.from(new Set(PERFIS[perfil].concat(e.mais))).filter((p) => !e.menos.includes(p));
}

module.exports = { CATALOGO, TODAS, DELEGAVEIS, PERFIS, PERFIS_EQUIPE, PERFIL_ALUNO, lerExtras, permissoesDe };
