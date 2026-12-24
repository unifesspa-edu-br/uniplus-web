import { HttpContext } from '@angular/common/http';
import { VENDOR_MIME_TOKEN } from '@uniplus/shared-core/http';
import {
  calculosDaClassificacaoRequest,
  detalheDoCalculoRequest,
  situacaoDaClassificacaoRequest,
} from './calculos-da-classificacao.request';

const ITEM = { processoId: 'p/1', produtoId: 'r 2' };
const CALCULOS =
  'http://api/api/selecao/processos-seletivos/p%2F1/produtos-previstos/r%202/calculos-da-classificacao';

const tipo = (context: unknown) => (context as HttpContext).get(VENDOR_MIME_TOKEN)?.resource;

describe('pedidos de leitura do cálculo da classificação', () => {
  it('lê a lista por cursor, o detalhe e a situação, cada um com o seu tipo de conteúdo', () => {
    const lista = calculosDaClassificacaoRequest(ITEM, 'http://api', { cursor: 'abc' });
    const detalhe = detalheDoCalculoRequest(ITEM, 'http://api', 'c/3');
    const situacao = situacaoDaClassificacaoRequest(ITEM, 'http://api');

    expect([lista.url, detalhe.url, situacao.url]).toEqual([
      CALCULOS,
      `${CALCULOS}/c%2F3`,
      `${CALCULOS}/situacao`,
    ]);
    expect([tipo(lista.context), tipo(detalhe.context), tipo(situacao.context)]).toEqual([
      'calculo-da-classificacao-do-item',
      'detalhe-do-calculo-da-classificacao',
      'situacao-do-calculo-da-classificacao',
    ]);
    expect(String(lista.params)).toBe('cursor=abc&direction=next');
  });
});
