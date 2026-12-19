import { describe, expect, it } from 'vitest';
import type { ItemDaApuracaoDto } from '@uniplus/shared-data/selecao';
import { linhaDaDecisao } from './linha-da-decisao';
import {
  blocosDoPedido,
  idsParaDeferirNaPagina,
  textoDaConfirmacao,
  textoDoProgresso,
} from './pedido-de-deferimento';

describe('pedido de deferimento', () => {
  it.each([0, 1, 1000, 1001, 2400])(
    'divide %i identificadores preservando a ordem',
    (quantidade) => {
      const ids = Array.from({ length: quantidade }, (_, i) => `id-${i}`);
      const blocos = blocosDoPedido(ids);
      expect(blocos.flat()).toEqual(ids);
      expect(blocos.every((bloco) => bloco.length <= 1000)).toBe(true);
      expect(blocos.length).toBe(Math.ceil(quantidade / 1000));
    },
  );
  it('respeita limite personalizado e rejeita limite inválido', () => {
    expect(blocosDoPedido(['a', 'b', 'c'], 2)).toEqual([['a', 'b'], ['c']]);
    expect(() => blocosDoPedido(['a'], 0)).toThrow(RangeError);
  });
  it('limita pedidos ao máximo permitido mesmo com limite maior', () => {
    const ids = Array.from({ length: 1001 }, (_, i) => `id-${i}`);
    const blocos = blocosDoPedido(ids, 1001);
    expect(blocos.map((bloco) => bloco.length)).toEqual([1000, 1]);
    expect(blocos.flat()).toEqual(ids);
  });
  it('seleciona somente elegíveis sem parecer', () => {
    const base: ItemDaApuracaoDto = {
      inscricaoId: 'a',
      sugestao: {
        codigo: 'DEFERIR' as NonNullable<ItemDaApuracaoDto['sugestao']>['codigo'],
        rotulo: 'Sugere deferir',
      },
    };
    expect(
      idsParaDeferirNaPagina([
        linhaDaDecisao(base),
        linhaDaDecisao({
          ...base,
          inscricaoId: 'b',
          parecerVigente: {
            resultado: {
              codigo: 'DEFERIDA' as NonNullable<
                NonNullable<ItemDaApuracaoDto['parecerVigente']>['resultado']
              >['codigo'],
              rotulo: 'Deferida',
            },
            motivoId: 'm',
            decididoEm: 'data',
          },
        }),
        linhaDaDecisao({
          inscricaoId: 'c',
          sugestao: {
            codigo: 'NAO_DEFERIR' as NonNullable<ItemDaApuracaoDto['sugestao']>['codigo'],
            rotulo: 'Não',
          },
        }),
      ]),
    ).toEqual(['a']);
  });
  it('formata confirmação e progresso', () => {
    expect(textoDaConfirmacao(1)).toBe('Confirmar deferimento de 1 inscrição');
    expect(textoDaConfirmacao(2)).toBe('Confirmar deferimento de 2 inscrições');
    expect(textoDoProgresso(1000, 2400)).toBe('Deferidas 1.000 de 2.400');
  });
});
