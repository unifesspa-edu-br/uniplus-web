import { HttpContext, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import {
  apiResultInterceptor,
  buildVendorMimeAccept,
  VENDOR_MIME_TOKEN,
} from '@uniplus/shared-core/http';
import { withIdempotencyKey } from '@uniplus/shared-core/idempotency';
import { DecisoesDeRecursoPorAplicarApi } from './decisoes-de-recurso-por-aplicar.api';
import {
  ResultadoDoReenvioDaDecisaoCodigo,
  type ReenvioDaDecisaoSobreNota,
} from './decisoes-de-recurso-por-aplicar.contrato';
import { decisoesDeRecursoPorAplicarRequest } from './decisoes-de-recurso-por-aplicar.request';
import { SELECAO_BASE_PATH } from './tokens';

const ITEM = { processoId: 'p/1', produtoId: 'r 2' };
const ROTA =
  'http://api/api/selecao/processos-seletivos/p%2F1/produtos-previstos/r%202/calculos-da-classificacao/decisoes-de-recurso-por-aplicar';

describe('decisões de recurso por aplicar', () => {
  it('prepara a leitura paginada com o tipo de mídia da decisão', () => {
    const pedido = decisoesDeRecursoPorAplicarRequest(ITEM, 'http://api', { cursor: 'abc' });
    expect(pedido.url).toBe(ROTA);
    expect(String(pedido.params)).toBe('cursor=abc&direction=next');
    expect((pedido.context as HttpContext).get(VENDOR_MIME_TOKEN)).toEqual({
      resource: 'decisao-de-recurso-por-aplicar',
      version: 1,
    });
  });

  it('reenvia sem corpo e com a chave e o tipo de mídia do resultado', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: 'http://api' },
      ],
    });
    const api = TestBed.inject(DecisoesDeRecursoPorAplicarApi);
    const http = TestBed.inject(HttpTestingController);
    const resposta = firstValueFrom(api.reenviar(ITEM, 'd/1', withIdempotencyKey('chave')));
    const pedido = http.expectOne(`${ROTA}/d%2F1/reenvios`);
    expect(pedido.request.method).toBe('POST');
    expect(pedido.request.body).toBeNull();
    expect(pedido.request.headers.get('Accept')).toBe(
      buildVendorMimeAccept('reenvio-da-decisao-de-recurso', 1),
    );
    expect(pedido.request.headers.get('Idempotency-Key')).toBe('chave');
    const reenvio: ReenvioDaDecisaoSobreNota = {
      resultado: { codigo: ResultadoDoReenvioDaDecisaoCodigo.APLICADA, rotulo: 'Decisão aplicada' },
      causa: null,
    };
    pedido.flush(reenvio);
    expect((await resposta).ok).toBe(true);
    http.verify();
  });
});
