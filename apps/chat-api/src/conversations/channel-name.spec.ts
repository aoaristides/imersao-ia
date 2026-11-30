import { parseChannelName, parseTopic } from './channel-name.js';

describe('parseChannelName', () => {
  it('aceita minúsculas, dígitos, hífen e sublinhado', () => {
    expect(parseChannelName('time-vendas_2026')).toEqual({
      valid: true,
      value: 'time-vendas_2026',
    });
  });

  it('aceita letras acentuadas', () => {
    expect(parseChannelName('anúncios')).toEqual({
      valid: true,
      value: 'anúncios',
    });
  });

  it('normaliza para NFC antes de validar', () => {
    const decomposed = 'anúncios';

    expect(parseChannelName(decomposed)).toEqual({
      valid: true,
      value: 'anúncios',
    });
  });

  it('aceita 80 caracteres e recusa 81', () => {
    expect(parseChannelName('a'.repeat(80)).valid).toBe(true);
    expect(parseChannelName('a'.repeat(81)).valid).toBe(false);
  });

  it('conta pontos de código, e não unidades UTF-16', () => {
    expect(parseChannelName('𝒶'.repeat(80)).valid).toBe(true);
    expect(parseChannelName('𝒶'.repeat(81)).valid).toBe(false);
  });

  it('recusa o nome vazio', () => {
    expect(parseChannelName('').valid).toBe(false);
  });

  it('recusa maiúsculas', () => {
    expect(parseChannelName('Geral')).toMatchObject({ valid: false });
  });

  it('recusa espaços', () => {
    expect(parseChannelName('time vendas')).toMatchObject({ valid: false });
    expect(parseChannelName(' geral')).toMatchObject({ valid: false });
  });

  it('recusa # e outros símbolos', () => {
    expect(parseChannelName('#geral')).toMatchObject({ valid: false });
    expect(parseChannelName('geral!')).toMatchObject({ valid: false });
    expect(parseChannelName('a.b')).toMatchObject({ valid: false });
  });
});

describe('parseTopic', () => {
  it('aceita um Tópico de uma linha e tira as pontas', () => {
    expect(parseTopic('  Avisos do time  ')).toEqual({
      valid: true,
      value: 'Avisos do time',
    });
  });

  it('trata o Tópico vazio como ausente', () => {
    expect(parseTopic('   ')).toEqual({ valid: true, value: null });
  });

  it('recusa quebra de linha', () => {
    expect(parseTopic('linha 1\nlinha 2')).toMatchObject({ valid: false });
  });

  it('aceita 250 caracteres e recusa 251', () => {
    expect(parseTopic('a'.repeat(250)).valid).toBe(true);
    expect(parseTopic('a'.repeat(251)).valid).toBe(false);
  });
});
