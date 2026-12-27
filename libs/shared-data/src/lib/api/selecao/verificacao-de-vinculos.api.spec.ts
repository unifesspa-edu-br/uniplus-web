import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import {
  apiResultInterceptor,
  RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA,
} from '@uniplus/shared-core/http';
import { vinculosDaPropostaRequest } from '../ingresso/chamadas.request';
import { describe, expect, it } from 'vitest';
import { SELECAO_BASE_PATH } from './tokens';
import { VerificacaoDeVinculosApi } from './verificacao-de-vinculos.api';

describe('VerificacaoDeVinculosApi', () => {
  it('trata a recusa na consulta de vínculos, mas não no comando', () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: 'https://api' },
      ],
    });
    const fase = { processoSeletivoId: 'p1', faseId: 'f1' };
    const consulta = vinculosDaPropostaRequest('https://api', fase, {
      numero: 1,
      ofertaCursoId: 'c1',
    });
    TestBed.inject(VerificacaoDeVinculosApi)
      .verificar({ ...fase, chamadaId: 'c1' })
      .subscribe();
    const comando = TestBed.inject(HttpTestingController).expectOne(
      (pedido) => pedido.method === 'POST',
    );
    expect(consulta.context?.get(RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA)).toBe(true);
    expect(comando.request.context.get(RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA)).toBe(false);
    comando.flush({ verificadas: 0, pendentes: 0 });
  });

  it('envia o comando para Seleção sem corpo ou chave de idempotência', () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: 'https://api' },
      ],
    });
    TestBed.inject(VerificacaoDeVinculosApi)
      .verificar({ processoSeletivoId: 'p1', faseId: 'f1', chamadaId: 'c1' })
      .subscribe();
    const envio = TestBed.inject(HttpTestingController).expectOne(
      'https://api/api/selecao/processos-seletivos/p1/fases/f1/chamadas/c1/convocacoes/consulta-de-vinculo',
    );
    expect(envio.request.method).toBe('POST');
    expect(envio.request.body).toBeNull();
    expect(envio.request.headers.has('Idempotency-Key')).toBe(false);
    expect(envio.request.headers.get('Accept')).toBe(
      'application/vnd.uniplus.consulta-de-vinculo-dos-convocados.v1+json',
    );
    envio.flush({ verificadas: 0, pendentes: 0 });
  });
});
