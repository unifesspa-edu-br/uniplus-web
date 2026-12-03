import { describe, expect, it } from 'vitest';
import { listaDeEsperaDoComprovante } from './opcoes-de-curso-do-comprovante';

const escolhas = {
  numeroDeOpcoesDeCurso: 2,
  indicaCursoDaListaDeEspera: false,
  opcoesDeCurso: [
    { ordem: 1, nome: 'Física', modalidades: null },
    { ordem: 2, nome: 'Direito', modalidades: null },
  ],
};

describe('lista de espera no comprovante', () => {
  it('mostra a opção indicada pelo edital', () => {
    expect(
      listaDeEsperaDoComprovante({
        ...escolhas,
        indicaCursoDaListaDeEspera: true,
        ordemDaOpcaoNaListaDeEspera: 2,
      }),
    ).toBe('Direito');
  });
  it('mostra que não participa quando não há indicação', () => {
    expect(listaDeEsperaDoComprovante({ ...escolhas, indicaCursoDaListaDeEspera: true })).toBe(
      'Não participa',
    );
  });
  it('omite a linha quando o edital não pede', () => {
    expect(listaDeEsperaDoComprovante(escolhas)).toBeNull();
  });
});
