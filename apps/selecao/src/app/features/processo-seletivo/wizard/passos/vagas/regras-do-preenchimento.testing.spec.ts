import { describe, expect, it } from 'vitest';
import { TipoRegraCodigo } from '@uniplus/shared-data/selecao';

import { distribuicao } from './distribuicao-de-vagas.testing';
import { CODIGO_MODALIDADE_PADRAO, regrasDoPreenchimento } from './regras-do-preenchimento.testing';

describe('regras de preenchimento para testes', () => {
  it('usa a união das modalidades das ofertas sem repetir códigos', () => {
    const primeira = distribuicao({ modalidades: [{ id: '1', codigo: 'A', nome: '' }] });
    const segunda = distribuicao({
      modalidades: [
        { id: '1', codigo: 'A', nome: '' },
        { id: '2', codigo: 'B', nome: '' },
      ],
    });
    const regras = regrasDoPreenchimento([primeira, segunda]);
    expect(regras.map((r) => r.tipo.codigo)).toEqual([
      TipoRegraCodigo.REGRA_OCUPACAO_VAGAS,
      TipoRegraCodigo.REGRA_QUADRO_REMANEJAMENTO,
    ]);
    expect(regras[0].ordemDeOcupacao).toEqual(['A', 'B']);
    expect(regras[1].quadroDeRemanejamento).toEqual([
      { modalidadeCodigo: 'A', destinos: [] },
      { modalidadeCodigo: 'B', destinos: [] },
    ]);
  });

  it('usa a modalidade padrão quando não há ofertas', () => {
    const regras = regrasDoPreenchimento([]);
    expect(regras[0].ordemDeOcupacao).toEqual([CODIGO_MODALIDADE_PADRAO]);
    expect(regras[1].quadroDeRemanejamento).toEqual([
      { modalidadeCodigo: CODIGO_MODALIDADE_PADRAO, destinos: [] },
    ]);
  });
});
