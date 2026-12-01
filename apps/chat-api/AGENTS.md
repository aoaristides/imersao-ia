## Arquitetura

O projeto segue uma arquitetura em camadas, com separação clara entre a interface de usuário (HTTP), a lógica de negócio (services) e a infraestrutura (repositories, banco de dados, armazenamento de arquivos etc.).

## Design

O projeto segue os princípios de SOLID:

- **S**: Single Responsibility Principle - um módulo (conceito de unidade de código, como uma classe ou um service) deve ser responsável por um, e apenas um, ator.
- **O**: Open/Closed Principle (Princípio Aberto/Fechado) - módulos devem estar abertos para extensão, mas fechados para modificação.
- **L**: Liskov Substitution Principle (Princípio da Substituição de Liskov) - subclasses devem poder substituir suas classes base sem alterar o comportamento esperado.
- **I**: Interface Segregation Principle (Princípio da Segregação de Interfaces) - interfaces específicas são melhores do que uma interface genérica e inchada.
- **D**: Dependency Inversion Principle (Princípio da Inversão de Dependência) - módulos de alto nível não devem depender de módulos de baixo nível; ambos devem depender de abstrações.

Os serviços do projeto seguem os princípios do Service Layer, do Martin Fowler, mantendo a lógica de negócio isolada da infraestrutura e da interface de usuário.

## Comandos

Todos rodam no contêiner `chat-api`, a partir da raiz do repositório:

```bash
docker compose -f compose.yaml exec chat-api <comando>
```

| Comando | O que faz |
| --- | --- |
| `pnpm start:dev` | Sobe a API em modo watch (`http://localhost:3001` na máquina) |
| `pnpm test` | Suíte de unidade (`*.spec.ts`) |
| `pnpm test:int` | Suíte de integração (`*.int-spec.ts`) |
| `pnpm test:e2e` | Suíte de ponta a ponta (`test/*.e2e-spec.ts`) |
| `pnpm measure:latency` | Medição à mão do p95 do `message.created` (50 sockets, 200 Mensagens), fora da verificação completa; o resultado vai para o `medicao-p95.md` da tarefa |
| `pnpm measure:channels` | Medição à mão do p95 do `conversation.member_added` (50 sockets, 50 Canais públicos criados pelo REST), fora da verificação completa; o resultado vai para o `medicao-p95.md` da tarefa |
| `pnpm measure:typing` | Medição à mão do p95 do `typing.start` (50 sockets na sala da Conversa, 200 avisos), fora da verificação completa; o resultado vai para o `medicao-p95.md` da tarefa |
| `pnpm test:watch` | Roda os testes de unidade em modo watch |
| `pnpm test:cov` | Roda os testes de unidade e gera relatório de cobertura |
| `pnpm lint` | ESLint com as regras do `typescript-eslint` que usam tipos e o Prettier como regra |
| `pnpm format` | Prettier em `src/` e `test/` |
| `pnpm exec tsc --noEmit` | Checagem de tipos |
| `pnpm build` | Compila para `dist/` |
| `pnpm migration:generate migrations/<Nome>` | Gera uma migração a partir da diferença entre as entidades e o Banco do chat |
| `pnpm migration:run` | Roda as migrações pendentes no Banco do chat |
| `pnpm migration:revert` | Reverte a última migração rodada |
| `pnpm accounts create <e-mail> "<nome>"` | Comando de contas: cria a Pessoa. A conta entra em todos os Canais públicos, na mesma transação da criação (some a Pessoa se a participação falha). A senha é lida do terminal, sem eco, e nunca de argumento nem de variável; sem terminal, lê uma linha da entrada padrão. Recusa um e-mail que já existe |
| `pnpm accounts reset-password <e-mail>` | Lê a senha nova do terminal, troca o hash e revoga todas as Sessões da Pessoa |
| `pnpm accounts revoke-sessions <e-mail>` | Apaga todas as Sessões da Pessoa |
| `pnpm accounts purge-expired-sessions` | Apaga as Sessões vencidas |
| `pnpm channels create <nome> ["<tópico>"]` | Comando de canais: cria o Canal público com o nome (de 1 a 80 caracteres, em minúsculas, só letras, dígitos, `-` e `_`) e o Tópico opcional, e inclui todas as Pessoas como Membros. Recusa nome repetido ou inválido |
| `pnpm channels set-topic <nome> "<tópico>"` | Troca o Tópico do Canal público, pela mesma regra do `create`; o Tópico vazio (`""`) apaga o Tópico. Recusa nome que não existe (`Canal não encontrado: <nome>.`) e Tópico inválido |
| `pnpm channels list` | Lista os Canais públicos em ordem alfabética, uma linha por Canal: `#nome (N Membros) Tópico` |
| `pnpm channels remove-member <nome> <e-mail>` | Remove a Pessoa de um Canal privado: apaga a participação dela e não publica evento, então ela para de receber as Mensagens do Canal na hora e o Canal some da barra lateral ao recarregar a página. Recusa, sem mudar nada, Canal que não existe, Canal público, e-mail sem conta, Pessoa que não é Membro e o último Membro do Canal |

O `pnpm lint` roda com `--fix`: corrige o que dá e aponta o resto. O `pnpm format` reescreve os arquivos com o Prettier.

## Verificação completa

1. `pnpm lint`
2. `pnpm exec tsc --noEmit`
3. `pnpm test`
4. `pnpm test:int`
5. `pnpm test:e2e`
6. `pnpm build`

## Testes

O arquivo de teste leva o nome do arquivo testado. O sufixo define o nível do teste e a suíte que o executa:

| Nível | Sufixo | Onde fica | O que exercita |
| --- | --- | --- | --- |
| Unidade | `.spec.ts` | Ao lado do código, em `src/` | Testes de unidade testam uma classe isolada |
| Integração | `.int-spec.ts` | Ao lado do código, em `src/` | Testes de integração exercitam uma peça com suas dependências reais |
| Ponta a ponta | `.e2e-spec.ts` | Em `test/` | A aplicação inteira por HTTP |

**Banco dos testes:** a suíte e2e roda no banco `chat_test`, criado pelo script de inicialização do Postgres e, num volume que já existe, pelo `globalSetup`, que também roda as migrações. Detalhes no `docs/lld.md`, "Ambiente de desenvolvimento".

**Onde cada regra é provada:** as regras de negócio são provadas pelos testes de ponta a ponta, pelas rotas, com banco real. O teste de unidade de um service é opcional, e vale quando a regra tem muitos casos que seriam lentos ou repetitivos pelas rotas. Funções puras têm teste de unidade. A spec da funcionalidade pode restringir isso, e ela prevalece.

## Aplicação HTTP

- **Filtro de erros e validação:** O filtro de erros e a validação de entrada são registrados no `AppModule` (`APP_FILTER` e `APP_PIPE`), e não no `main.ts`, para valerem também nos testes.

## A camada de serviços

Um service recebe e devolve dados simples e tipos do domínio. Ele tem de poder ser chamado de um controller, de um gateway de WebSocket ou de um teste unitário sem nenhuma adaptação.

Antes de adicionar um import num arquivo de service, confira em qual dos dois grupos ele cai:

**Pode importar** e usar no service:

- `Injectable`, `Inject` e `Logger` do `@nestjs/common`
- Entidades, tipos e erros de domínio do próprio módulo
- O repository e os outros services do próprio módulo
- Utilitários puros, sem entrada e saída

**Não pode importar** e usar no service:

- `HttpException` e as filhas (`NotFoundException`, `BadRequestException` etc.) e `HttpStatus`
- `Request` e `Response` do Express, e os decorators de rota (`@Req`, `@Body`, `@Headers`)
- Repository, tabelas ou tipos internos de outro módulo
- `process.env`, direto. A configuração chega pelo módulo de config, por injeção.

A mesma regra vale para o repository: ele não importa nada de HTTP.

### Transações

A transação passa de um service a outro pelo contexto do CLS (`@nestjs-cls/transactional`, registrado no `DatabaseModule`):

- **Quem orquestra** (o método de service que grava por mais de um service) leva `@Transactional()`.
- **Quem participa** acessa o banco pelo `TransactionHost<TransactionalAdapterTypeOrm>` (`txHost.tx.getRepository(Entidade)`), e não pelo repositório injetado, para entrar na transação em curso. Fora de uma transação, o `tx` usa a conexão comum.
- **Fora do HTTP** não há o middleware que abre o contexto: o código que chama os services o envolve com `ClsService.run`, como o `cli.ts` do comando de contas e os testes de integração que usam `@Transactional()`.
- A entidade continua registrada pelo `TypeOrmModule.forFeature` do módulo dela, por causa do `autoLoadEntities`.

### Erros

O service lança erro de domínio, e só o exception filter global conhece o HTTP.

## Configuração

Toda configuração entra no projeto por um módulo de config próprio, em `src/config/`, feito com `@nestjs/config`.

