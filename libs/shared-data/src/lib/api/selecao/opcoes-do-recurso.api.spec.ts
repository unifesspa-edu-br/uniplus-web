import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { apiResultInterceptor, buildVendorMimeAccept, isApiOk } from '@uniplus/shared-core/http';
import {
  OpcoesDoRecursoApi,
  type QuemPodeRecorrerDto,
  type UnidadeDoPrazoDeRecursoDto,
  type EfeitoSuspensivoDto,
  type GuardaDaVagaDto,
} from './opcoes-do-recurso.api';
import { SELECAO_BASE_PATH } from './tokens';

const BASE = 'http://localhost:5000';

const OPCOES_DE_QUEM_PODE_RECORRER: readonly QuemPodeRecorrerDto[] = [
  {
    codigo:
      'TODOS_OS_PARTICIPANTES_DO_ATO' satisfies `${QuemPodeRecorrerDto['codigo']}` as QuemPodeRecorrerDto['codigo'],
    rotulo: 'Todos os que participaram do ato',
    descricao: 'Explicação.',
  },
];

const EFEITOS: readonly EfeitoSuspensivoDto[] = [
  {
    codigo:
      'SEM_EFEITO_SUSPENSIVO' satisfies `${EfeitoSuspensivoDto['codigo']}` as EfeitoSuspensivoDto['codigo'],
    rotulo: 'Sem efeito suspensivo',
    descricao: 'Explicação.',
  },
];

const UNIDADES: readonly UnidadeDoPrazoDeRecursoDto[] = [
  {
    codigo:
      'HORAS' satisfies `${UnidadeDoPrazoDeRecursoDto['codigo']}` as UnidadeDoPrazoDeRecursoDto['codigo'],
    rotulo: 'Horas',
  },
];

const GUARDAS: readonly GuardaDaVagaDto[] = [
  {
    codigo: 'NAO_GUARDA' satisfies `${GuardaDaVagaDto['codigo']}` as GuardaDaVagaDto['codigo'],
    rotulo: 'Não guarda a vaga',
    descricao: 'Explicação.',
  },
];

describe('OpcoesDoRecursoApi', () => {
  let api: OpcoesDoRecursoApi;
  let controller: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: BASE },
      ],
    });
    api = TestBed.inject(OpcoesDoRecursoApi);
    controller = TestBed.inject(HttpTestingController);
  });

  afterEach(() => controller.verify());

  it('listarUnidadesDePrazo() pede o vocabulário das unidades na versão 1', async () => {
    const resposta = firstValueFrom(api.listarUnidadesDePrazo());
    const requisicao = controller.expectOne(`${BASE}/api/selecao/unidades-do-prazo-de-recurso`);

    expect(requisicao.request.method).toBe('GET');
    expect(requisicao.request.headers.get('Accept')).toBe(
      buildVendorMimeAccept('unidade-do-prazo-de-recurso', 1),
    );
    requisicao.flush(UNIDADES);

    const resultado = await resposta;
    expect(isApiOk(resultado) && resultado.data).toEqual(UNIDADES);
  });

  it('listarEfeitosSuspensivos() pede o vocabulário dos efeitos, com a explicação de cada um', async () => {
    const resposta = firstValueFrom(api.listarEfeitosSuspensivos());
    const requisicao = controller.expectOne(`${BASE}/api/selecao/efeitos-suspensivos`);

    expect(requisicao.request.headers.get('Accept')).toBe(
      buildVendorMimeAccept('efeito-suspensivo', 1),
    );
    requisicao.flush(EFEITOS);

    const resultado = await resposta;
    expect(isApiOk(resultado) && resultado.data).toEqual(EFEITOS);
  });

  it('listarQuemPodeRecorrer() pede o vocabulário de quem pode recorrer, com a explicação de cada opção', async () => {
    const resposta = firstValueFrom(api.listarQuemPodeRecorrer());
    const requisicao = controller.expectOne(`${BASE}/api/selecao/quem-pode-recorrer`);

    expect(requisicao.request.headers.get('Accept')).toBe(
      buildVendorMimeAccept('quem-pode-recorrer', 1),
    );
    requisicao.flush(OPCOES_DE_QUEM_PODE_RECORRER);

    const resultado = await resposta;
    expect(isApiOk(resultado) && resultado.data).toEqual(OPCOES_DE_QUEM_PODE_RECORRER);
  });

  it('listarGuardasDaVaga() pede o vocabulário das guardas, com a explicação de cada uma', async () => {
    const resposta = firstValueFrom(api.listarGuardasDaVaga());
    const requisicao = controller.expectOne(`${BASE}/api/selecao/guardas-da-vaga`);

    expect(requisicao.request.headers.get('Accept')).toBe(
      buildVendorMimeAccept('guarda-da-vaga', 1),
    );
    requisicao.flush(GUARDAS);

    const resultado = await resposta;
    expect(isApiOk(resultado) && resultado.data).toEqual(GUARDAS);
  });
});
