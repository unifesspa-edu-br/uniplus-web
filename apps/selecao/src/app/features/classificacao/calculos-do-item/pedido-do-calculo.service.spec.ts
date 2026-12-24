import { provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
  type TestRequest,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import {
  SELECAO_BASE_PATH,
  SituacaoDoCalculoCodigo,
  type CalculoDaClassificacao,
} from '@uniplus/shared-data/selecao';
import { mockProblemDetails } from '@uniplus/shared-testing';
import { codigoComRotulo } from '@uniplus/shared-testing/contrato';
import { PedidoDoCalculoService } from './pedido-do-calculo.service';

const BASE = 'http://localhost:5000';
const ITEM = {
  processoId: '01960000-0000-7000-8000-000000000001',
  produtoId: '01960000-0000-7000-8000-000000000002',
};
const ROTA = `${BASE}/api/selecao/processos-seletivos/${ITEM.processoId}/produtos-previstos/${ITEM.produtoId}/calculos-da-classificacao`;
const TIPO = 'application/vnd.uniplus.calculo-da-classificacao.v1+json';

const CALCULO: CalculoDaClassificacao = {
  id: '01960000-0000-7000-8000-000000000003',
  cicloDoItem: 1,
  numeroDoCalculo: 2,
  situacao: codigoComRotulo(SituacaoDoCalculoCodigo.CONCLUIDO, 'Concluído'),
  calculadoEm: '2027-01-22T13:05:00Z',
  totais: {
    inscricoes: 2,
    comVaga: 1,
    emListaDeEspera: 1,
    eliminadas: 0,
    vagasSemCandidato: 0,
    vagasSemDecisao: 0,
    cursosInterrompidosPorEmpate: 0,
  },
};

function chaveDe(pedido: TestRequest): string | null {
  return pedido.request.headers.get('Idempotency-Key');
}

function responder(pedido: TestRequest, status: 200 | 201): void {
  pedido.flush(CALCULO, {
    status,
    statusText: status === 201 ? 'Created' : 'OK',
    headers: { 'Content-Type': TIPO },
  });
}

function recusar(pedido: TestRequest): void {
  const codigo = 'uniplus.selecao.classificacao.inscricao_sem_modalidade';
  pedido.flush(
    mockProblemDetails({ status: 422, code: codigo, detail: 'Há inscrição sem modalidade.' }),
    {
      status: 422,
      statusText: 'Unprocessable Entity',
      headers: { 'Content-Type': 'application/problem+json' },
    },
  );
}

describe('PedidoDoCalculoService', () => {
  let service: PedidoDoCalculoService;
  let controller: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: BASE },
        PedidoDoCalculoService,
      ],
    });
    service = TestBed.inject(PedidoDoCalculoService);
    controller = TestBed.inject(HttpTestingController);
  });

  afterEach(() => controller.verify());

  it.each([
    { status: 201 as const, novo: true },
    { status: 200 as const, novo: false },
  ])('guarda o cálculo da resposta $status com novo=$novo', async ({ status, novo }) => {
    const pedido = service.calcular(ITEM);
    responder(controller.expectOne(ROTA), status);
    await pedido;

    expect(service.recebido()).toEqual({ calculo: CALCULO, novo });
    expect(service.recusa()).toBeNull();
    expect(service.enviando()).toBe(false);
  });

  it('guarda a recusa, sem cálculo recebido', async () => {
    const pedido = service.calcular(ITEM);
    recusar(controller.expectOne(ROTA));
    await pedido;

    expect(service.recebido()).toBeNull();
    expect(service.recusa()?.problema?.code).toContain('inscricao_sem_modalidade');
    expect(service.recusa()?.incerta).toBe(false);
  });

  it('não envia um segundo pedido enquanto o primeiro não respondeu', async () => {
    const primeiro = service.calcular(ITEM);
    await service.calcular(ITEM);
    responder(controller.expectOne(ROTA), 201);
    await primeiro;

    expect(service.recebido()?.novo).toBe(true);
  });

  it('repete com a mesma chave quando a resposta se perde', async () => {
    const primeiro = service.calcular(ITEM);
    const enviado = controller.expectOne(ROTA);
    enviado.error(new ProgressEvent('error'));
    await primeiro;
    expect(service.recusa()?.incerta).toBe(true);

    const segundo = service.calcular(ITEM);
    const repetido = controller.expectOne(ROTA);
    expect(chaveDe(repetido)).toBe(chaveDe(enviado));
    responder(repetido, 200);
    await segundo;
  });

  it('descarta a resposta que chega depois de a tela trocar de item', async () => {
    const pedido = service.calcular(ITEM);
    const enviado = controller.expectOne(ROTA);
    service.recomecar();
    responder(enviado, 201);
    await pedido;

    expect(service.recebido()).toBeNull();
    expect(service.enviando()).toBe(false);
  });
});
