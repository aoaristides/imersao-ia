# Validação visual da F02-T07

Capturas da web em 1440 × 900, no Chromium do contêiner `e2e`, tiradas na verificação de
`erros-e-carregamento.md`, ao lado das capturas dos frames do Figma (arquivo `slack`, página
Telas). O tema escuro da web é o `data-theme="dark"` na raiz. As capturas dos frames são as que já
estavam nesta pasta: o MCP do Figma deste ambiente não tem acesso de edição, então não foram
regravadas.

| Estado | Frame | Web, claro | Figma, claro | Web, escuro | Figma, escuro |
| --- | --- | --- | --- | --- | --- |
| Barra lateral carregando | 25:19071 | ![](capturas/barra-lateral-carregando-claro.png) | ![](capturas/figma-barra-lateral-carregando-claro.png) | ![](capturas/barra-lateral-carregando-escuro.png) | ![](capturas/figma-barra-lateral-carregando-escuro.png) |
| Histórico carregando | 21:1869 | ![](capturas/historico-carregando-claro.png) | ![](capturas/figma-historico-carregando-claro.png) | ![](capturas/historico-carregando-escuro.png) | ![](capturas/figma-historico-carregando-escuro.png) |
| Erro ao carregar | 21:4642 | ![](capturas/historico-erro-claro.png) | ![](capturas/figma-historico-erro-claro.png) | ![](capturas/historico-erro-escuro.png) | ![](capturas/figma-historico-erro-escuro.png) |
| Barra lateral com erro | 25:19177 | ![](capturas/barra-lateral-erro-claro.png) | ![](capturas/figma-barra-lateral-erro-claro.png) | ![](capturas/barra-lateral-erro-escuro.png) | ![](capturas/figma-barra-lateral-erro-escuro.png) |
| Seção recolhida | 25:20813 | ![](capturas/secao-recolhida-claro.png) | ![](capturas/figma-secao-recolhida-claro.png) | ![](capturas/secao-recolhida-escuro.png) | ![](capturas/figma-secao-recolhida-escuro.png) |
| Linha ativa | 21:1869 | ![](capturas/linha-ativa-claro.png) | ![](capturas/figma-historico-carregando-claro.png) | ![](capturas/linha-ativa-escuro.png) | ![](capturas/figma-historico-carregando-escuro.png) |

## Diferenças encontradas

- **Barra lateral com erro (25:19177).** No frame, a área da Conversa segue em "Histórico
  carregando". Na web, só a lista foi posta em falha, e a área mostra a Conversa normal.
- **Caixa de mensagem no erro do histórico (21:4642).** No frame ela está habilitada. Na web fica
  desabilitada: sem a primeira página, a lista que recebe a Mensagem enviada não existe.
- **Itens de outras funcionalidades:** o botão de Pessoas no cabeçalho, o botão de menções na caixa
  de mensagem, o botão de nova mensagem e o Atividade no trilho, as seções "Mensagens diretas" e
  "Agentes" e o "Adicionar canal" ainda não existem na web, como na validação da F02-T02.
- **Dados de teste:** o nome do Canal, as Mensagens e a Pessoa (iniciais AS) são os do roteiro.
