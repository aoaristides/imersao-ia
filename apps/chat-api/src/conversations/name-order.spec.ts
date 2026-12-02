import { compareConversationNames } from './name-order.js';

function sorted(names: string[]): string[] {
  return [...names].sort(compareConversationNames);
}

describe('compareConversationNames', () => {
  it('põe acentos e maiúsculas junto da letra base', () => {
    const names = ['zebra', 'árvore', 'Ábaco', 'abelha', 'b'];

    expect(sorted(names)).toEqual(['Ábaco', 'abelha', 'árvore', 'b', 'zebra']);
  });

  it('desempata de forma estável quando só a caixa ou o acento diferem', () => {
    expect(sorted(['Abelha', 'abelha'])).toEqual(sorted(['abelha', 'Abelha']));
    expect(compareConversationNames('abelha', 'abelha')).toBe(0);
  });

  it('trata o nome nulo como vazio', () => {
    expect(compareConversationNames(null, 'a')).toBeLessThan(0);
  });
});
