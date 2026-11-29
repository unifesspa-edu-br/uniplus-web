import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import { CatalogosDeClassificacao } from '../classificacao/catalogos-de-classificacao.service';
import {
  RESOLUCAO,
  ROTA_CLASSIFICACAO,
  componente,
  controller,
  digitar,
  fixture,
  linhaDoCadastro,
  montarEliminacao,
  prepararClassificacaoLocal,
  store,
} from './eliminacao.testing';
import {
  recusarGravacao,
  type ErroDeCampoDaRecusa,
} from '../classificacao/recusa-da-gravacao.testing';

describe('recusas da API para cortes por área', () => {
  montarEliminacao();
  const CORTE = {
    regraCodigo: 'ELIMINACAO_CORTE_EM_AREA',
    regraVersao: 'v1',
    etapaRef: '',
    notaMinima: '',
    minimo: '',
    areaCodigo: '',
  };

  /** Classificação ENEM pela média ponderada, com o cadastro da resolução lido. */
  function comCadastroLido(corte: number | null = null): void {
    prepararClassificacaoLocal();
    store.patchObjectSection('classificacao', {
      baseadoEmEnem: true,
      resolucaoPesoAreaEnem: RESOLUCAO,
    });
    TestBed.inject(CatalogosDeClassificacao).garantirPesosAreaEnem(0);
    controller
      .expectOne((requisicao) => requisicao.url.endsWith('/api/configuracao/pesos-area-enem'))
      .flush([
        {
          ...linhaDoCadastro(1),
          areas: [{ codigo: 'REDACAO', rotulo: 'Redação', peso: 1, corte }],
        },
      ]);
    controller
      .expectOne((requisicao) => requisicao.url.endsWith('/api/configuracao/pesos-area-enem/areas'))
      .flush([
        { codigo: 'MATEMATICA', rotulo: 'Matemática e suas Tecnologias' },
        { codigo: 'REDACAO', rotulo: 'Redação' },
      ]);
  }

  it('põe a recusa do servidor junto do campo, com aria-invalid, e a tira quando a regra muda', async () => {
    comCadastroLido();
    store.patchObjectSection('classificacao', {
      regrasEliminacao: [{ ...CORTE, areaCodigo: 'REDACAO', minimo: '400' }],
    });

    const gravacao = componente.persistir();
    controller.expectOne(ROTA_CLASSIFICACAO).flush(
      {
        type: 'about:blank',
        title: 'Recusada.',
        status: 422,
        code: 'uniplus.validacao',
        traceId: 't',
        errors: [
          {
            field: 'regrasEliminacao[0]',
            code: 'uniplus.selecao.configuracao_classificacao.corte_em_area_repetido',
            message: 'Há dois cortes para a mesma área',
          },
        ],
      },
      {
        status: 422,
        statusText: 'Unprocessable Entity',
        headers: { 'content-type': 'application/problem+json' },
      },
    );
    await gravacao;
    fixture.detectChanges();

    const raiz = fixture.nativeElement as HTMLElement;
    const area = raiz.querySelector('#elim-area-0');
    expect(area?.getAttribute('aria-invalid')).toBe('true');
    expect(area?.getAttribute('aria-describedby')).toContain('elim-area-erro-0');
    expect(raiz.querySelector('#elim-area-erro-0')?.textContent).toBe(
      'Há dois cortes para a mesma área',
    );
    expect(raiz.querySelector('#elim-minimo-0')?.getAttribute('aria-invalid')).toBeNull();

    digitar('elim-minimo-0', '410');
    fixture.detectChanges();
    expect(raiz.querySelector('#elim-area-erro-0')?.textContent?.trim()).toBe('');
  });

  /** Grava pela Eliminação e recebe do servidor a recusa com as causas dadas. */
  async function gravarComRecusa(errors: readonly ErroDeCampoDaRecusa[]) {
    const gravacao = componente.persistir();
    recusarGravacao({ title: 'Recusada.', code: 'uniplus.validacao', errors });
    return gravacao;
  }

  const FORA_DO_QUADRO = {
    field: 'regrasEliminacao[0].areaCodigo',
    code: 'uniplus.selecao.configuracao_classificacao.corte_em_area_fora_do_quadro',
    message: 'esta área não consta no quadro dos pesos',
  };

  const CORRIJA_OS_CAMPOS =
    'O servidor recusou as regras de eliminação. Corrija os campos marcados.';

  it('anuncia a recusa da área pela região viva montada desde antes da gravação', async () => {
    comCadastroLido();
    const corte = { ...CORTE, areaCodigo: 'REDACAO', minimo: '400' };
    store.patchObjectSection('classificacao', { regrasEliminacao: [corte] });
    fixture.detectChanges();
    const regiao = (fixture.nativeElement as HTMLElement).querySelector('#elim-area-erro-0');
    expect(regiao?.getAttribute('aria-live')).toBe('polite');
    expect(regiao?.textContent?.trim()).toBe('');

    await gravarComRecusa([FORA_DO_QUADRO]);
    fixture.detectChanges();

    expect(regiao?.textContent?.trim()).toBe(FORA_DO_QUADRO.message);
  });

  it('leva a recusa do servidor ao corte fora do quadro ao campo da área, fora do resumo', async () => {
    comCadastroLido();
    const corte = { ...CORTE, areaCodigo: 'REDACAO', minimo: '400' };
    store.patchObjectSection('classificacao', { regrasEliminacao: [corte] });

    const resultado = await gravarComRecusa([FORA_DO_QUADRO]);

    expect(resultado).toMatchObject({ valid: false, messages: [CORRIJA_OS_CAMPOS] });
    const naArea = store.classificacao.recusasPorCampoDaEliminacao().get('0.area');
    expect(naArea).toBe(FORA_DO_QUADRO.message);
  });

  it('leva ao resumo, com a posição da regra, a causa de um campo que a regra não mostra', async () => {
    comCadastroLido();
    const corte = { ...CORTE, areaCodigo: 'REDACAO', minimo: '400' };
    store.patchObjectSection('classificacao', { regrasEliminacao: [corte] });

    const resultado = await gravarComRecusa([
      { field: 'regrasEliminacao[0].etapaRef', code: 'outro', message: 'Etapa recusada.' },
    ]);

    expect(resultado.messages).toEqual(['Regra de eliminação 1: Etapa recusada.']);
    expect(store.classificacao.recusasPorCampoDaEliminacao().size).toBe(0);
  });
});
