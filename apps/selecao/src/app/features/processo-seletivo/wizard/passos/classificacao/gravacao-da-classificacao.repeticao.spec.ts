import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ConducaoDoWizard } from '../../../editor/conducao-do-wizard.service';
import { FocoDoEditor } from '../../../editor/foco-do-editor.service';
import { RepeticaoDaGravacao } from '../../../editor/repeticao-da-gravacao.service';
import { ReleituraDosIdentificadores } from '../cronograma/servicos/releitura-dos-identificadores.service';
import {
  RESOLUCAO,
  ROTA_CLASSIFICACAO,
  ROTA_DETALHE,
  aguardarReleitura,
  componente,
  controller,
  detalheCom,
  fixture,
  lerCadastroComPeso,
  montarEliminacao,
  prepararClassificacaoLocal,
  store,
} from '../eliminacao/eliminacao.testing';

describe('repetição da gravação da classificação', () => {
  beforeEach(() =>
    TestBed.configureTestingModule({
      providers: [
        RepeticaoDaGravacao,
        { provide: FocoDoEditor, useValue: { focarResultadoDaGravacao: vi.fn() } },
        { provide: ReleituraDosIdentificadores, useValue: {} },
        { provide: ConducaoDoWizard, useValue: {} },
      ],
    }),
  );
  montarEliminacao();

  async function gravarSemResposta(): Promise<void> {
    const envio = componente.persistir();
    controller.expectOne(ROTA_CLASSIFICACAO).error(new ProgressEvent('error'));
    await aguardarReleitura();
    controller.expectOne(ROTA_DETALHE).error(new ProgressEvent('error'));
    await envio;
  }

  async function repetir(): Promise<void> {
    const repeticao = TestBed.inject(RepeticaoDaGravacao);
    fixture.detectChanges();
    const envio = repeticao.repetirGravacao();
    controller.expectOne(ROTA_CLASSIFICACAO).flush(null, { status: 204, statusText: 'No Content' });
    await aguardarReleitura();
    controller.expectOne(ROTA_DETALHE).flush(detalheCom(RESOLUCAO, 3));
    await envio;
  }

  function prepararPesoPorArea(): void {
    lerCadastroComPeso(2);
    prepararClassificacaoLocal();
    store.patchObjectSection('classificacao', {
      baseadoEmEnem: true,
      resolucaoPesoAreaEnem: RESOLUCAO,
    });
  }

  it('confirma a gravação normal e registra os pesos relidos', async () => {
    prepararPesoPorArea();
    const envio = componente.persistir();
    controller.expectOne(ROTA_CLASSIFICACAO).flush(null, { status: 204, statusText: 'No Content' });
    await aguardarReleitura();
    controller.expectOne(ROTA_DETALHE).flush(detalheCom(RESOLUCAO, 3));
    await expect(envio).resolves.toEqual({ valid: true });
    expect(store.classificacao.gravada()).toMatchObject({ estado: 'com-quadro', confirmada: true });
    expect(store.classificacao.copiaCongeladaEmVigor()).toMatchObject({
      resolucao: RESOLUCAO,
      grupos: [{ areas: [{ peso: 3 }] }],
    });
  });

  it('mantém o quadro confirmado pela releitura e limpa os erros de gravação', async () => {
    prepararPesoPorArea();
    await gravarSemResposta();
    store.classificacao.recusaDaEscalaDaNotaFinal.set('Falha anterior.');
    store.classificacao.recusaDasEdicoesDoEnem.set('Falha anterior.');
    await repetir();
    expect(store.classificacao.gravada()).toMatchObject({ estado: 'com-quadro', confirmada: true });
    expect(store.classificacao.copiaCongeladaEmVigor()).toMatchObject({
      resolucao: RESOLUCAO,
      grupos: [{ areas: [{ peso: 3 }] }],
    });
    expect(store.classificacao.recusaDaEscalaDaNotaFinal()).toBeNull();
    expect(store.classificacao.recusaDasEdicoesDoEnem()).toBeNull();
  });
});
