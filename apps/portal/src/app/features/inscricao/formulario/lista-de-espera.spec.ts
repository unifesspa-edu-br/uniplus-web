import { alternativasDaListaDeEspera } from './lista-de-espera';
import type { OfertaDaInscricao } from '../oferta-da-inscricao';

describe('lista de espera', () => {
  const primeira = { id: '1', nome: 'Física — Matutino' } as OfertaDaInscricao;
  const segunda = { id: '2', nome: 'Direito — Integral' } as OfertaDaInscricao;

  it('preserva os nomes das ofertas escolhidas', () => {
    expect(alternativasDaListaDeEspera(primeira, segunda)).toEqual([primeira, segunda]);
    expect(alternativasDaListaDeEspera(primeira, null)).toEqual([primeira]);
  });
});
