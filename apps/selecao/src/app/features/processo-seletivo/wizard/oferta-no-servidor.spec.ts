import { describe, expect, it } from 'vitest';
import { OfertaNoServidor } from './oferta-no-servidor';
import { dtoCom } from './shared/hidratacao.testing';

const derivacoes = [{ codigoDado: 'MODALIDADE', regras: [] }];
const dto = { ...dtoCom([]), derivacoesDaOferta: derivacoes };

describe('oferta lida do servidor', () => {
  it('registra as regras das modalidades e as derivações da oferta', () => {
    const oferta = new OfertaNoServidor();
    oferta.registrarLida({
      ...dto,
      ...dtoCom([
        {
          modalidades: [
            { codigo: 'AC', descricao: 'Ampla concorrência', regraDeAplicabilidade: [] },
          ],
        },
      ]),
    });
    expect(oferta.regrasDasModalidades().map((item) => item.codigo)).toEqual(['AC']);
    expect(oferta.derivacoesDaOferta()).toEqual(derivacoes);
  });

  it('reinicia as regras das modalidades e as derivações', () => {
    const oferta = new OfertaNoServidor();
    const lida = {
      ...dtoCom([
        {
          modalidades: [
            { codigo: 'AC', descricao: 'Ampla concorrência', regraDeAplicabilidade: [] },
          ],
        },
      ]),
      derivacoesDaOferta: derivacoes,
    };
    oferta.registrarLida(lida);
    oferta.reiniciar();
    expect(oferta.regrasDasModalidades()).toEqual([]);
    expect(oferta.derivacoesDaOferta()).toEqual([]);
  });
});
