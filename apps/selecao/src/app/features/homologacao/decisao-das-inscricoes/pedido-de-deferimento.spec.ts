import { describe, expect, it } from 'vitest';
import type { ItemDaApuracaoDto } from '@uniplus/shared-data/selecao';
import { linhaDaDecisao } from './linha-da-decisao';
import {
  idsParaDeferirNaPagina,
  textoDaConfirmacao,
  textoDoProgresso,
} from './pedido-de-deferimento';

describe('pedido de deferimento', () => {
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
