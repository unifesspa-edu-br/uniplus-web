import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import type { Observable } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { IDEMPOTENCY_KEY_TOKEN, withIdempotencyKey } from '@uniplus/shared-core/idempotency';
import { PreAnaliseDaBancaApi } from './pre-analise-da-banca.api';
import { SELECAO_BASE_PATH } from './tokens';

const COMANDO = {
  local: { processoId: 'p', faseId: 'f', etapaId: 'e', bancaId: 'b' },
  avaliacaoId: 'a1',
  etag: '"3"',
} as const;
const URL = '/api/selecao/processos-seletivos/p/fases/f/etapas/e/bancas/b/avaliacoes/a1';

type Envio = (api: PreAnaliseDaBancaApi) => Observable<unknown>;
const RESPOSTAS: Readonly<Record<string, string>> = {
  'pedidos-de-reenvio': 'pedido-de-reenvio-registrado',
  conclusoes: 'conclusao-da-pre-analise',
  reaberturas: 'reabertura-da-pre-analise',
};

const contexto = () => withIdempotencyKey('chave');
const PEDIDO = { formularioCodigo: 'F', itens: [{ exigenciaId: 'x1', explicacao: 'Ilegível.' }] };

const ENVIOS: readonly (readonly [string, object, Envio])[] = [
  [
    'pedidos-de-reenvio',
    PEDIDO,
    (api) => api.pedirReenvio({ ...COMANDO, pedido: PEDIDO }, contexto()),
  ],
  [
    'conclusoes',
    { marcacoes: [] },
    (api) => api.concluir({ ...COMANDO, pedido: { marcacoes: [] } }, contexto()),
  ],
  ['reaberturas', {}, (api) => api.reabrir({ ...COMANDO, pedido: {} }, contexto())],
];

describe('atos da banca de pré-análise', () => {
  it.each(ENVIOS)('manda %s com a versão do cadastro e a chave do envio', (rota, corpo, enviar) => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: '' },
      ],
    });
    const http = TestBed.inject(HttpTestingController);
    enviar(TestBed.inject(PreAnaliseDaBancaApi)).subscribe();

    const pedido = http.expectOne(`${URL}/${rota}`);
    expect(pedido.request.method).toBe('POST');
    expect(pedido.request.body).toEqual(corpo);
    expect(pedido.request.headers.get('If-Match')).toBe('"3"');
    expect(pedido.request.headers.get('Accept')).toBe(
      `application/vnd.uniplus.${RESPOSTAS[rota]}.v1+json`,
    );
    expect(pedido.request.context.get(IDEMPOTENCY_KEY_TOKEN)).toBe('chave');
    http.verify();
  });
});
