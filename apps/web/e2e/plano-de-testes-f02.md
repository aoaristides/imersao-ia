# Plano de testes da F02: Mensagens em canal público

Spec: [spec.md](../../../docs/funcionalidades/02-mensagens-em-canal-publico/spec.md), "Decisões de teste". A
spec é dona do que é coberto; este plano é dono dos passos de cada cenário. Semente:
`e2e/seed.spec.ts`. Fixtures em `e2e/fixtures.ts`: `person`, `loggedInPage`, e as da F02:
`publicChannel` (Canal `e2e-` só com a `person` como Membro; não se chama `channel` porque esse
nome é uma opção embutida do Playwright), `createChannel` (outro Canal, com o sufixo que ordena por
nome), `seedMessages` (Mensagens com datas conhecidas) e `createOtherPerson`.

## Cenários da T02 (escritos)

| Arquivo | Passos | Resultado esperado |
| --- | --- | --- |
| `conversa/abrir-canal-pela-barra-lateral.spec.ts` | Criar dois Canais; abrir a Home; clicar no segundo na barra lateral | Seção "Canais" com os dois em ordem alfabética, sem "Adicionar canal", Mensagens diretas nem Agentes; URL e título do segundo |
| `conversa/abrir-canal-pelo-teclado.spec.ts` | Tab até o link do Canal; Enter | Abre o Canal |
| `conversa/ler-as-mensagens-recentes.spec.ts` | Canal com Tópico e três Mensagens; abrir | Cabeçalho com nome e Tópico; Mensagens com autor, hora (14:10, fuso padrão) e texto; a última visível; foco na caixa |
| `conversa/conversa-nao-encontrada.spec.ts` | Abrir um uuid inexistente e um endereço que não é uuid | "Conversa não encontrada"; "Voltar ao início" leva a `/` |
| `conversa/enviar-mensagem.spec.ts` | Escrever, Shift+Enter, escrever, Enter; recarregar. Texto vazio | A Mensagem aparece com as duas linhas, a caixa esvazia e mantém o foco, e ela continua depois de recarregar; o botão fica desabilitado com o texto vazio |
| `conversa/home-abre-o-primeiro-canal.spec.ts` | Dois Canais; abrir `/` | Vai ao primeiro por ordem alfabética |
| `conversa/entrar-pelo-endereco-do-canal.spec.ts` | Sem Sessão, abrir `/conversas/<id>`; entrar | URL de Entrar com `?para=`; depois, o Canal |
| `conversa/voltar-e-avancar.spec.ts` | Abrir um Canal; clicar no outro; voltar; avançar | O Canal da tela acompanha |
| `conversa/envio-com-sessao-revogada.spec.ts` | Escrever; apagar as Sessões no banco; Enter | Vai a Entrar com o `?para=` da Conversa |
| `acessibilidade/conversa-sem-violacoes.spec.ts` | axe na Conversa | Sem violações |

A Home vazia segue provada por `login/entrar-ate-a-home.spec.ts`, da F01.

## Cenários da T03 (escritos)

| Arquivo | Passos | Resultado esperado |
| --- | --- | --- |
| `conversa/rolar-ate-o-comeco.spec.ts` | Canal com 120 Mensagens; abrir; rolar até o topo duas vezes | Abre nas mais recentes; a página anterior chega pela rota do BFF (`?before=`) e a Mensagem que estava no topo continua no mesmo lugar da tela; na segunda, as 120 estão na lista e aparece "Este é o começo do canal" com o Tópico |
| `conversa/carregar-anteriores-pelo-teclado.spec.ts` | Canal com 60 Mensagens; focar a área de rolagem e Page Up; Tab até o link; Enter | A área rola pela tecla; o link é alcançado pelo teclado e carrega as anteriores |
| `conversa/falha-ao-carregar-anteriores.spec.ts` | Abortar a rota do BFF; rolar ao topo; liberar a rota e clicar no link | As 50 Mensagens ficam e o link volta; o clique carrega as anteriores |
| `conversa/canal-sem-mensagens.spec.ts` | Abrir um Canal sem Mensagens | Só "Este é o começo do canal #nome", com o Tópico |
| `conversa/anteriores-com-sessao-revogada.spec.ts` | Apagar as Sessões; rolar ao topo | Vai a Entrar com o `?para=` da Conversa |

## Cenários da T04 (escritos)

| Arquivo | Passos | Resultado esperado |
| --- | --- | --- |
| `conversa/mensagens-agrupadas-por-dia.spec.ts` | Canal com uma Mensagem de ontem e três de hoje (duas do mesmo autor com 2 minutos de diferença); abrir. Outro Canal com duas do mesmo autor a 6 minutos | Divisores "Ontem" e "Hoje"; a segunda do autor é compacta (sem nome nem avatar, com a hora na calha); a de outra Pessoa é completa; depois do intervalo, a Mensagem é completa |
| `conversa/links-e-texto-puro.spec.ts` | Mensagens com um `https://`, com marcação HTML e com `javascript:`/`www.`; clicar no link | O link abre em outra aba, com `target="_blank"` e `rel="noopener noreferrer"`, sem o ponto final; a marcação aparece como texto; os outros esquemas ficam texto |
| `conversa/hora-no-fuso-do-navegador.spec.ts` | Navegador em `Asia/Tokyo`; Mensagem às 17:10 UTC; abrir | Cookie `fc_tz` gravado; hora 02:10 e divisor com o dia do fuso; sem aviso de hidratação |

## Cenários da T05 (escritos)

| Arquivo | Passos | Resultado esperado |
| --- | --- | --- |
| `conversa/limite-de-caracteres.spec.ts` | Escrever 4012, 4001 e 4000 caracteres; 4000 e 4001 emojis; caixa vazia ou só com espaços; Enter | "12 caracteres acima do limite" ("1 caractere ..." no singular), botão desabilitado e Enter sem enviar; no limite, o aviso some; o emoji conta 1; vazio desabilita |
| `conversa/mensagem-enviando.spec.ts` | Uma Mensagem gravada; segurar o POST do Server Action; enviar; liberar | A Mensagem aparece no fim, compacta, com a opacidade de "enviando"; ao liberar, vira a gravada no mesmo lugar |
| `conversa/envios-em-sequencia.spec.ts` | Enviar três Mensagens em sequência rápida; recarregar | Ordem do envio na lista e depois de recarregar |
| `conversa/falha-no-envio.spec.ts` | Abortar o POST; enviar; desfazer a rota e "Tentar de novo". Duas falhas, "Descartar" uma; recarregar | "Não foi possível enviar." com os dois botões; o reenvio grava uma Mensagem só; "Descartar" tira a Mensagem, e recarregar tira as que falharam |

## Cenários da T06 (escritos)

| Arquivo | Passos | Resultado esperado |
| --- | --- | --- |
| `conversa/home-abre-a-ultima-conversa.spec.ts` | Dois Canais; abrir o segundo; conferir o cookie; abrir `/`. Sem o cookie, abrir `/` | O cookie `fc_last_conversation` tem o id, `Path=/`, `SameSite=Lax` e 400 dias; a Home volta ao segundo; sem o cookie, vai ao primeiro |
| `conversa/home-ignora-conversa-fora-da-lista.spec.ts` | Cookie com um Canal de que a Pessoa não é Membro, e com um uuid que não existe; abrir `/` | Vai ao primeiro da lista |

A Home vazia segue provada por `login/entrar-ate-a-home.spec.ts` e por
`acessibilidade/entrar-e-home-sem-violacoes.spec.ts`, da F01. O erro da lista e o carregamento são
verificações do agente, em `tarefas/06-cair-na-ultima-conversa/erro-da-lista.md`.

## Cenários da T07 (escritos)

| Arquivo | Passos | Resultado esperado |
| --- | --- | --- |
| `conversa/secao-canais-recolhe.spec.ts` | Abrir um Canal; clicar no título "Canais" duas vezes; depois focá-lo e apertar Enter duas vezes | O botão alterna `aria-expanded` entre `true` e `false`, e a linha do Canal some e volta, pelo clique e pelo teclado |
| `conversa/linha-ativa.spec.ts` | Dois Canais; abrir o primeiro; clicar no segundo; voltar e avançar | A linha do Canal aberto tem `aria-current="page"` e a outra não, e a marca acompanha a troca, o voltar e o avançar |

O esqueleto e o erro da barra lateral e do histórico são verificações do agente, em
`tarefas/07-carregamento-e-erros-da-barra-lateral-e-da-conversa/erros-e-carregamento.md`.

## Cenários da T08 (escritos)

| Arquivo | Passos | Resultado esperado |
| --- | --- | --- |
| `conversa/gaveta-em-tela-estreita.spec.ts` | Em 767 de largura, abrir a Conversa; abrir a gaveta; Esc; abrir e clicar fora; abrir e escolher outro Canal. Em 1440, abrir a Conversa | Sem Rail nem barra lateral no shell e com o botão "Abrir navegação"; a gaveta ("Navegação") mostra o Rail e os Canais; Esc e o clique fora fecham, e o Esc devolve o foco ao botão; escolher um Canal muda a URL e fecha. Em 1440, sem o botão e com o Rail e a barra lateral |
| `conversa/gaveta-na-home-vazia.spec.ts` | Em 767, abrir a Home sem Canais; clicar no botão | O botão aparece e abre a gaveta |
| `acessibilidade/gaveta-sem-violacoes.spec.ts` | Em 767, abrir a gaveta; `@axe-core/playwright` | Sem violações |
