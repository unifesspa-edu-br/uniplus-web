import { HttpParams, HttpRequest } from '@angular/common/http';
import { TipoRegraCodigo } from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';

import { respostaDo } from './passo-de-vagas.testing';
import { CODIGO_MODALIDADE_PADRAO } from './regras-do-preenchimento.testing';

describe('resposta do catálogo do passo', () => {
  const dados = { ofertas: [], modalidades: [], regras: () => [] };

  it.each([TipoRegraCodigo.REGRA_OCUPACAO_VAGAS, TipoRegraCodigo.REGRA_QUADRO_REMANEJAMENTO])(
    'gera a regra solicitada quando não há regra fornecida: %s',
    (tipo) => {
      const pedido = new HttpRequest('GET', '/regras-catalogo', {
        params: new HttpParams().set('tipo', tipo),
      });
      expect(respostaDo(pedido, dados)).toEqual([
        expect.objectContaining({
          tipo: expect.objectContaining({ codigo: tipo }),
          modalidadesAdmitidas: [CODIGO_MODALIDADE_PADRAO],
        }),
      ]);
    },
  );

  it('preserva as regras fornecidas para o tipo solicitado', () => {
    const pedido = new HttpRequest('GET', '/regras-catalogo', {
      params: new HttpParams().set('tipo', 'outro'),
    });
    expect(respostaDo(pedido, { ...dados, regras: () => ['informada'] })).toEqual(['informada']);
  });

  it('não gera regra para tipo sem preenchimento', () => {
    const pedido = new HttpRequest('GET', '/regras-catalogo', {
      params: new HttpParams().set('tipo', 'outro'),
    });
    expect(respostaDo(pedido, dados)).toEqual([]);
  });
});
