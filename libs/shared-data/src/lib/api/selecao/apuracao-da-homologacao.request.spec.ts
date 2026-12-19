import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { describe, expect, it } from 'vitest';
import { apuracaoDaHomologacaoRequest } from './apuracao-da-homologacao.request';
import type { FiltroDaApuracao } from './apuracao-da-homologacao.contrato';
import { SugestaoNaApuracaoCodigo, SituacaoDoParecerNaApuracaoCodigo } from './schema';

const local = { processoId: 'p/1', faseId: 'f 1', bancaId: 'b/1' };
const padrao: FiltroDaApuracao = {
  sugestao: null,
  situacaoDoParecer: null,
  numeroDaInscricao: null,
};

describe('apuracaoDaHomologacaoRequest', () => {
  it('pede a primeira página sem filtros padrão', () => {
    const req = apuracaoDaHomologacaoRequest('/base', local, padrao, { limit: 20 });
    expect(req.url).toBe(
      '/base/api/selecao/processos-seletivos/p%2F1/fases/f%201/bancas/b%2F1/apuracao-da-homologacao',
    );
    expect(String(req.params)).toBe('limit=20&include_total=true');
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    TestBed.inject(HttpClient).get(req.url, { context: req.context }).subscribe();
    const http = TestBed.inject(HttpTestingController);
    const pedido = http.expectOne(req.url);
    expect(pedido.request.headers.get('Accept')).toBe(
      'application/vnd.uniplus.apuracao-da-homologacao.v1+json',
    );
    pedido.flush([]);
    http.verify();
  });

  it('envia filtros e cursor com direção', () => {
    const req = apuracaoDaHomologacaoRequest(
      '/base',
      local,
      {
        sugestao: SugestaoNaApuracaoCodigo.NAO_DEFERIR,
        situacaoDoParecer: SituacaoDoParecerNaApuracaoCodigo.SEM_PARECER,
        numeroDaInscricao: '  123  ',
      },
      { cursor: 'abc', direction: 'prev', limit: 20 },
    );
    expect(String(req.params)).toBe(
      'sugestao=NAO_DEFERIR&situacaoDoParecer=SEM_PARECER&numeroDaInscricao=123&cursor=abc&direction=prev&include_total=true',
    );
  });

  it('omite número vazio e aceita as demais opções', () => {
    const req = apuracaoDaHomologacaoRequest(
      '/base',
      local,
      {
        sugestao: SugestaoNaApuracaoCodigo.SEM_SUGESTAO,
        situacaoDoParecer: SituacaoDoParecerNaApuracaoCodigo.COM_PARECER,
        numeroDaInscricao: '  ',
      },
      {},
    );
    expect(String(req.params)).toBe(
      'sugestao=SEM_SUGESTAO&situacaoDoParecer=COM_PARECER&limit=100&include_total=true',
    );
  });
});
