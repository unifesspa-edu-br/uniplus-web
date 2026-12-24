import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { apiResultInterceptor, buildVendorMimeAccept, isApiOk } from '@uniplus/shared-core/http';
import { withIdempotencyKey } from '@uniplus/shared-core/idempotency';
import { codigoComRotulo } from '@uniplus/shared-testing/contrato';
import { CalculosDaClassificacaoApi } from './calculos-da-classificacao.api';
import {
  SituacaoDoCalculoCodigo,
  type CalculoDaClassificacao,
} from './calculos-da-classificacao.contrato';
import { SELECAO_BASE_PATH } from './tokens';

const BASE = 'http://localhost:5000';
const ITEM = {
  processoId: '01960000-0000-7000-0000-000000000001',
  produtoId: '01960000-0000-7000-0000-000000000002',
};
const ROTA = `${BASE}/api/selecao/processos-seletivos/${ITEM.processoId}/produtos-previstos/${ITEM.produtoId}/calculos-da-classificacao`;

const CALCULO: CalculoDaClassificacao = {
  id: '01960000-0000-7000-0000-000000000003',
  cicloDoItem: 1,
  numeroDoCalculo: 1,
  situacao: codigoComRotulo(SituacaoDoCalculoCodigo.CONCLUIDO, 'Concluído'),
  calculadoEm: '2027-01-22T12:00:00Z',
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

describe('CalculosDaClassificacaoApi', () => {
  let api: CalculosDaClassificacaoApi;
  let controller: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: BASE },
      ],
    });
    api = TestBed.inject(CalculosDaClassificacaoApi);
    controller = TestBed.inject(HttpTestingController);
  });

  afterEach(() => controller.verify());

  it('pede o cálculo do item sem corpo, pelo tipo de mídia do cálculo', async () => {
    const resposta = firstValueFrom(api.calcular(ITEM, withIdempotencyKey('chave-do-pedido')));
    const pedido = controller.expectOne(ROTA);

    expect(pedido.request.method).toBe('POST');
    expect(pedido.request.body).toBeNull();
    expect(pedido.request.headers.get('Accept')).toBe(
      buildVendorMimeAccept('calculo-da-classificacao', 1),
    );
    pedido.flush(CALCULO, { status: 201, statusText: 'Created' });

    const resultado = await resposta;
    expect(isApiOk(resultado) && resultado.data.numeroDoCalculo).toBe(1);
  });
});
