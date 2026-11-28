/* =========================================================================
   CHECKLIST DE HABILIDADES (avaliação técnica e física do aluno)
   nota: 1 = precisa trabalhar · 2 = em desenvolvimento · 3 = domina   (vazio = não avaliado)
   Os ids "g-..." são os mesmos do banco de golpes.
   ========================================================================= */
const NOTAS_HAB = { 1: "Precisa trabalhar", 2: "Em desenvolvimento", 3: "Domina" };
const SPARRING_AULAS = 30;   // aulas mínimas para poder ser liberado ao sparring (com aprovação do instrutor)

const CATEGORIAS_HAB = [
  { id: "fundamentos", nome: "Fundamentos e base" },
  { id: "iniciais", nome: "Golpes iniciais" },
  { id: "intermediarios", nome: "Golpes intermediários" },
  { id: "avancados", nome: "Golpes avançados" },
  { id: "defesa", nome: "Defesa e contra-ataque" },
  { id: "clinch", nome: "Clinch" },
  { id: "equilibrio", nome: "Equilíbrio e coordenação" },
  { id: "preparo", nome: "Preparo físico" },
  { id: "luta", nome: "Leitura de luta e sparring" },
  { id: "conduta", nome: "Conduta e tradição" },
];

const HABILIDADES = [
  ["fundamentos", "g-guarda", "Guarda e postura"], ["fundamentos", "g-desloc", "Deslocamento sem cruzar os pés"],
  ["fundamentos", "h-retorno-guarda", "Retorna à guarda após golpear"], ["fundamentos", "h-respiracao", "Respiração ao golpear"],
  ["fundamentos", "g-angulo", "Saída em ângulo (pivô)"],
  ["iniciais", "g-jab", "Jab"], ["iniciais", "g-direto", "Direto"], ["iniciais", "g-gancho", "Gancho"], ["iniciais", "g-lowkick", "Chute baixo (low kick)"],
  ["iniciais", "g-chute-medio", "Chute médio"], ["iniciais", "g-teep", "Teep frontal"], ["iniciais", "g-teep-tras", "Teep de trás"], ["iniciais", "g-joelho-reto", "Joelhada reta"],
  ["intermediarios", "g-upper", "Uppercut"], ["intermediarios", "g-chute-alto", "Chute alto"], ["intermediarios", "g-chute-troca", "Chute com troca de base"],
  ["intermediarios", "g-joelho-diag", "Joelhada diagonal"], ["intermediarios", "g-cot-horiz", "Cotovelada horizontal"], ["intermediarios", "g-cot-desc", "Cotovelada descendente"],
  ["intermediarios", "h-combo3", "Combinações de 3 golpes com fluidez"], ["intermediarios", "h-combo5", "Combinações de 5 golpes trocando o nível"],
  ["avancados", "g-overhand", "Overhand"], ["avancados", "g-teep-lateral", "Teep lateral"], ["avancados", "g-cot-asc", "Cotovelada ascendente"],
  ["avancados", "g-cot-lanca", "Cotovelada em lança"], ["avancados", "g-cot-martelo", "Cotovelada martelo"], ["avancados", "g-joelho-salto", "Joelhada saltada"],
  ["avancados", "g-backfist", "Soco giratório"], ["avancados", "g-chute-giro", "Chute giratório"], ["avancados", "g-cot-giro", "Cotovelada giratória"],
  ["defesa", "g-bloq-chute", "Bloqueio de chute com a canela"], ["defesa", "g-bloq-alto", "Cobertura alta"], ["defesa", "g-aparar", "Aparar o soco"],
  ["defesa", "g-esquiva", "Esquiva lateral"], ["defesa", "g-pendulo", "Esquiva para trás"], ["defesa", "g-teep-defesa", "Teep de contenção"],
  ["defesa", "g-pegar-chute", "Pegar o chute e contra-atacar"], ["defesa", "h-contra", "Defende e responde em seguida"],
  ["clinch", "g-clinch-pegada", "Pegada de clinch"], ["clinch", "g-joelho-curto", "Joelhadas curtas no clinch"], ["clinch", "g-clinch-saida", "Saída do clinch"],
  ["clinch", "g-clinch-giro", "Giro e desequilíbrio"], ["clinch", "g-clinch-inside", "Disputa de pegada por dentro"],
  ["equilibrio", "h-eq-chute", "Volta à base após chutar, sem perder o equilíbrio"], ["equilibrio", "h-eq-teep", "Equilíbrio no teep e no chute bloqueado"],
  ["equilibrio", "h-troca-base", "Troca de base mantendo a guarda"], ["equilibrio", "h-coordenacao", "Coordenação de braços e pernas"],
  ["equilibrio", "h-eq-clinch", "Estabilidade no clinch"],
  ["preparo", "h-resist-3r", "Aguenta 3 rounds de 3 min com ritmo"], ["preparo", "h-resist-5r", "Aguenta 5 rounds de 3 min com ritmo"],
  ["preparo", "h-recuperacao", "Recupera no descanso de 1 min"], ["preparo", "h-core", "Força de core (prancha de 1 min)"],
  ["preparo", "h-flex", "Flexibilidade para o chute alto"], ["preparo", "h-potencia", "Potência nos golpes"],
  ["luta", "h-distancia", "Controle de distância"], ["luta", "h-ritmo", "Variação de ritmo e fintas"],
  ["luta", "h-controle-sparring", "Controla a força no sparring"], ["luta", "h-estrategia", "Leitura de luta e estratégia"],
  ["conduta", "h-disciplina", "Disciplina e pontualidade"], ["conduta", "h-respeito", "Respeito ao parceiro e ao professor"],
  ["conduta", "h-wai-kru", "Wai Kru Ram Muay"], ["conduta", "h-didatica", "Ensina fundamentos a iniciantes"],
].map(([cat, id, nome]) => ({ cat, id, nome }));

/* nota do aluno numa habilidade (aceita o formato antigo "tecnicas": A/D) */
function notaHab(aluno, id) {
  const h = aluno.habilidades || {};
  if (h[id]) return h[id];
  const t = (aluno.tecnicas || {})[id];
  return t === "A" ? 3 : t === "D" ? 2 : 0;
}

function resumoHabilidades(aluno) {
  const porCat = CATEGORIAS_HAB.map((c) => {
    const itens = HABILIDADES.filter((h) => h.cat === c.id);
    const notas = itens.map((h) => notaHab(aluno, h.id));
    const avaliados = notas.filter((n) => n > 0).length;
    const pontos = notas.reduce((s, n) => s + (n === 3 ? 1 : n === 2 ? 0.5 : 0), 0);
    return { ...c, total: itens.length, avaliados, domina: notas.filter((n) => n === 3).length, pct: Math.round((pontos / itens.length) * 100) };
  });
  const todas = HABILIDADES.map((h) => ({ ...h, nota: notaHab(aluno, h.id) }));
  return {
    porCat, geral: Math.round(porCat.reduce((s, c) => s + c.pct * c.total, 0) / HABILIDADES.length),
    domina: todas.filter((h) => h.nota === 3), desenvolvendo: todas.filter((h) => h.nota === 2), trabalhar: todas.filter((h) => h.nota === 1),
    naoAvaliadas: todas.filter((h) => !h.nota).length,
  };
}

function aulasTotais(alunoId, aulas) {
  return aulas.filter((a) => (a.presencas || {})[alunoId] === "P").length;
}

function situacaoSparring(aluno, aulas) {
  const credito = Number(aluno.aulasAnteriores) || 0;   // aulas creditadas de quem já chegou graduado
  const feitas = aulasTotais(aluno.id, aulas) + credito;
  const s = aluno.sparring || {};
  if (s.liberado) return { liberado: true, podeLiberar: true, aulas: feitas, texto: `Liberado para sparring${s.por ? ` por ${s.por}` : ""}${s.data ? ` em ${s.data.split("-").reverse().join("/")}` : ""}` };
  if (feitas < SPARRING_AULAS) return { liberado: false, podeLiberar: false, aulas: feitas, texto: `Não liberado — ${feitas} de ${SPARRING_AULAS} aulas mínimas${credito ? ` (inclui ${credito} creditadas)` : ""}` };
  return { liberado: false, podeLiberar: true, aulas: feitas, texto: `Já tem ${feitas} aulas — aguardando aprovação do instrutor` };
}

if (typeof module !== "undefined") module.exports = Object.assign(module.exports || {}, { HABILIDADES, CATEGORIAS_HAB, resumoHabilidades, situacaoSparring, notaHab, SPARRING_AULAS });
