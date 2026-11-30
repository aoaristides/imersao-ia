# Lighthouse da Conversa (F02-T04)

**Critério:** nota 100 de Acessibilidade do Lighthouse na Conversa (PRD da F02, "Todas as
histórias"). **Situação: pendente.**

O Lighthouse não está instalado nos contêineres do projeto, e instalá-lo é baixar um pacote, o
que não foi autorizado. Por isso a nota não foi medida nesta execução.

## O que já está provado

`e2e/acessibilidade/conversa-sem-violacoes.spec.ts` roda o axe na Conversa, com divisor de dia, e
passa sem violações. O axe é o motor das auditorias de acessibilidade do Lighthouse, mas isso não
substitui a nota.

## Roteiro manual, para quem fecha o CA7

1. Subir o ambiente, entrar e abrir um Canal com Mensagens de "Ontem" e "Hoje", duas seguidas do
   mesmo autor e uma com link.
2. No Chrome DevTools, aba Lighthouse, categoria Acessibilidade, modo desktop.
3. Registrar aqui a nota e as auditorias reprovadas, se houver.
