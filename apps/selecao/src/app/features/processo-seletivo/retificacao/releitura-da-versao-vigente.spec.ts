import { HttpTestingController } from '@angular/common/http/testing';
import { MENSAGEM_SEM_RESPOSTA } from '@uniplus/shared-core/http';
import { TestBed } from '@angular/core/testing';
import { SituacaoDoProcessoSeletivoCodigo } from '@uniplus/shared-data/selecao';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { LeituraDaVersaoVigente } from './leitura-da-versao-vigente.service';
import { RetificacaoEmEdicao } from './retificacao-em-edicao';
import {
  OUTRO_PROCESSO_ID,
  PROCESSO_ID,
  comEtag,
  documentoDaVersao,
  processoNaSituacao,
  provedoresDeLeitura,
  responderAndamento,
  rotaDaConfiguracao,
  rotaDoProcesso,
} from './retificacao.testing';

const { PUBLICADO, ENCERRADO } = SituacaoDoProcessoSeletivoCodigo;
describe('Releitura da versão vigente', () => {
  let leitura: LeituraDaVersaoVigente;
  let edicao: RetificacaoEmEdicao;
  let controller: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [...provedoresDeLeitura, RetificacaoEmEdicao, LeituraDaVersaoVigente],
    });
    leitura = TestBed.inject(LeituraDaVersaoVigente);
    edicao = TestBed.inject(RetificacaoEmEdicao);
    controller = TestBed.inject(HttpTestingController);
  });
  afterEach(() => controller.verify());
  function responder(id: string, situacao = PUBLICADO, etag = '"v3"'): void {
    controller.expectOne(rotaDoProcesso(id)).flush(processoNaSituacao(id, situacao));
    responderAndamento(controller, id, 3);
    controller
      .expectOne(rotaDaConfiguracao(id))
      .flush(documentoDaVersao('Processo', 3), comEtag(etag));
  }
  async function abrir(): Promise<void> {
    const lendo = leitura.ler(PROCESSO_ID);
    responder(PROCESSO_ID);
    await lendo;
  }
  it('conserva a edição e o estado em falha e devolve o problema inteiro', async () => {
    await abrir();
    edicao.aplicar((documento) => ({ ...documento, identificacao: { nome: 'Editado' } }));
    const base = edicao.base();
    const documento = edicao.documento();
    const estado = leitura.estado();
    const problema = {
      type: 'about:blank',
      title: 'Falha',
      status: 503,
      detail: 'Detalhe',
      instance: '/pagina',
      code: 'uniplus.erro',
      traceId: '123',
    };
    const relendo = leitura.relerVersaoAtual();
    expect(leitura.estado()).toBe(estado);
    controller
      .expectOne(rotaDoProcesso(PROCESSO_ID))
      .flush(processoNaSituacao(PROCESSO_ID, PUBLICADO));
    responderAndamento(controller, PROCESSO_ID, 3);
    controller.expectOne(rotaDaConfiguracao(PROCESSO_ID)).flush(problema, {
      status: 503,
      statusText: 'Erro',
      headers: { 'Content-Type': 'application/problem+json' },
    });
    expect(await relendo).toEqual({ resultado: 'falha', problema });
    expect(edicao.base()).toBe(base);
    expect(edicao.documento()).toBe(documento);
    expect(leitura.estado()).toBe(estado);
  });
  it('descarta releitura superada por troca de processo', async () => {
    await abrir();
    const relendo = leitura.relerVersaoAtual();
    const proximo = leitura.ler(OUTRO_PROCESSO_ID);
    responder(OUTRO_PROCESSO_ID, PUBLICADO, '"outro"');
    await proximo;
    responder(PROCESSO_ID);
    expect(await relendo).toEqual({ resultado: 'descartada' });
    expect(edicao.base()?.etag).toBe('"outro"');
    expect(leitura.estado()).toMatchObject({
      estado: 'aberta',
      processo: { id: OUTRO_PROCESSO_ID },
    });
  });
  it('atualiza o processo e a base ao reler com sucesso', async () => {
    await abrir();
    const relendo = leitura.relerVersaoAtual();
    responder(PROCESSO_ID, PUBLICADO, '"nova"');
    expect(await relendo).toEqual({
      resultado: 'versaoTrocada',
      datas: [],
      inclusoesEmConflito: [],
      preenchimentoDescartado: false,
    });
    expect(edicao.base()?.etag).toBe('"nova"');
    expect(leitura.estado()).toMatchObject({ estado: 'aberta', processo: { id: PROCESSO_ID } });
  });
  it('avisa quando o processo não admite mais retificação', async () => {
    await abrir();
    const base = edicao.base();
    const relendo = leitura.relerVersaoAtual();
    responder(PROCESSO_ID, ENCERRADO);
    expect(await relendo).toEqual({ resultado: 'naoSeRetificaMais' });
    expect(edicao.base()).toBe(base);
  });
  it('informa falha quando não há identificação de versão', async () => {
    await abrir();
    const base = edicao.base();
    const relendo = leitura.relerVersaoAtual();
    controller
      .expectOne(rotaDoProcesso(PROCESSO_ID))
      .flush(processoNaSituacao(PROCESSO_ID, PUBLICADO));
    responderAndamento(controller, PROCESSO_ID, 3);
    controller.expectOne(rotaDaConfiguracao(PROCESSO_ID)).flush(documentoDaVersao('Processo'));
    expect(await relendo).toMatchObject({
      resultado: 'falha',
      problema: {
        title: MENSAGEM_SEM_RESPOSTA,
      },
    });
    expect(edicao.base()).toBe(base);
  });
});
