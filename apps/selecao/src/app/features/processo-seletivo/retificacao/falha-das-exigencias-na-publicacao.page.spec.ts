import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { SituacaoDoProcessoSeletivoCodigo } from '@uniplus/shared-data/selecao';
import { BehaviorSubject } from 'rxjs';
import { expect, it } from 'vitest';
import {
  exigenciaNova,
  regraDeDocumento,
} from '../wizard/shared/exigencias/exigencias-documentais';
import { PublicacaoDaRetificacao } from './publicacao-da-retificacao';
import {
  PROCESSO_ID,
  comEtag,
  documentoDaVersao,
  processoNaSituacao,
  montarPagina,
  iniciarPagina,
  responderAndamento,
  rotaDaConfiguracao,
  rotaDoProcesso,
  tick,
} from './retificacao.testing';

it('impede o envio e apresenta a falta com a seção fechada', async () => {
  montarPagina([
    {
      provide: ActivatedRoute,
      useValue: { paramMap: new BehaviorSubject(convertToParamMap({ id: PROCESSO_ID })) },
    },
  ]);
  const http = TestBed.inject(HttpTestingController);
  const tela = iniciarPagina();
  http
    .expectOne(rotaDoProcesso(PROCESSO_ID))
    .flush(processoNaSituacao(PROCESSO_ID, SituacaoDoProcessoSeletivoCodigo.PUBLICADO));
  responderAndamento(http, PROCESSO_ID, 3);
  http
    .expectOne(rotaDaConfiguracao(PROCESSO_ID))
    .flush(documentoDaVersao('Processo', 3), comEtag('"v3"'));
  await tick();
  tela.detectChanges();
  const publicacao = tela.debugElement.injector.get(PublicacaoDaRetificacao);
  publicacao.edicao.alterarExigencias((atuais) => ({
    ...atuais,
    novas: {
      ...atuais.novas,
      rascunho: {
        regrasDeComprovacao: [regraDeDocumento(exigenciaNova('tipo-ficticio', 'INSCRICAO'))],
        emTodasAsFases: [],
      },
    },
  }));
  expect(publicacao.conversao.falhou()).toBe(false);
  const elemento = tela.nativeElement as HTMLElement;
  [...elemento.querySelectorAll('button')]
    .find((item) => item.textContent?.includes('Publicar retificação'))
    ?.click();
  tela.detectChanges();
  expect(elemento.querySelector('#resumo-das-faltas')?.textContent).toContain(
    'Os documentos incluídos ainda estão sendo preparados',
  );
  expect(elemento.querySelector('#exigencias-da-retificacao')).toBeNull();
  http.expectNone(`${rotaDoProcesso(PROCESSO_ID)}/retificacoes`);
  for (const pedido of http.match(() => true)) {
    pedido.flush(
      pedido.request.url.includes('configuracao?versao=') ? documentoDaVersao('Processo', 1) : [],
    );
  }
  http.verify();
});
