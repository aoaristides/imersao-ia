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

## Cenários da T05 (escritos)

| Arquivo | Passos | Resultado esperado |
| --- | --- | --- |
| `login/entrar-por-link-profundo.spec.ts` | Sem cookie, abrir `/canais/geral?aba=fixados`; entrar | URL `/entrar?para=%2Fcanais%2Fgeral%3Faba%3Dfixados`; depois de entrar, a URL é `/canais/geral?aba=fixados` |
| `login/para-externo-cai-na-home.spec.ts` | Abrir `/entrar?para=` com `//outro-site`, `https://outro-site` e `/\outro-site`; entrar | Cai na Home |
| `login/logada-em-entrar-vai-para-a-home.spec.ts` | Logada, abrir `/entrar` | URL `/` |
| `login/sessao-desconhecida-em-entrar-mostra-o-formulario.spec.ts` | Cookie desconhecido; abrir `/entrar` | Formulário visível e cookie apagado |
| `login/sessao-desconhecida-volta-para-entrar.spec.ts` | Cookie desconhecido; abrir `/canais/geral?aba=fixados` | URL de Entrar com o `para` e cookie apagado |

## Cenários da T06 (escritos)

| Arquivo | Passos | Resultado esperado |
| --- | --- | --- |
| `sessao/segunda-aba-ja-logada.spec.ts` | Logada numa página; abrir `/` em outra página do mesmo contexto | URL `/` e a Pessoa no shell |
| `sessao/navegador-reaberto-continua-logado.spec.ts` | Logada; salvar o estado do navegador; abrir um contexto novo com ele e `/` | Home, sem passar por Entrar |
| `sessao/sessao-revogada-volta-para-entrar.spec.ts` | Logada; apagar as Sessões da Pessoa no banco; navegar para `/` | Vai para Entrar |

## Cenários da T07 (escritos)

| Arquivo | Passos | Resultado esperado |
| --- | --- | --- |
| `sair/menu-do-avatar.spec.ts` | Focar o avatar, Enter; Esc; clicar no avatar | Menu com o nome e um único item "Sair do Full Cycle"; Esc fecha e devolve o foco; o clique abre de novo |
| `sair/sair-pelo-teclado.spec.ts` | Tab até o avatar, Enter, seta e Enter no item | Vai para Entrar, sem cookie e sem Sessão no banco |
| `sair/sair-com-a-api-recusando.spec.ts` | Apagar a Sessão no banco; escolher "Sair do Full Cycle" | Vai para Entrar e o cookie some |
| `sair/outra-aba-vai-para-entrar.spec.ts` | Duas abas logadas; sair numa; navegar para `/` na outra | A outra vai para Entrar |
| `sair/voltar-depois-de-sair.spec.ts` | Conferir o `Cache-Control` de `/`; sair; voltar pelo histórico | `no-store`; fica em Entrar, sem a Home |

## Cenários da T08 (escritos)

| Arquivo | Passos | Resultado esperado |
| --- | --- | --- |
| `login/tentativas-demais.spec.ts` | Errar a senha 5 vezes; enviar de novo com a senha certa | Alert "Muitas tentativas de entrar. Aguarde alguns minutos e tente de novo.", E-mail e Senha preenchidos, ainda em Entrar |

## Cenários das próximas tarefas (a escrever)

Falha ao verificar a Sessão (T09), acessibilidade da tela de erro (T09).
