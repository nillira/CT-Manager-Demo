/* =========================================================================
   BANCOS DE CONTEÚDO — CT Manager
   nivel: 1 Básico · 2 Intermediário · 3 Avançado · 4 Atleta (nível mínimo)
   ========================================================================= */
const NIVEIS = [
  { id: 1, nome: "Básico", cor: "var(--nv1)", resumo: "Fundamentos, base e guarda. Combinações curtas, sem sparring." },
  { id: 2, nome: "Intermediário", cor: "var(--nv2)", resumo: "Combinações de 3–4 golpes, defesas e contra-ataques, clinch básico." },
  { id: 3, nome: "Avançado", cor: "var(--nv3)", resumo: "Cotovelos e joelhos avançados, clinch, sparring técnico leve." },
  { id: 4, nome: "Atleta", cor: "var(--nv4)", resumo: "Preparação de luta: volume alto, rounds de luta, estratégia." },
];

const GRADUACOES = [
  "Prajied Branca", "Prajied Branca ponta Vermelha", "Prajied Vermelha", "Prajied Vermelha ponta Azul-Claro",
  "Prajied Azul-Claro", "Prajied Azul-Claro ponta Azul-Escuro", "Prajied Azul-Escuro", "Prajied Azul-Escuro ponta Roxa",
  "Prajied Roxa", "Prajied Roxa ponta Marrom", "Prajied Marrom", "Prajied Marrom ponta Preta", "Prajied Preta",
  "Prajied Preta ponta Branca",
];

const CATEGORIAS_GOLPE = {
  soco: "Socos", chute: "Chutes", teep: "Teeps", joelho: "Joelhadas", cotovelo: "Cotoveladas",
  defesa: "Defesas", clinch: "Clinch", movimentacao: "Base e movimentação",
};

/* golpes ofensivos têm "ataque: true" e podem entrar nas combinações automáticas */
const GOLPES = [
  // ---------------------------------------------------------- base
  { id: "g-guarda", nome: "Guarda e postura", cat: "movimentacao", nivel: 1,
    desc: "Pés na largura dos ombros, perna da frente levemente flexionada, peso distribuído com tendência para a perna de trás. Mãos na altura das sobrancelhas, cotovelos fechando a linha das costelas, queixo baixo.",
    dicas: ["Olhar no peito/ombros do adversário", "Calcanhar de trás levemente elevado", "Quadril de frente (base thai mais aberta)"],
    erros: ["Mãos baixas ao cansar", "Base estreita demais", "Queixo levantado"] },
  { id: "g-desloc", nome: "Deslocamento (passo e arrasto)", cat: "movimentacao", nivel: 1,
    desc: "Movimente primeiro o pé da direção desejada e arraste o outro, mantendo sempre a distância da base. Nunca cruzar os pés.",
    dicas: ["Passos curtos e constantes", "Manter a guarda durante o passo"], erros: ["Cruzar as pernas", "Pular em vez de deslizar"] },
  { id: "g-angulo", nome: "Saída em ângulo (pivô)", cat: "movimentacao", nivel: 2,
    desc: "Gire sobre a ponta do pé da frente, levando a perna de trás em arco para sair da linha de ataque e criar ângulo para contra-atacar.",
    dicas: ["Combinar com bloqueio ou esquiva", "Atacar logo após o pivô"], erros: ["Girar sem proteger o rosto"] },

  // ---------------------------------------------------------- socos
  { id: "g-jab", nome: "Jab", thai: "Mat Trong (mão da frente)", cat: "soco", nivel: 1, ataque: true, curto: "jab",
    desc: "Soco reto com a mão da frente. Estende o braço girando levemente o punho e o ombro, retornando pelo mesmo caminho para a guarda.",
    dicas: ["Ombro protege o queixo", "Retorno rápido", "Expirar no golpe"], erros: ["Baixar a outra mão", "Empurrar em vez de estalar"] },
  { id: "g-direto", nome: "Direto (cruzado reto)", thai: "Mat Trong (mão de trás)", cat: "soco", nivel: 1, ataque: true, curto: "direto",
    desc: "Soco reto com a mão de trás, com rotação do quadril e do pé de trás. Principal soco de potência.",
    dicas: ["Girar o calcanhar de trás", "Mão da frente protege o rosto"], erros: ["Inclinar o tronco à frente demais", "Abrir o cotovelo"] },
  { id: "g-gancho", nome: "Gancho (cruzado)", thai: "Mat Wiang San", cat: "soco", nivel: 1, ataque: true, curto: "gancho",
    desc: "Soco circular curto, cotovelo próximo de 90°, girando quadril e pé do mesmo lado. Pode ser de frente ou de trás.",
    dicas: ["Punho alinhado com o antebraço", "Girar o corpo, não só o braço"], erros: ["Arco muito aberto", "Deixar o queixo exposto"] },
  { id: "g-upper", nome: "Uppercut (soco ascendente)", thai: "Mat Ngat", cat: "soco", nivel: 2, ataque: true, curto: "uppercut",
    desc: "Soco de baixo para cima, impulsionado pelas pernas e quadril, mirando o queixo ou o plexo. Muito útil na curta distância e saindo do clinch.",
    dicas: ["Flexionar levemente os joelhos antes", "Curto e compacto"], erros: ["Baixar a mão antes de socar (telegrafar)"] },
  { id: "g-overhand", nome: "Overhand (swing)", thai: "Mat Wiang Yao", cat: "soco", nivel: 3, ataque: true, curto: "overhand",
    desc: "Soco em arco por cima da guarda do adversário, com a mão de trás, transferindo o peso para frente.",
    dicas: ["Usar após fintar baixo", "Cabeça sai da linha central"], erros: ["Ficar desequilibrado após errar"] },
  { id: "g-backfist", nome: "Soco giratório (spinning backfist)", thai: "Mat Wiang Klap", cat: "soco", nivel: 4, ataque: true, curto: "soco giratório",
    desc: "Giro de costas atingindo com o dorso do punho. Golpe de risco: exige domínio de distância e equilíbrio.",
    dicas: ["Olhar o alvo antes de completar o giro"], erros: ["Girar fora da distância", "Perder o equilíbrio no fim"] },

  // ---------------------------------------------------------- chutes
  { id: "g-lowkick", nome: "Chute baixo (low kick)", cat: "chute", nivel: 1, ataque: true, curto: "low kick",
    desc: "Chute circular na coxa do adversário, atingindo com a canela. O quadril gira por completo e o braço do mesmo lado desce para dar contrapeso, enquanto a outra mão protege o rosto.",
    dicas: ["Pisar em ângulo antes do chute", "Atingir com a canela, não com o pé", "Girar o pé de apoio"], erros: ["Chutar só com a perna, sem quadril", "Abaixar as duas mãos"] },
  { id: "g-chute-medio", nome: "Chute médio (na linha da costela)", thai: "Te Tad", cat: "chute", nivel: 1, ataque: true, curto: "chute médio",
    desc: "Chute circular na altura do tronco, com rotação total do quadril e pé de apoio na ponta. Golpe central do Muay Thai.",
    dicas: ["Passar o quadril 'por dentro' do chute", "Retornar à base com guarda"], erros: ["Chutar com o peito do pé", "Inclinar demais para trás"] },
  { id: "g-chute-alto", nome: "Chute alto (na cabeça)", cat: "chute", nivel: 2, ataque: true, curto: "chute alto",
    desc: "Mesma mecânica do chute circular, direcionado à cabeça. Exige mobilidade de quadril e boa preparação com socos.",
    dicas: ["Preparar com socos que levam a guarda para cima/baixo", "Alongamento dinâmico antes"], erros: ["Chutar sem preparação (fácil de defender)"] },
  { id: "g-chute-troca", nome: "Chute com troca de base (switch kick)", cat: "chute", nivel: 2, ataque: true, curto: "chute com troca",
    desc: "Pequeno salto trocando a posição dos pés para chutar com a perna da frente com potência de perna de trás.",
    dicas: ["Troca rápida e baixa", "Guarda fixa durante a troca"], erros: ["Pular alto (telegrafa)"] },
  { id: "g-chute-giro", nome: "Chute giratório (spinning back kick)", thai: "Jorakhe Faad Hang", cat: "chute", nivel: 4, ataque: true, curto: "chute giratório",
    desc: "Giro de costas com chute circular de calcanhar/canela. Golpe de alta técnica, usado com moderação.",
    dicas: ["Olhar por cima do ombro durante o giro"], erros: ["Executar fora da distância"] },

  // ---------------------------------------------------------- teeps
  { id: "g-teep", nome: "Teep frontal (perna da frente)", thai: "Teep Trong", cat: "teep", nivel: 1, ataque: true, curto: "teep",
    desc: "Chute frontal de empurrão com a sola do pé, levantando o joelho e projetando o quadril para frente. Controla a distância e quebra o ritmo do adversário.",
    dicas: ["Joelho sobe antes de empurrar", "Quadril vai à frente"], erros: ["Chute 'de bico'", "Inclinar o tronco para trás demais"] },
  { id: "g-teep-tras", nome: "Teep de trás", thai: "Teep Trong", cat: "teep", nivel: 1, ataque: true, curto: "teep de trás",
    desc: "Teep com a perna de trás, mais potente, usado para afastar o adversário ou atingir o abdômen.",
    dicas: ["Mãos firmes na guarda"], erros: ["Perder a base ao voltar"] },
  { id: "g-teep-lateral", nome: "Teep lateral", thai: "Teep Khang", cat: "teep", nivel: 3, ataque: true, curto: "teep lateral",
    desc: "Teep com o corpo de lado, atingindo com a sola/calcanhar. Útil para parar avanços e criar ângulo.",
    dicas: ["Girar o pé de apoio"], erros: ["Abaixar a guarda"] },

  // ---------------------------------------------------------- joelhadas
  { id: "g-joelho-reto", nome: "Joelhada reta", thai: "Khao Trong", cat: "joelho", nivel: 1, ataque: true, curto: "joelhada",
    desc: "Joelho sobe projetando o quadril para frente, com o pé de apoio na ponta. Alvo: abdômen ou coxa.",
    dicas: ["Puxar com as mãos quando houver clinch", "Quadril projetado"], erros: ["Levantar o joelho sem avançar o quadril"] },
  { id: "g-joelho-diag", nome: "Joelhada diagonal", thai: "Khao Chiang", cat: "joelho", nivel: 2, ataque: true, curto: "joelhada diagonal",
    desc: "Joelho em trajetória diagonal, contornando a guarda para atingir as costelas.",
    dicas: ["Girar levemente o quadril"], erros: ["Perder o equilíbrio para o lado"] },
  { id: "g-joelho-salto", nome: "Joelhada saltada", thai: "Khao Loi", cat: "joelho", nivel: 3, ataque: true, curto: "joelhada saltada",
    desc: "Salto com troca de pernas projetando o joelho no tronco ou rosto. Exige explosão e leitura de distância.",
    dicas: ["Usar em contra-ataque ao avanço do oponente"], erros: ["Saltar de longe demais"] },
  { id: "g-joelho-curto", nome: "Joelhada curta (no clinch)", thai: "Khao Noi", cat: "joelho", nivel: 2, ataque: true, curto: "joelhada curta",
    desc: "Joelhadas curtas e rápidas na coxa ou costela durante o clinch, para pontuar e cansar.",
    dicas: ["Alternar pernas", "Manter postura alta"], erros: ["Curvar as costas no clinch"] },

  // ---------------------------------------------------------- cotoveladas
  { id: "g-cot-horiz", nome: "Cotovelada horizontal", thai: "Sok Tad", cat: "cotovelo", nivel: 2, ataque: true, curto: "cotovelada horizontal",
    desc: "Cotovelo em arco horizontal na altura do rosto, girando o quadril. Golpe de curta distância.",
    dicas: ["Mão aberta ou fechada próxima à cabeça", "Outra mão protege"], erros: ["Abrir demais o movimento"] },
  { id: "g-cot-desc", nome: "Cotovelada diagonal descendente", thai: "Sok Ti", cat: "cotovelo", nivel: 2, ataque: true, curto: "cotovelada descendente",
    desc: "Cotovelo de cima para baixo em diagonal, cortando a guarda. Muito usado em contra-ataque.",
    dicas: ["Elevar o cotovelo antes de descer"], erros: ["Baixar a guarda oposta"] },
  { id: "g-cot-asc", nome: "Cotovelada ascendente", thai: "Sok Ngat", cat: "cotovelo", nivel: 3, ataque: true, curto: "cotovelada ascendente",
    desc: "Cotovelo de baixo para cima, entrando por dentro da guarda, mirando o queixo.",
    dicas: ["Impulsionar com as pernas"], erros: ["Telegrafar baixando o braço"] },
  { id: "g-cot-lanca", nome: "Cotovelada em lança", thai: "Sok Phung", cat: "cotovelo", nivel: 3, ataque: true, curto: "cotovelada em lança",
    desc: "Cotovelo projetado para frente, como uma estocada, entrando na guarda do adversário.",
    dicas: ["Avançar o quadril junto"], erros: ["Ficar parado na frente após o golpe"] },
  { id: "g-cot-martelo", nome: "Cotovelada martelo (de cima)", thai: "Sok Sab", cat: "cotovelo", nivel: 3, ataque: true, curto: "cotovelada martelo",
    desc: "Cotovelo descendo verticalmente, normalmente após saltar ou quando o adversário abaixa a cabeça.",
    dicas: ["Controle total no treino em dupla"], erros: ["Executar sem controle em treino"] },
  { id: "g-cot-giro", nome: "Cotovelada giratória", thai: "Sok Klap", cat: "cotovelo", nivel: 4, ataque: true, curto: "cotovelada giratória",
    desc: "Giro de costas atingindo com o cotovelo. Alto risco e alta recompensa; treinar apenas com domínio técnico.",
    dicas: ["Fintar antes do giro", "Girar sobre a ponta do pé"], erros: ["Girar de longe", "Perder o adversário de vista"] },

  // ---------------------------------------------------------- defesas
  { id: "g-bloq-chute", nome: "Bloqueio de chute com a canela", cat: "defesa", nivel: 1, ataque: false, curto: "bloqueio de canela",
    desc: "Levantar o joelho apontando a canela para fora, na direção do chute, mantendo a guarda alta. Defesa básica contra low kick e chute médio.",
    dicas: ["Joelho próximo ao cotovelo", "Voltar rápido para a base e contra-atacar"], erros: ["Virar de costas", "Bloquear com a coxa"] },
  { id: "g-bloq-alto", nome: "Bloqueio alto (cobertura)", cat: "defesa", nivel: 1, ataque: false, curto: "cobertura",
    desc: "Antebraço e luva cobrem a lateral da cabeça contra chute alto, gancho ou cotovelada.",
    dicas: ["Encostar a luva na cabeça", "Cotovelo fechado"], erros: ["Fechar os olhos"] },
  { id: "g-aparar", nome: "Aparar o soco (parry)", cat: "defesa", nivel: 1, ataque: false, curto: "aparar",
    desc: "Desviar o soco reto com um toque da palma da mão, abrindo espaço para o contra-ataque.",
    dicas: ["Movimento curto", "Não ir buscar a mão do adversário"], erros: ["Movimento amplo que abre a guarda"] },
  { id: "g-esquiva", nome: "Esquiva lateral (slip)", cat: "defesa", nivel: 2, ataque: false, curto: "esquiva",
    desc: "Pequena rotação do tronco e dos joelhos tirando a cabeça da linha do soco reto.",
    dicas: ["Olhos no adversário", "Esquivar o mínimo necessário"], erros: ["Esquivar baixando a cabeça para frente"] },
  { id: "g-pendulo", nome: "Esquiva para trás (lean back)", cat: "defesa", nivel: 2, ataque: false, curto: "esquiva para trás",
    desc: "Inclinação do tronco para trás saindo do alcance do chute alto ou soco, com a mão da frente protegendo.",
    dicas: ["Peso na perna de trás", "Voltar contra-atacando"], erros: ["Ficar de olhos para o teto"] },
  { id: "g-pegar-chute", nome: "Pegada de chute e contra-ataque", cat: "defesa", nivel: 3, ataque: false, curto: "pegar o chute",
    desc: "Absorver o chute médio com o braço e prender a perna do adversário, seguindo com soco, low kick na perna de apoio ou desequilíbrio.",
    dicas: ["Dar um passo para dentro ou para fora", "Pegar e responder rápido"], erros: ["Segurar a perna por muito tempo"] },
  { id: "g-teep-defesa", nome: "Teep de contenção", cat: "defesa", nivel: 2, ataque: false, curto: "teep de contenção",
    desc: "Teep usado para interromper a entrada do adversário antes que ele chute ou soque.",
    dicas: ["Timing antes da entrada"], erros: ["Teep atrasado"] },

  // ---------------------------------------------------------- clinch
  { id: "g-clinch-pegada", nome: "Pegada de clinch (nuca)", thai: "Chap Kho", cat: "clinch", nivel: 2, ataque: false, curto: "pegada de clinch",
    desc: "Mãos sobrepostas atrás da cabeça do adversário, antebraços pressionando o pescoço/clavícula, cotovelos fechados.",
    dicas: ["Postura alta, quadril à frente", "Cotovelos juntos"], erros: ["Entrelaçar os dedos", "Curvar as costas"] },
  { id: "g-clinch-giro", nome: "Giro e desequilíbrio no clinch", cat: "clinch", nivel: 3, ataque: false, curto: "desequilíbrio",
    desc: "Girar o adversário usando a pegada e o passo lateral para tirar o equilíbrio e abrir espaço para joelhadas.",
    dicas: ["Passo em ângulo + puxada", "Combinar com joelhada"], erros: ["Puxar só com os braços"] },
  { id: "g-clinch-saida", nome: "Saída do clinch", cat: "clinch", nivel: 2, ataque: false, curto: "saída do clinch",
    desc: "Recuperar a postura colocando o antebraço no pescoço/rosto do adversário e quadril à frente, ou girar e sair com cotovelada.",
    dicas: ["Postura antes de força"], erros: ["Ficar curvado"] },
  { id: "g-clinch-inside", nome: "Disputa por dentro (troca de pegada)", cat: "clinch", nivel: 3, ataque: false, curto: "disputa de pegada",
    desc: "Trocar continuamente os braços por dentro dos do adversário para conquistar a pegada dominante.",
    dicas: ["Braço por dentro vence"], erros: ["Parar de disputar e ficar passivo"] },
];

const ALONGAMENTOS = [
  // dinâmicos (pré-treino)
  { id: "a-balanco-frontal", nome: "Balanço de perna frontal", regiao: "Posterior de coxa e quadril", tipo: "dinamico", nivel: 1, dose: "10 por perna",
    desc: "Apoiado em uma parede, balance a perna estendida para frente e para trás de forma controlada, aumentando a amplitude aos poucos.",
    cuidados: "Sem trancos; amplitude progressiva." },
  { id: "a-balanco-lateral", nome: "Balanço de perna lateral", regiao: "Adutores e abdutores", tipo: "dinamico", nivel: 1, dose: "10 por perna",
    desc: "De frente para a parede, balance a perna cruzando à frente do corpo e abrindo para o lado.", cuidados: "Tronco estável." },
  { id: "a-circulo-quadril", nome: "Círculos de quadril com joelho elevado", regiao: "Quadril", tipo: "dinamico", nivel: 1, dose: "8 por lado, cada sentido",
    desc: "Eleve o joelho e desenhe círculos amplos de dentro para fora e de fora para dentro (abrir e fechar o portão).", cuidados: "Apoie-se se precisar." },
  { id: "a-afundo-rotacao", nome: "Afundo com rotação de tronco", regiao: "Flexores do quadril e coluna torácica", tipo: "dinamico", nivel: 1, dose: "6 por lado",
    desc: "Dê um passo à frente em afundo e gire o tronco para o lado da perna da frente, braços estendidos.", cuidados: "Joelho da frente alinhado com o pé." },
  { id: "a-rotacao-ombro", nome: "Rotação de ombros e braços", regiao: "Ombros", tipo: "dinamico", nivel: 1, dose: "15 para frente e 15 para trás",
    desc: "Círculos com os braços estendidos, de pequenos a amplos.", cuidados: "Movimento contínuo e relaxado." },
  { id: "a-tornozelo", nome: "Mobilidade de tornozelo", regiao: "Tornozelos e panturrilha", tipo: "dinamico", nivel: 1, dose: "10 por lado",
    desc: "Em posição de afundo, leve o joelho da frente à frente além da ponta do pé sem tirar o calcanhar do chão.", cuidados: "Importante para chutes e pivôs." },
  { id: "a-punhos", nome: "Mobilidade de punhos e mãos", regiao: "Punhos e antebraços", tipo: "dinamico", nivel: 1, dose: "30 segundos",
    desc: "Círculos de punho, abrir e fechar as mãos, apoio leve das palmas no chão com balanço.", cuidados: "Antes de bandagem e luvas." },
  { id: "a-chute-controlado", nome: "Chute controlado em amplitude", regiao: "Quadril e posteriores", tipo: "dinamico", nivel: 2, dose: "8 por perna",
    desc: "Chutes circulares lentos, subindo a altura gradualmente, sem impacto.", cuidados: "Não forçar a altura." },
  { id: "a-ponte-dinamica", nome: "Inchworm (caminhada com as mãos)", regiao: "Posteriores, ombros e core", tipo: "dinamico", nivel: 2, dose: "6 repetições",
    desc: "Em pé, leve as mãos ao chão e caminhe com elas até a prancha; volte caminhando os pés até as mãos.", cuidados: "Joelhos podem flexionar." },

  // estáticos (pós-treino)
  { id: "a-quadriceps", nome: "Quadríceps em pé", regiao: "Quadríceps", tipo: "estatico", nivel: 1, dose: "30 s por perna",
    desc: "Segure o pé atrás, levando o calcanhar ao glúteo, joelhos juntos e quadril encaixado.", cuidados: "Apoie-se para não perder o equilíbrio." },
  { id: "a-posterior", nome: "Posterior de coxa sentado", regiao: "Posteriores de coxa", tipo: "estatico", nivel: 1, dose: "30 s por perna",
    desc: "Sentado com uma perna estendida, incline o tronco à frente com a coluna alongada em direção ao pé.", cuidados: "Não arredondar as costas." },
  { id: "a-borboleta", nome: "Borboleta", regiao: "Adutores", tipo: "estatico", nivel: 1, dose: "40 s",
    desc: "Sentado, plantas dos pés unidas, joelhos para os lados; aproxime os calcanhares e incline levemente o tronco.", cuidados: "Não empurrar os joelhos com força." },
  { id: "a-flexor-quadril", nome: "Flexor do quadril ajoelhado", regiao: "Flexores do quadril (iliopsoas)", tipo: "estatico", nivel: 1, dose: "30 s por lado",
    desc: "Ajoelhado em afundo, contraia o glúteo da perna de trás e avance levemente o quadril.", cuidados: "Use um apoio macio para o joelho." },
  { id: "a-figura4", nome: "Glúteo e piriforme (figura 4)", regiao: "Glúteos", tipo: "estatico", nivel: 1, dose: "30 s por lado",
    desc: "Deitado, cruze o tornozelo sobre o joelho oposto e puxe a coxa de baixo em direção ao peito.", cuidados: "Mantenha a cabeça apoiada." },
  { id: "a-panturrilha", nome: "Panturrilha na parede", regiao: "Panturrilhas", tipo: "estatico", nivel: 1, dose: "30 s por perna",
    desc: "Mãos na parede, perna de trás estendida e calcanhar no chão, incline o corpo à frente.", cuidados: "Pé de trás apontado para frente." },
  { id: "a-ombro-cruzado", nome: "Ombro cruzado", regiao: "Ombros (posterior)", tipo: "estatico", nivel: 1, dose: "30 s por lado",
    desc: "Leve o braço estendido à frente do peito e puxe-o com o outro braço.", cuidados: "Ombro baixo, longe da orelha." },
  { id: "a-triceps", nome: "Tríceps acima da cabeça", regiao: "Tríceps e dorsais", tipo: "estatico", nivel: 1, dose: "30 s por lado",
    desc: "Leve a mão às costas por trás da cabeça e empurre o cotovelo suavemente com a outra mão.", cuidados: "Sem inclinar a cabeça à frente." },
  { id: "a-peitoral", nome: "Peitoral na parede", regiao: "Peitoral e ombro anterior", tipo: "estatico", nivel: 1, dose: "30 s por lado",
    desc: "Antebraço apoiado na parede na altura do ombro, gire o tronco para o lado oposto.", cuidados: "Muito útil após muitos socos." },
  { id: "a-pescoco", nome: "Pescoço lateral", regiao: "Trapézio e pescoço", tipo: "estatico", nivel: 1, dose: "20 s por lado",
    desc: "Incline a cabeça levando a orelha ao ombro, com o ombro oposto relaxado para baixo.", cuidados: "Nunca puxar com força — o clinch já exige o pescoço." },
  { id: "a-crianca", nome: "Postura da criança", regiao: "Lombar, dorsais e quadril", tipo: "estatico", nivel: 1, dose: "40 s",
    desc: "Ajoelhado, sente sobre os calcanhares e leve o tronco à frente com os braços estendidos no chão.", cuidados: "Respiração lenta." },
  { id: "a-cobra", nome: "Cobra (extensão lombar)", regiao: "Abdômen e coluna", tipo: "estatico", nivel: 1, dose: "20 s",
    desc: "Deitado de bruços, apoie as mãos e estenda os braços elevando o tronco com o quadril no chão.", cuidados: "Evite se houver dor lombar." },
  { id: "a-torcao", nome: "Torção deitada", regiao: "Coluna e glúteos", tipo: "estatico", nivel: 1, dose: "30 s por lado",
    desc: "Deitado, leve o joelho dobrado para o lado oposto, braços abertos e ombros no chão.", cuidados: "Movimento suave." },
  { id: "a-sapo", nome: "Abertura sapo (frog)", regiao: "Adutores e quadril", tipo: "estatico", nivel: 2, dose: "40 s",
    desc: "Em quatro apoios, abra os joelhos para os lados com os pés alinhados aos joelhos e leve o quadril para trás.", cuidados: "Progressão lenta." },
  { id: "a-9090", nome: "Quadril 90/90", regiao: "Rotadores do quadril", tipo: "estatico", nivel: 2, dose: "40 s por lado",
    desc: "Sentado com as duas pernas em 90°, uma à frente e outra ao lado, incline o tronco sobre a perna da frente.", cuidados: "Tronco alongado." },
  { id: "a-abertura-lateral", nome: "Abertura lateral assistida", regiao: "Adutores e posteriores", tipo: "estatico", nivel: 3, dose: "45 s",
    desc: "Sentado com as pernas afastadas, incline o tronco à frente e para cada perna. Base para o chute alto.", cuidados: "Sem dor articular; apenas tensão muscular." },
];

const AQUECIMENTOS = [
  { id: "q-corda", nome: "Pular corda básico", tipo: "cardio", nivel: 1, dose: "3 min", equip: "corda",
    desc: "Saltos baixos na ponta dos pés, punhos girando a corda, cotovelos perto do corpo.", dicas: "Ritmo constante; respiração nasal no início." },
  { id: "q-corda-alt", nome: "Corda alternando os pés", tipo: "cardio", nivel: 2, dose: "3 min", equip: "corda",
    desc: "Corrida no lugar passando a corda, alternando os pés como no boxe.", dicas: "Ficar leve na ponta dos pés." },
  { id: "q-corda-dupla", nome: "Corda dupla (double under) intervalada", tipo: "cardio", nivel: 4, dose: "5 × 30 s", equip: "corda",
    desc: "Duas voltas da corda por salto, alternando com saltos simples.", dicas: "Punhos rápidos, salto um pouco mais alto." },
  { id: "q-corrida", nome: "Corrida estacionária", tipo: "cardio", nivel: 1, dose: "2 min",
    desc: "Corrida no lugar elevando os joelhos progressivamente.", dicas: "Braços acompanham o movimento." },
  { id: "q-polichinelo", nome: "Polichinelo", tipo: "cardio", nivel: 1, dose: "1 min",
    desc: "Saltos abrindo pernas e braços simultaneamente.", dicas: "Aterrissagem suave." },
  { id: "q-skipping", nome: "Skipping (joelho alto)", tipo: "cardio", nivel: 1, dose: "3 × 20 s",
    desc: "Corrida no lugar com joelhos na altura do quadril, ritmo acelerado.", dicas: "Postura ereta." },
  { id: "q-articular", nome: "Rotações articulares (cabeça aos pés)", tipo: "mobilidade", nivel: 1, dose: "3 min",
    desc: "Pescoço, ombros, cotovelos, punhos, tronco, quadril, joelhos e tornozelos — 10 rotações cada para os dois lados.", dicas: "Primeiro bloco de toda aula." },
  { id: "q-sombra-leve", nome: "Sombra leve (shadow boxing)", tipo: "tecnico", nivel: 1, dose: "2 × 2 min",
    desc: "Movimentação na base com golpes soltos, sem força, focando técnica e respiração.", dicas: "Imaginar o adversário; manter a guarda." },
  { id: "q-base-movimento", nome: "Deslocamento na base", tipo: "tecnico", nivel: 1, dose: "2 min",
    desc: "Frente, trás e laterais na base de luta, com mudanças de direção ao comando do professor.", dicas: "Sem cruzar os pés." },
  { id: "q-teep-sombra", nome: "Teeps alternados no ar", tipo: "tecnico", nivel: 1, dose: "20 por perna",
    desc: "Teeps lentos e controlados, subindo o joelho antes de estender.", dicas: "Equilíbrio na perna de apoio." },
  { id: "q-joelho-ar", nome: "Joelhadas no ar com puxada", tipo: "tecnico", nivel: 1, dose: "30 alternadas",
    desc: "Simule a pegada e puxe para baixo enquanto projeta o joelho.", dicas: "Quadril à frente." },
  { id: "q-chute-giro-quadril", nome: "Giros de quadril (preparação de chute)", tipo: "mobilidade", nivel: 1, dose: "15 por lado",
    desc: "Na base, gire o quadril e o pé de apoio como no chute, sem completar o golpe.", dicas: "Pé de apoio na ponta." },
  { id: "q-agachamento", nome: "Agachamento livre", tipo: "forca", nivel: 1, dose: "15 repetições",
    desc: "Pés na largura dos ombros, desça com o quadril para trás mantendo o peito aberto.", dicas: "Joelhos acompanham a ponta dos pés." },
  { id: "q-afundo", nome: "Afundo alternado", tipo: "forca", nivel: 1, dose: "10 por perna",
    desc: "Passo à frente descendo até o joelho de trás quase tocar o chão.", dicas: "Tronco ereto." },
  { id: "q-flexao", nome: "Flexão de braço", tipo: "forca", nivel: 1, dose: "10 repetições",
    desc: "Corpo alinhado, desça o peito próximo ao chão e empurre. Pode ser com joelhos apoiados.", dicas: "Abdômen contraído." },
  { id: "q-escalador", nome: "Escalador (mountain climber)", tipo: "cardio", nivel: 2, dose: "3 × 20 s",
    desc: "Em prancha alta, leve os joelhos alternadamente ao peito em ritmo acelerado.", dicas: "Quadril baixo." },
  { id: "q-burpee", nome: "Burpee leve", tipo: "cardio", nivel: 2, dose: "10 repetições",
    desc: "Agacha, mãos no chão, pés para trás em prancha, volta e salta.", dicas: "Sem flexão no aquecimento." },
  { id: "q-sprawl", nome: "Sprawl + subida em guarda", tipo: "tecnico", nivel: 3, dose: "10 repetições",
    desc: "Lance as pernas para trás baixando o quadril e volte rapidamente para a base com guarda alta.", dicas: "Retorno explosivo." },
  { id: "q-sombra-ritmo", nome: "Sombra em ritmo de luta", tipo: "tecnico", nivel: 3, dose: "2 × 3 min",
    desc: "Sombra com trocas de ritmo, fintas, entradas e saídas, usando todas as armas.", dicas: "Simular o round inteiro." },
  { id: "q-corrida-ringue", nome: "Corrida ao redor do tatame/ringue", tipo: "cardio", nivel: 1, dose: "4 min",
    desc: "Corrida leve com variações: lateral, de costas, skipping e chutes de calcanhar ao comando.", dicas: "Ótimo para turmas." },
  { id: "q-wai-kru", nome: "Wai Kru Ram Muay (tradição)", tipo: "tradicao", nivel: 3, dose: "3–5 min",
    desc: "Ritual tradicional de respeito ao professor e à arte, executado antes das lutas. Também aquece e trabalha equilíbrio e concentração.", dicas: "Ensinado pelo professor conforme a linhagem do CT." },
];

/* exercícios para o bloco de condicionamento do treino */
const CONDICIONAMENTO = [
  { nome: "Burpee", nivel: 1 }, { nome: "Agachamento com salto", nivel: 2 }, { nome: "Flexão de braço", nivel: 1 },
  { nome: "Abdominal canivete", nivel: 2 }, { nome: "Prancha", nivel: 1 }, { nome: "Escalador (mountain climber)", nivel: 1 },
  { nome: "Joelhadas alternadas no saco", nivel: 1, equip: "saco" }, { nome: "Chutes médios alternados no saco", nivel: 2, equip: "saco" },
  { nome: "Socos retos rápidos (sem parar)", nivel: 1 }, { nome: "Afundo saltado", nivel: 3 }, { nome: "Polichinelo", nivel: 1 },
  { nome: "Abdominal bicicleta", nivel: 1 }, { nome: "Teeps alternados no saco", nivel: 1, equip: "saco" },
  { nome: "Sprawl", nivel: 2 }, { nome: "Corda em velocidade", nivel: 1, equip: "corda" },
  { nome: "Flexão explosiva", nivel: 3 }, { nome: "Agachamento isométrico (cadeirinha)", nivel: 1 },
  { nome: "Cotoveladas alternadas no saco", nivel: 3, equip: "saco" },
];

/* ---------------------------------------------------------------------------
   ALIMENTOS (valores aproximados por porção-base, referências TACO/USDA)
   g: grupo · u: unidade da porção ("g" escalável em gramas; "un"/"col"/"ml")
   tags: lactose | gluten | carne | peixe | ovo
--------------------------------------------------------------------------- */
const ALIMENTOS = [
  // carboidratos principais (porção 100 g cozido)
  { id: "arroz", nome: "Arroz branco cozido", g: "carbo", base: 100, u: "g", kcal: 128, p: 2.5, c: 28.1, gd: 0.2, tags: [] },
  { id: "arroz-int", nome: "Arroz integral cozido", g: "carbo", base: 100, u: "g", kcal: 124, p: 2.6, c: 25.8, gd: 1.0, tags: [] },
  { id: "macarrao", nome: "Macarrão cozido", g: "carbo", base: 100, u: "g", kcal: 150, p: 5.3, c: 30.0, gd: 0.9, tags: ["gluten"] },
  { id: "batata-doce", nome: "Batata-doce cozida", g: "carbo", base: 100, u: "g", kcal: 80, p: 0.6, c: 18.4, gd: 0.1, tags: [] },
  { id: "macaxeira", nome: "Macaxeira cozida", g: "carbo", base: 100, u: "g", kcal: 125, p: 0.6, c: 30.1, gd: 0.3, tags: [] },
  { id: "cuscuz", nome: "Cuscuz de milho", g: "carbo", base: 100, u: "g", kcal: 113, p: 2.2, c: 25.3, gd: 0.7, tags: [] },
  { id: "inhame", nome: "Inhame cozido", g: "carbo", base: 100, u: "g", kcal: 97, p: 2.1, c: 23.2, gd: 0.1, tags: [] },
  // café da manhã
  { id: "pao", nome: "Pão francês", g: "cafe", base: 1, u: "un", peso: 50, kcal: 150, p: 4.0, c: 29.3, gd: 1.6, tags: ["gluten"] },
  { id: "pao-int", nome: "Pão integral (fatia)", g: "cafe", base: 2, u: "fatias", peso: 50, kcal: 125, p: 5.9, c: 22.0, gd: 1.9, tags: ["gluten"] },
  { id: "tapioca", nome: "Tapioca (goma)", g: "cafe", base: 50, u: "g", kcal: 120, p: 0.0, c: 29.5, gd: 0.0, tags: [] },
  { id: "cuscuz-cafe", nome: "Cuscuz de milho", g: "cafe", base: 100, u: "g", kcal: 113, p: 2.2, c: 25.3, gd: 0.7, tags: [] },
  { id: "aveia", nome: "Aveia em flocos", g: "cafe", base: 30, u: "g", kcal: 117, p: 4.3, c: 20.0, gd: 2.6, tags: ["gluten"] },
  // proteínas leves (café/lanche)
  { id: "ovo", nome: "Ovo cozido ou mexido", g: "prot-leve", base: 2, u: "un", kcal: 144, p: 12.6, c: 0.8, gd: 9.6, tags: ["ovo"] },
  { id: "queijo", nome: "Queijo minas frescal", g: "prot-leve", base: 30, u: "g", kcal: 80, p: 5.2, c: 1.0, gd: 6.0, tags: ["lactose"] },
  { id: "iogurte", nome: "Iogurte natural", g: "prot-leve", base: 170, u: "g", kcal: 104, p: 6.5, c: 7.8, gd: 5.4, tags: ["lactose"] },
  { id: "pasta-amend", nome: "Pasta de amendoim", g: "prot-leve", base: 15, u: "g", kcal: 90, p: 3.9, c: 3.0, gd: 7.5, tags: [] },
  { id: "tofu-mexido", nome: "Tofu mexido", g: "prot-leve", base: 80, u: "g", kcal: 115, p: 12.6, c: 2.4, gd: 7.0, tags: [] },
  // proteínas principais (100 g pronto)
  { id: "frango", nome: "Peito de frango grelhado", g: "prot", base: 100, u: "g", kcal: 159, p: 32.0, c: 0.0, gd: 2.5, tags: ["carne"] },
  { id: "patinho", nome: "Carne bovina magra (patinho)", g: "prot", base: 100, u: "g", kcal: 219, p: 35.9, c: 0.0, gd: 7.3, tags: ["carne"] },
  { id: "peixe", nome: "Peixe assado (tambaqui/tilápia)", g: "prot", base: 100, u: "g", kcal: 140, p: 26.0, c: 0.0, gd: 3.8, tags: ["peixe"] },
  { id: "carne-moida", nome: "Carne moída refogada", g: "prot", base: 100, u: "g", kcal: 212, p: 26.7, c: 0.0, gd: 10.9, tags: ["carne"] },
  { id: "atum", nome: "Atum em água", g: "prot", base: 100, u: "g", kcal: 116, p: 26.0, c: 0.0, gd: 1.0, tags: ["peixe"] },
  { id: "ovos-almoco", nome: "Omelete (3 ovos)", g: "prot", base: 3, u: "ovos", kcal: 216, p: 18.9, c: 1.2, gd: 14.4, tags: ["ovo"] },
  { id: "tofu", nome: "Tofu grelhado", g: "prot", base: 120, u: "g", kcal: 173, p: 18.8, c: 3.6, gd: 10.4, tags: [] },
  // leguminosas (100 g cozido)
  { id: "feijao", nome: "Feijão carioca", g: "leg", base: 100, u: "g", kcal: 76, p: 4.8, c: 13.6, gd: 0.5, tags: [] },
  { id: "feijao-preto", nome: "Feijão preto", g: "leg", base: 100, u: "g", kcal: 77, p: 4.5, c: 14.0, gd: 0.5, tags: [] },
  { id: "lentilha", nome: "Lentilha", g: "leg", base: 100, u: "g", kcal: 93, p: 6.3, c: 16.3, gd: 0.5, tags: [] },
  { id: "grao-bico", nome: "Grão-de-bico", g: "leg", base: 100, u: "g", kcal: 164, p: 8.9, c: 27.4, gd: 2.6, tags: [] },
  // vegetais (porção fixa)
  { id: "salada", nome: "Salada de folhas (alface, rúcula, couve)", g: "veg", base: 1, u: "prato", kcal: 15, p: 1.2, c: 2.4, gd: 0.2, tags: [] },
  { id: "tomate", nome: "Tomate e pepino", g: "veg", base: 100, u: "g", kcal: 17, p: 0.8, c: 3.4, gd: 0.2, tags: [] },
  { id: "brocolis", nome: "Brócolis cozido", g: "veg", base: 80, u: "g", kcal: 20, p: 1.7, c: 3.6, gd: 0.3, tags: [] },
  { id: "abobora", nome: "Abóbora cozida", g: "veg", base: 80, u: "g", kcal: 24, p: 0.6, c: 5.4, gd: 0.1, tags: [] },
  { id: "cenoura", nome: "Cenoura e beterraba", g: "veg", base: 80, u: "g", kcal: 32, p: 1.0, c: 7.0, gd: 0.1, tags: [] },
  { id: "jambu", nome: "Jambu e cheiro-verde refogados", g: "veg", base: 60, u: "g", kcal: 20, p: 1.5, c: 2.8, gd: 0.4, tags: [] },
  // frutas
  { id: "banana", nome: "Banana", g: "fruta", base: 1, u: "un", kcal: 70, p: 0.9, c: 18.2, gd: 0.2, tags: [] },
  { id: "maca", nome: "Maçã", g: "fruta", base: 1, u: "un", kcal: 72, p: 0.4, c: 19.1, gd: 0.2, tags: [] },
  { id: "mamao", nome: "Mamão", g: "fruta", base: 150, u: "g", kcal: 60, p: 0.8, c: 15.4, gd: 0.2, tags: [] },
  { id: "laranja", nome: "Laranja", g: "fruta", base: 1, u: "un", kcal: 70, p: 1.3, c: 17.5, gd: 0.2, tags: [] },
  { id: "manga", nome: "Manga", g: "fruta", base: 120, u: "g", kcal: 77, p: 0.5, c: 20.0, gd: 0.3, tags: [] },
  { id: "acai", nome: "Açaí puro (sem açúcar)", g: "fruta", base: 150, u: "g", kcal: 87, p: 1.2, c: 9.3, gd: 5.9, tags: [] },
  { id: "abacaxi", nome: "Abacaxi", g: "fruta", base: 150, u: "g", kcal: 72, p: 1.3, c: 18.5, gd: 0.2, tags: [] },
  // lanches
  { id: "castanha", nome: "Castanha-do-pará", g: "oleag", base: 3, u: "un", kcal: 79, p: 1.7, c: 1.5, gd: 8.0, tags: [] },
  { id: "amendoim", nome: "Amendoim torrado", g: "oleag", base: 20, u: "g", kcal: 117, p: 5.0, c: 3.2, gd: 9.8, tags: [] },
  { id: "leite", nome: "Leite desnatado", g: "oleag", base: 200, u: "ml", kcal: 70, p: 6.6, c: 10.0, gd: 0.4, tags: ["lactose"] },
  // gordura de preparo
  { id: "azeite", nome: "Azeite de oliva", g: "gord", base: 1, u: "colher de sopa", kcal: 72, p: 0, c: 0, gd: 8.0, tags: [] },
];

const RESTRICOES = [
  { id: "vegetariano", nome: "Vegetariano", exclui: ["carne", "peixe"] },
  { id: "vegano", nome: "Vegano", exclui: ["carne", "peixe", "ovo", "lactose"] },
  { id: "sem-lactose", nome: "Sem lactose", exclui: ["lactose"] },
  { id: "sem-gluten", nome: "Sem glúten", exclui: ["gluten"] },
  { id: "sem-peixe", nome: "Não come peixe", exclui: ["peixe"] },
  { id: "sem-ovo", nome: "Sem ovo", exclui: ["ovo"] },
];

const OBJETIVOS = ["Condicionamento", "Emagrecimento", "Técnica", "Defesa pessoal", "Ganho de massa", "Competição", "Saúde"];

/* ---------------------------------------------------------------------------
   TRABALHO EM DUPLA E TRIO (aquecimentos e condicionamento em grupo)
--------------------------------------------------------------------------- */
const AQUEC_GRUPO = [
  { id: "qd-espelho", grupo: "dupla", nivel: 1, nome: "Espelho em dupla", dose: "2 min",
    desc: "Frente a frente na base: um conduz o deslocamento (frente, trás, lados e pivô) e o outro acompanha como espelho. Trocam no meio." },
  { id: "qd-ombro", grupo: "dupla", nivel: 1, nome: "Toque no ombro", dose: "2 × 1 min",
    desc: "Tentem tocar o ombro do parceiro com a mão aberta, protegendo o próprio com guarda e deslocamento." },
  { id: "qd-joelho", grupo: "dupla", nivel: 1, nome: "Toque no joelho", dose: "1 min",
    desc: "Mesmo jogo tocando o joelho: obriga a baixar o quadril e trabalhar a base." },
  { id: "qd-jab-ombro", grupo: "dupla", nivel: 2, nome: "Jab no ombro e esquiva", dose: "2 min",
    desc: "A solta jab leve mirando o ombro; B esquiva ou apara. Trocam a cada 30 s." },
  { id: "qd-teep", grupo: "dupla", nivel: 1, nome: "Teep de empurrão controlado", dose: "10 por perna",
    desc: "B segura um aparador na barriga; A empurra com teep controlado, B dá um passo para trás e volta à base." },
  { id: "qd-flexao", grupo: "dupla", nivel: 1, nome: "Flexão com toque de mão", dose: "10 repetições",
    desc: "Frente a frente em prancha alta: a cada flexão, toquem a mão do parceiro, alternando os lados." },
  { id: "qd-agachamento", grupo: "dupla", nivel: 1, nome: "Agachamento costas com costas", dose: "12 repetições",
    desc: "Costas apoiadas e braços entrelaçados: desçam e subam juntos, no mesmo ritmo." },
  { id: "qt-bobinho", grupo: "trio", nivel: 1, nome: "Bobinho de toques", dose: "3 × 1 min",
    desc: "Dois tentam tocar o ombro do aluno do meio, que se defende com guarda e deslocamento. Troca quem fica no meio." },
  { id: "qt-roda", grupo: "trio", nivel: 1, nome: "Triângulo de deslocamento", dose: "2 min",
    desc: "Em triângulo, o professor chama a direção; os três se deslocam mantendo a distância entre si." },
  { id: "qt-passe", grupo: "trio", nivel: 1, nome: "Passe da luva com agachamento", dose: "1 min",
    desc: "Passem uma luva em roda; quem recebe faz um agachamento antes de passar." },
];

const COND_GRUPO = [
  { grupo: "dupla", nivel: 1, nome: "Prancha batendo a mão do parceiro" },
  { grupo: "dupla", nivel: 1, nome: "Abdominal com soco no aparador do parceiro" },
  { grupo: "dupla", nivel: 1, nome: "Joelhadas no aparador do parceiro, sem parar" },
  { grupo: "dupla", nivel: 1, nome: "Socos retos no aparador do parceiro" },
  { grupo: "dupla", nivel: 2, nome: "Carrinho de mão (um segura as pernas do outro)" },
  { grupo: "trio", nivel: 1, nome: "Trio: um segura o aparador, um golpeia, um agacha — rodízio" },
  { grupo: "trio", nivel: 1, nome: "Trio: socos no aparador enquanto o terceiro faz prancha" },
  { grupo: "trio", nivel: 2, nome: "Trio: prancha em linha, o da ponta corre até a frente" },
];

/* defesas adequadas para cada tipo de ataque (id do golpe de defesa, nível mínimo) */
const DEFESA_PARA = {
  soco: [["g-aparar", 1], ["g-bloq-alto", 1], ["g-esquiva", 2], ["g-pendulo", 2]],
  chute: [["g-bloq-chute", 1], ["g-pegar-chute", 3]],
  "chute-alto": [["g-bloq-alto", 1], ["g-pendulo", 2]],
  teep: [["g-aparar", 1], ["g-pendulo", 2]],
  joelho: [["g-teep-defesa", 2], ["g-bloq-alto", 1]],
  cotovelo: [["g-bloq-alto", 1]],
};
