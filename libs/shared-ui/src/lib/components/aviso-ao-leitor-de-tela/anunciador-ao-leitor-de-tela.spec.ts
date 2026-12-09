import { describe, expect, it } from 'vitest';
import { AnunciadorAoLeitorDeTela } from './anunciador-ao-leitor-de-tela';

describe('AnunciadorAoLeitorDeTela', () => {
  it('conta cada aviso e não cria ocorrência ao limpar', () => {
    const anunciador = new AnunciadorAoLeitorDeTela();
    expect(anunciador.aviso()).toEqual({ texto: '', ocorrencia: 0 });
    anunciador.dizer('Aviso');
    anunciador.dizer('Aviso');
    expect(anunciador.aviso()).toEqual({ texto: 'Aviso', ocorrencia: 2 });
    anunciador.dizer('');
    expect(anunciador.aviso()).toEqual({ texto: '', ocorrencia: 2 });
  });
});
