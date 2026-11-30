import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { GravacaoDoProcesso } from '../../shared/gravacao/gravacao-do-processo';
import {
  aguardarReleitura,
  controller,
  detalheCom,
  montarEliminacao,
  prepararClassificacaoLocal,
  ROTA_CLASSIFICACAO,
  ROTA_DETALHE,
} from '../eliminacao/eliminacao.testing';
import { GravacaoDaClassificacao } from './gravacao-da-classificacao.service';

describe('Origem da gravação da classificação', () => {
  montarEliminacao();

  it.each([
    ['formula', 'Fórmula e precisão'],
    ['eliminacao', 'Eliminação'],
  ] as const)('guarda o passo %s que iniciou o pedido', async (passo, nome) => {
    prepararClassificacaoLocal();
    const resultado = TestBed.inject(GravacaoDaClassificacao).gravar(passo);
    controller.expectOne(ROTA_CLASSIFICACAO).error(new ProgressEvent('error'));
    await aguardarReleitura();
    controller.expectOne(ROTA_DETALHE).flush(detalheCom('Resolução', 1));
    await resultado;
    expect(TestBed.inject(GravacaoDoProcesso).passoDaGravacaoPendente()).toBe(nome);
  });
});
