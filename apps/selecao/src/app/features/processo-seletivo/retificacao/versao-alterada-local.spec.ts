import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { LeituraDaVersaoVigente } from './leitura-da-versao-vigente.service';
import { RetificacaoEmEdicao } from './retificacao-em-edicao';
import {
  PROCESSO_ID,
  comEtag,
  documentoDaVersao,
  processoNaSituacao,
  provedoresDeLeitura,
  responderAndamento,
  rotaDaConfiguracao,
  rotaDoProcesso,
} from './retificacao.testing';
import { SituacaoDoProcessoSeletivoCodigo } from '@uniplus/shared-data/selecao';

describe('versão alterada durante a leitura', () => {
  let leitura: LeituraDaVersaoVigente;
  let controller: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [...provedoresDeLeitura, RetificacaoEmEdicao, LeituraDaVersaoVigente],
    });
    leitura = TestBed.inject(LeituraDaVersaoVigente);
    controller = TestBed.inject(HttpTestingController);
  });
  afterEach(() => controller.verify());
  function responder(versao: number): void {
    controller
      .expectOne(rotaDoProcesso(PROCESSO_ID))
      .flush(processoNaSituacao(PROCESSO_ID, SituacaoDoProcessoSeletivoCodigo.PUBLICADO));
    responderAndamento(controller, PROCESSO_ID, 3);
    controller
      .expectOne(rotaDaConfiguracao(PROCESSO_ID))
      .flush(documentoDaVersao('Processo', versao), comEtag('"v3"'));
  }
  it('exibe mensagem clara na abertura quando as versões divergem', async () => {
    const pendente = leitura.ler(PROCESSO_ID);
    responder(2);
    await pendente;
    expect(leitura.estado()).toEqual({
      estado: 'falha',
      motivo: 'falhaTemporaria',
      mensagem: 'A versão mudou durante a leitura. Recarregue a página para tentar novamente.',
    });
  });
  it('devolve falha local sem código na releitura', async () => {
    const abertura = leitura.ler(PROCESSO_ID);
    responder(3);
    await abertura;
    const releitura = leitura.relerVersaoAtual();
    responder(2);
    expect(await releitura).toEqual({
      resultado: 'falha',
      problema: {
        origem: 'web',
        tipo: 'versao_alterada',
        mensagem: 'A versão mudou durante a leitura. Recarregue a página para tentar novamente.',
      },
    });
  });
});
