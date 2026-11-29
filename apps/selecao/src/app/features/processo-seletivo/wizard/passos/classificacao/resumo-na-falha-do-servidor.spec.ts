import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import {
  ROTA_CLASSIFICACAO,
  ROTA_DETALHE,
  aguardarReleitura,
  comRegrasDeEliminacao,
  controller,
  detalheSemClassificacao,
  montarEliminacao,
  prepararClassificacaoLocal,
  store,
} from '../eliminacao/eliminacao.testing';
import { GravacaoDaClassificacao } from './gravacao-da-classificacao.service';
import { recusarGravacao } from './recusa-da-gravacao.testing';
import type { PassoDaClassificacao } from './recusas-por-passo';

const DA_AREA = {
  field: 'regrasEliminacao[0].areaCodigo',
  code: 'uniplus.selecao.configuracao_classificacao.corte_em_area_fora_do_quadro',
  message: 'Esta área não consta no quadro dos pesos.',
};

const DAS_CASAS = {
  field: 'casasArredondamento',
  code: 'uniplus.validacao',
  message: 'As casas precisam ficar entre 0 e 4.',
};

const NA_AREA_SEM_CODIGO_DE_ELIMINACAO = { ...DA_AREA, code: 'outro', message: 'Área recusada.' };

const NA_ESCALA_PELO_DESEMPATE = {
  field: 'escalaNotaFinal',
  code: 'uniplus.selecao.processo_seletivo.desempate_area_enem_sem_quadro',
  message: 'Falta o quadro de Peso por Área.',
};

/** O servidor falha com status 500 trazendo a causa; a gravação incerta relê o processo. */
async function falharComCausa(passo: PassoDaClassificacao, ...causas: (typeof DA_AREA)[]) {
  const gravacao = TestBed.inject(GravacaoDaClassificacao).gravar(passo);
  const corpo = {
    type: 'about:blank',
    title: 'Falha no servidor.',
    status: 500,
    code: 'x',
    traceId: 't',
    errors: causas,
  };
  const cabecalho = { 'content-type': 'application/problem+json' };
  controller
    .expectOne(ROTA_CLASSIFICACAO)
    .flush(corpo, { status: 500, statusText: 'Erro', headers: cabecalho });
  await aguardarReleitura();
  controller.expectOne(ROTA_DETALHE).flush(detalheSemClassificacao());
  return gravacao;
}

describe('resumo da classificação na falha do servidor', () => {
  montarEliminacao();

  it('pela Eliminação, a causa da área entra no resumo com a posição da regra', async () => {
    prepararClassificacaoLocal();
    comRegrasDeEliminacao('ELIMINACAO_CORTE_EM_AREA');

    const resultado = await falharComCausa('eliminacao', DA_AREA);

    expect(resultado).toMatchObject({
      valid: false,
      messages: ['Regra de eliminação 1: Esta área não consta no quadro dos pesos.'],
    });
  });

  it('pela Fórmula, a causa da área entra no resumo do mesmo jeito', async () => {
    prepararClassificacaoLocal();
    comRegrasDeEliminacao('ELIMINACAO_CORTE_EM_AREA');

    const resultado = await falharComCausa('formula', DA_AREA);

    expect(resultado).toMatchObject({
      valid: false,
      messages: ['Regra de eliminação 1: Esta área não consta no quadro dos pesos.'],
    });
  });

  it('pela Fórmula, a causa das casas entra no resumo com o campo e o passo', async () => {
    prepararClassificacaoLocal();

    const resultado = await falharComCausa('formula', DAS_CASAS);

    expect(resultado).toMatchObject({
      valid: false,
      messages: [
        'Casas de arredondamento, no passo Fórmula e precisão: As casas precisam ficar entre 0 e 4.',
      ],
    });
  });

  it('marca a área com a causa de código de eliminação reconhecido', async () => {
    prepararClassificacaoLocal();
    comRegrasDeEliminacao('ELIMINACAO_CORTE_EM_AREA');

    await falharComCausa('eliminacao', DA_AREA);

    const marcadas = [...store.classificacao.recusasPorCampoDaEliminacao()];
    expect(marcadas).toEqual([['0.area', 'Esta área não consta no quadro dos pesos.']]);
  });

  it('não marca a área com causa de código que não é de eliminação', async () => {
    prepararClassificacaoLocal();
    comRegrasDeEliminacao('ELIMINACAO_CORTE_EM_AREA');

    await falharComCausa('eliminacao', NA_AREA_SEM_CODIGO_DE_ELIMINACAO);

    expect([...store.classificacao.recusasPorCampoDaEliminacao()]).toEqual([]);
  });

  it('não marca a escala com a causa pelo desempate apontada nela', async () => {
    prepararClassificacaoLocal();

    await falharComCausa('formula', NA_ESCALA_PELO_DESEMPATE);

    expect(store.classificacao.recusaDaEscalaDaNotaFinal()).toBeNull();
  });

  it('não marca as casas de arredondamento', async () => {
    prepararClassificacaoLocal();

    await falharComCausa('eliminacao', DAS_CASAS);

    expect(store.classificacao.recusaDasCasasArredondamento()).toBeNull();
  });

  it('depois de um 422 na escala, o reenvio com 500 sem causas tira a marca e mostra o título', async () => {
    prepararClassificacaoLocal();
    const gravacao = TestBed.inject(GravacaoDaClassificacao);
    const daEscala = { field: 'escalaNotaFinal', code: 'outro', message: 'Escala recusada.' };
    const recusa = gravacao.gravar('formula');
    recusarGravacao({ title: 'Recusada.', code: 'uniplus.validacao', errors: [daEscala] });
    await recusa;
    expect(store.classificacao.recusaDaEscalaDaNotaFinal()).toBe('Escala recusada.');

    const resultado = await falharComCausa('formula');

    expect(store.classificacao.recusaDaEscalaDaNotaFinal()).toBeNull();
    expect(resultado).toMatchObject({ valid: false, messages: ['Falha no servidor.'] });
  });
});
