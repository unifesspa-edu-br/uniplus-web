import { describe, expect, it } from 'vitest';
import { anuncioDaFase, mostraProgresso, podeBaixar } from './arquivo-em-envio';

describe('Fase do arquivo em envio', () => {
  it('permite baixar e anuncia o aviso sem progresso', () => {
    const arquivo = {
      id: '1',
      nome: 'Arquivo 1',
      fase: 'confirmadoComAviso' as const,
      progresso: 100,
      mensagem: 'Arquivo confirmado com aviso.',
    };
    expect(podeBaixar(arquivo.fase)).toBe(true);
    expect(mostraProgresso(arquivo.fase)).toBe(false);
    expect(anuncioDaFase(arquivo)).toBe('Arquivo 1: Arquivo confirmado com aviso.');
    expect(podeBaixar('confirmado')).toBe(true);
    expect(podeBaixar('encerrado')).toBe(false);
    expect(mostraProgresso('encerrado')).toBe(false);
    expect(mostraProgresso('confirmado')).toBe(true);
  });
});
