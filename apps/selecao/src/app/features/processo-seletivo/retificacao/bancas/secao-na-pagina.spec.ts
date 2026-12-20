import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { SituacaoDoProcessoSeletivoCodigo } from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';
import {
  comEtag,
  documentoDaVersao,
  iniciarPagina,
  montarPagina,
  processoNaSituacao,
  PROCESSO_ID,
  responderAndamento,
  rotaDaConfiguracao,
  rotaDoProcesso,
  tick,
} from '../retificacao.testing';

describe('Bancas e recurso na página de retificação', () => {
  it('mostra a seção depois das datas dentro dos dados da retificação', async () => {
    montarPagina();
    const controller = TestBed.inject(HttpTestingController);
    const tela = iniciarPagina();
    controller
      .expectOne(rotaDoProcesso(PROCESSO_ID))
      .flush(
        processoNaSituacao(PROCESSO_ID, SituacaoDoProcessoSeletivoCodigo.PUBLICADO, 'Processo'),
      );
    responderAndamento(controller, PROCESSO_ID, 1);
    controller
      .expectOne(rotaDaConfiguracao(PROCESSO_ID))
      .flush(documentoDaVersao('Processo', 1), comEtag('"v1"'));
    await tick();
    tela.detectChanges();
    const campo = (tela.nativeElement as HTMLElement).querySelector('fieldset');
    expect(
      campo?.querySelector(
        'sel-datas-da-retificacao + sel-preenchimento-das-vagas-da-retificacao + sel-bancas-da-retificacao h2',
      )?.textContent,
    ).toContain('Bancas e recurso');
    expect(
      campo
        ?.querySelector('sel-bancas-da-retificacao button')
        ?.classList.contains('btn--quebrar-linha'),
    ).toBe(true);
    controller.verify();
  });
});
