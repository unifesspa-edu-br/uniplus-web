import { HttpHeaders } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Subject, of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { apiFailure, apiOk, type ApiResult } from '@uniplus/shared-core/http';
import {
  RascunhosDeProcessosSeletivosApi,
  type DocumentoDaConfiguracao,
} from '@uniplus/shared-data/selecao';
import { RascunhoAbertoService } from './rascunho-aberto.service';

const cabecalhos = new HttpHeaders();
const documento: DocumentoDaConfiguracao = {
  formato: 'uniplus.selecao.configuracao',
  versaoFormato: 1,
};

function montarServicoComRespostaPendente(resposta: Subject<ApiResult<DocumentoDaConfiguracao>>) {
  const obter = vi
    .fn()
    .mockReturnValueOnce(of(apiOk(documento, 200, new HttpHeaders({ ETag: '"1"' }))))
    .mockReturnValueOnce(resposta);
  TestBed.configureTestingModule({
    providers: [
      RascunhoAbertoService,
      { provide: RascunhosDeProcessosSeletivosApi, useValue: { obter } },
    ],
  });
  return TestBed.inject(RascunhoAbertoService);
}

describe('Rascunho aberto', () => {
  it('atualizar mantém o documento aberto e sinaliza a releitura até a resposta', async () => {
    const resposta = new Subject<ApiResult<DocumentoDaConfiguracao>>();
    const servico = montarServicoComRespostaPendente(resposta);
    servico.carregar('exemplo');
    const atualizacao = servico.atualizar('exemplo');
    expect(servico.estado().tipo).toBe('aberto');
    expect(servico.atualizando()).toBe(true);
    resposta.next(apiOk(documento, 200, new HttpHeaders({ ETag: '"2"' })));
    resposta.complete();
    await atualizacao;
    expect(servico.atualizando()).toBe(false);
    expect(servico.estado()).toEqual({ tipo: 'aberto', documento, etag: '"2"' });
  });

  it('registra divergência somente na recusa 412', () => {
    TestBed.configureTestingModule({
      providers: [
        RascunhoAbertoService,
        { provide: RascunhosDeProcessosSeletivosApi, useValue: {} },
      ],
    });
    const servico = TestBed.inject(RascunhoAbertoService);
    servico.registrarRecusa(404);
    expect(servico.revisaoDivergente()).toBe(false);
    servico.registrarRecusa(412);
    expect(servico.revisaoDivergente()).toBe(true);
  });
  it.each([404, 403, 500, 0])('preserva a recusa de leitura %s', (status) => {
    const problema = { type: 'about:blank', title: 'Falha', code: 'recusa', traceId: '', status };
    TestBed.configureTestingModule({
      providers: [
        RascunhoAbertoService,
        {
          provide: RascunhosDeProcessosSeletivosApi,
          useValue: { obter: () => of(apiFailure(problema, status, cabecalhos)) },
        },
      ],
    });
    const servico = TestBed.inject(RascunhoAbertoService);
    servico.carregar('rascunho');
    expect(servico.estado()).toEqual({ tipo: 'falha', status, problema });
  });

  it('não mostra a resposta anterior após trocar de rascunho', () => {
    const primeira = new Subject<ApiResult<DocumentoDaConfiguracao>>();
    const segunda = new Subject<ApiResult<DocumentoDaConfiguracao>>();
    const obter = vi.fn().mockReturnValueOnce(primeira).mockReturnValueOnce(segunda);
    TestBed.configureTestingModule({
      providers: [
        RascunhoAbertoService,
        { provide: RascunhosDeProcessosSeletivosApi, useValue: { obter } },
      ],
    });
    const servico = TestBed.inject(RascunhoAbertoService);
    servico.carregar('primeiro');
    servico.carregar('segundo');
    primeira.next(apiOk(documento, 200, cabecalhos));
    expect(servico.estado().tipo).toBe('carregando');
    segunda.next(apiOk(documento, 200, new HttpHeaders({ ETag: '"2"' })));
    expect(servico.estado()).toEqual({ tipo: 'aberto', documento, etag: '"2"' });
    servico.conferirRevisao('2');
    expect(servico.revisaoDivergente()).toBe(false);
    servico.conferirRevisao('3');
    expect(servico.revisaoDivergente()).toBe(true);
  });
});
