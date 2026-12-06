import { resumoDaListaDeEspera } from './lista-de-espera';
import type { OfertaDaInscricao } from '../oferta-da-inscricao';

const ofertas = [{ id: '1', nome: 'Física — Matutino' }] as OfertaDaInscricao[];

describe('resumo da lista de espera', () => {
  it('mostra o nome da oferta indicada', () => {
    expect(resumoDaListaDeEspera(true, '1', ofertas)).toBe('Física — Matutino');
  });
  it('mostra quando ainda não há resposta', () => {
    expect(resumoDaListaDeEspera(true, null, ofertas)).toBe('Ainda não escolhida');
  });
  it('omite a indicação quando o edital não pede', () => {
    expect(resumoDaListaDeEspera(false, '1', ofertas)).toBeNull();
  });
});
