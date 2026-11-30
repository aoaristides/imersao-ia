# Plano da F01-T10: Caminho de volta sem caractere de controle

Tarefa: [tarefa.md](tarefa.md) · Spec: [spec.md](../../spec.md) · PRD: [prd.md](../../prd.md)

## Critérios

### CA1

**Marca:** teste no Playwright

**Cenário:** Dado `/entrar?para=` com `/\t/outro-site` e, em outro caso, `/\n/outro-site`
(codificados na URL), quando a Pessoa entra, então vai para `/` e vê a Home.

**Teste previsto:** Playwright, `e2e/login/para-externo-cai-na-home.spec.ts`, os dois valores
acrescentados à lista que o teste já percorre.

### CA2

**Marca:** teste no Playwright

**Cenário:** Dado uma Pessoa logada, quando abre `/api/session/expired?para=%2F%09%2Foutro-site`,
então termina em `/` do chat, com a Home visível.

**Teste previsto:** Playwright, `e2e/sessao/expired-com-para-externo-fica-no-chat.spec.ts`.

### CA3

**Marca:** revisão humana + testes existentes

**Cenário:** Dado o diff, quando quem revisa abre `src/app/api/session/expired/route.ts`, então
encontra o redirect com `Location` relativo e nenhuma leitura de `host` ou `x-forwarded-proto`.
Os testes existentes da rota (`e2e/sessao/`, `e2e/login/sessao-desconhecida-volta-para-entrar`)
continuam passando.

### CA4

**Marca:** revisão humana

**Cenário:** O `docs/lld.md`, "Cliente" → "Voltar para onde ia", traz a recusa de caractere de
controle (U+0000 a U+001F e U+007F) em qualquer posição, com o porquê.

### CA5

**Marca:** verificação

**Cenário:** A "Verificação completa" do `apps/web/AGENTS.md` passa no contêiner.

## Contrato

### GET /api/session/expired · BFF · alterada

Mesmos destinos da 05 e da 09. O `Location` passa a ser relativo (`/`, `/entrar?para=...` ou o
caminho pedido), e o `?para=` com caractere de controle conta como inválido.

## Decisões

- **Recusar em vez de limpar.** Apagar os caracteres de controle reproduziria o que o parser faz
  e levaria ao `//outro-site`; recusar manda para a Home, como qualquer outro valor inválido.
- **Regex de caractere de controle em vez de normalizar com `new URL`.** Mantém a regra legível e
  igual ao LLD; a checagem por `new URL` dependeria do comportamento do parser em cada runtime.
- **`Location` relativo.** Navegadores resolvem `Location` relativo contra o endereço da
  requisição (RFC 9110, 10.2.2), então o destino nunca depende de cabeçalho repassado pelo proxy.
  Isso também tira o contorno do `0.0.0.0` que a 05 pôs na rota.

## Arquivos e interfaces

- `apps/web/src/app/utils/return-path.ts`: `isSafeReturnPath` recusa caractere de controle.
- `apps/web/src/app/api/session/expired/route.ts`: `redirectTo` com `Location` relativo.
- `apps/web/e2e/login/para-externo-cai-na-home.spec.ts`: dois valores novos.
- `apps/web/e2e/sessao/expired-com-para-externo-fica-no-chat.spec.ts`: novo.

## Testes existentes que mudam

`para-externo-cai-na-home.spec.ts` ganha dois casos; nenhum outro muda.

## Mudança de dados

Nenhuma.

## Documentos atualizados

- `docs/lld.md`, "Cliente" → "Voltar para onde ia" (no commit de plano).
