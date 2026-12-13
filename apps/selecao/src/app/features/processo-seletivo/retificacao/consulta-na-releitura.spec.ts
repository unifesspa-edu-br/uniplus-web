import { TestBed } from '@angular/core/testing';
import { HttpTestingController } from '@angular/common/http/testing';
import { expect, it, vi } from 'vitest';
import { SituacaoDoProcessoSeletivoCodigo } from '@uniplus/shared-data/selecao';
import * as consulta from './consulta-da-fase';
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

function responder(controller: HttpTestingController): void {
  controller
    .expectOne(rotaDoProcesso(PROCESSO_ID))
    .flush(processoNaSituacao(PROCESSO_ID, SituacaoDoProcessoSeletivoCodigo.PUBLICADO));
  responderAndamento(controller, PROCESSO_ID, 3);
  controller
    .expectOne(rotaDaConfiguracao(PROCESSO_ID))
    .flush(documentoDaVersao('Processo', 3), comEtag('"v3"'));
}

async function abrir() {
  TestBed.configureTestingModule({
    providers: [...provedoresDeLeitura, RetificacaoEmEdicao, LeituraDaVersaoVigente],
  });
  const leitura = TestBed.inject(LeituraDaVersaoVigente);
  const controller = TestBed.inject(HttpTestingController);
  const abrindo = leitura.ler(PROCESSO_ID);
  responder(controller);
  await abrindo;
  return { leitura, controller };
}

it('usa a decisão compartilhada de consulta na releitura', async () => {
  const { leitura, controller } = await abrir();
  const decisao = vi.spyOn(consulta, 'faseEmConsulta');
  vi.spyOn(TestBed.inject(RetificacaoEmEdicao), 'trocarBase').mockImplementation(
    (_base, faseAberta) => {
      faseAberta?.('fase');
      return { datas: [], inclusoesEmConflito: [] };
    },
  );
  const relendo = leitura.relerVersaoAtual();
  responder(controller);
  await relendo;
  expect(decisao).toHaveBeenCalled();
  decisao.mockRestore();
});
