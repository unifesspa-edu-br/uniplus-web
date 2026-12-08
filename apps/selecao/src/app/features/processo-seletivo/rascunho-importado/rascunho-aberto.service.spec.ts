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

describe('Rascunho aberto', () => {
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
