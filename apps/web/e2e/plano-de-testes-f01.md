# Plano de testes da F01: Login e sessão

Spec: [spec.md](../../../docs/funcionalidades/01-login-e-sessao/spec.md), "Decisões de teste". A spec é
dona do que é coberto; este plano é dono dos passos de cada cenário. Semente: `e2e/seed.spec.ts`
(abre `/entrar` com uma Pessoa pronta). Fixtures em `e2e/fixtures.ts`: `person` (Pessoa no banco
`chat`, e-mail `e2e-<uuid>@teste.local`) e `loggedInPage` (entra pelo formulário).

## Cenários da T03 (escritos)

| Arquivo | Passos | Resultado esperado |
| --- | --- | --- |
| `login/redireciona-sem-sessao.spec.ts` | Sem cookie, abrir `/` | URL `/entrar` e o título "Entrar no Full Cycle" |
| `login/sessao-desconhecida-volta-para-entrar.spec.ts` | Gravar um cookie de sessão com token que a API não conhece; abrir `/` | URL `/entrar` e o cookie apagado |
| `login/credenciais-incorretas.spec.ts` | Abrir `/entrar` (foco no E-mail); preencher o e-mail da `person` e uma senha errada; enviar | Mensagem abaixo da Senha, Senha vazia, com foco e `aria-invalid`; E-mail preenchido |
| `login/entrar-ate-a-home.spec.ts` | Entrar com a `person`; abrir outra página do mesmo contexto em `/` | Home com o Rail ("FC", "Início" ativo, avatar "AS"), a Sidebar "Full Cycle" e "Nenhuma conversa ainda"; a outra página já logada |

## Cenários da T04 (escritos)

| Arquivo | Passos | Resultado esperado |
| --- | --- | --- |
| `login/erros-de-preenchimento.spec.ts` | Enviar com os campos vazios; com e-mail fora do formato; com a Senha vazia; com os dois vazios | Mensagens abaixo dos campos, nenhum POST para `/entrar`, foco no primeiro campo inválido, `aria-invalid` e `aria-describedby`; o envio seguinte válido entra |
| `login/entrar-pelo-teclado.spec.ts` | Digitar o e-mail, Tab, a senha, Tab (botão), Shift+Tab, Enter | Chega à Home |
| `acessibilidade/entrar-e-home-sem-violacoes.spec.ts` | axe em Entrar, Entrar com erro de validação e Home | Sem violações |

## Cenários das próximas tarefas (a escrever)

`?para=` e quem logado abre `/entrar` (T05), segunda aba e reabrir o
navegador (T05), sair e voltar pelo histórico (T06), Sessão revogada (T07), tentativas demais
(T08), falha ao verificar a Sessão (T09), teclado e acessibilidade com axe (T04 e T09).
