# CT Manager — Versão de demonstração

Cópia do sistema **só para mostrar a clientes**. Tudo é fictício (alunos, pagamentos, aulas) e fica **somente na memória**:
nada é gravado em disco e, quando o servidor reinicia, os dados voltam ao início. **Não tem nenhum dado real.**

## Entrar
Na tela de login há botões de entrada rápida:

| Perfil | Login | Senha |
|---|---|---|
| Administrador | `admin` | `demo1234` |
| Professor | `professor` | `demo1234` |
| Recepção | `recepcao` | `demo1234` |
| Instrutor | `instrutor` | `demo1234` |
| Aluno (portal) | nº da matrícula, ex.: `1` | primeiro nome + 123, ex.: `rafael123` |

O aluno nº 12 (Marina Sales) está com a **matrícula pausada**, para mostrar a pausa e a retomada.

## Rodar no seu computador
Precisa do [Node.js 22+](https://nodejs.org). No Windows, dê dois cliques em **`iniciar-demo.bat`** (o navegador abre sozinho).
No Linux/Mac: `./iniciar-demo.sh`. Endereço: http://localhost:3000

## Colocar na internet (link para mostrar)

### Opção A — Vercel (grátis)
1. Crie um repositório **separado** no GitHub chamado `CT-Manager-Demo` (privado, vazio) e envie esta pasta com **`subir-github-demo.bat`**.
2. Na Vercel: **Add New → Project →** escolha o `CT-Manager-Demo`.
3. Em *Framework Preset* deixe **Other**. Não precisa de Build Command nem de variáveis. Clique em **Deploy**.
4. Se o log reclamar de `node:sqlite`, vá em *Settings → General → Node.js Version* e escolha **22.x** (ou 24.x).

Limitação da Vercel: ela pode atender cada visita em uma "instância" diferente, então **o que alguém editar pode não aparecer para outra pessoa**
(e some quando a instância reinicia). Para mostrar o sistema isso é suficiente; as sessões de login são assinadas e valem em qualquer instância.

### Opção B — Railway / Render (os dados editados ficam coerentes enquanto o serviço estiver no ar)
Crie o serviço a partir deste repositório (usa o `Dockerfile`). **Não crie volume** e não precisa de variáveis.

## O que não funciona na demonstração (de propósito)
Backup/restauração, troca de senha, e editar ou excluir usuários ficam bloqueados, para um visitante não estragar o acesso dos outros.
O resto (cadastrar aluno, chamada, financeiro, pausa de matrícula, treinos, graduações, portal do aluno) é interativo.

## Para o sistema real
A versão de produção é outra (`CT-Manager`): esta pasta é só para demonstração e **não deve** receber dados de alunos.
