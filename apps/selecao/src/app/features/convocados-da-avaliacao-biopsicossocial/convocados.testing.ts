import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { UserContextService } from '@uniplus/shared-auth/bootstrap';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import {
  SELECAO_BASE_PATH,
  type ConvocadoDaAvaliacaoBiopsicossocialDto,
  type ResumoDosConvocadosDto,
} from '@uniplus/shared-data/selecao';

import { ConvocadosDaAvaliacaoBiopsicossocialPage } from './convocados-da-avaliacao-biopsicossocial.page';

export const PROCESSO = 'processo';
const BASE = `/api/selecao/processos-seletivos/${PROCESSO}`;
export const CHAMADAS = `${BASE}/convocados-da-avaliacao-biopsicossocial/chamadas`;
export const resumoDa = (chamadaId: string): string =>
  `${BASE}/chamadas/${chamadaId}/convocados-da-avaliacao-biopsicossocial/resumo`;
export const listaDa = (chamadaId: string): string =>
  `${BASE}/chamadas/${chamadaId}/convocados-da-avaliacao-biopsicossocial/consulta`;

export const PRIMEIRA = { id: 'primeira', numero: 1 };
export const SEGUNDA = { id: 'segunda', numero: 2 };

const AUDITIVA = { codigo: 'DEFICIENCIA_AUDITIVA', nome: 'Deficiência auditiva' };
const VISUAL = { codigo: 'DEFICIENCIA_VISUAL', nome: 'Deficiência visual' };
const MODALIDADE = { codigo: 'LB_PCD', nome: 'Cota de baixa renda' };

export const COM_DUAS: ConvocadoDaAvaliacaoBiopsicossocialDto = {
  convocacaoId: 'convocacao-1',
  numeroInscricao: '2027000001',
  nome: 'Pessoa de Teste Um',
  modalidade: MODALIDADE,
  deficiencias: [AUDITIVA, VISUAL],
};

export const SEM_NOME_E_SEM_DEFICIENCIA: ConvocadoDaAvaliacaoBiopsicossocialDto = {
  convocacaoId: 'convocacao-2',
  numeroInscricao: '2027000002',
  modalidade: MODALIDADE,
  deficiencias: [],
};

export const PESSOAS = [COM_DUAS, SEM_NOME_E_SEM_DEFICIENCIA];

export const RESUMO: ResumoDosConvocadosDto = {
  totalDePessoas: 2,
  totaisPorDeficiencia: [
    { ...AUDITIVA, quantidade: 1 },
    { ...VISUAL, quantidade: 1 },
    { codigo: 'DEFICIENCIA_FISICA', nome: 'Deficiência física', quantidade: 0 },
  ],
  modalidades: [MODALIDADE],
};

/** A conta da sessão, que o teste troca. */
export const conta = signal('conta-1');

export interface PaginaMontada {
  readonly fixture: ComponentFixture<ConvocadosDaAvaliacaoBiopsicossocialPage>;
  readonly http: HttpTestingController;
}

function provedores() {
  return [
    provideRouter([]),
    provideHttpClient(withInterceptors([apiResultInterceptor])),
    provideHttpClientTesting(),
    { provide: SELECAO_BASE_PATH, useValue: '' },
    {
      provide: UserContextService,
      useValue: { isAuthenticated: () => true, user: () => ({ id: conta() }) },
    },
  ];
}

/** Sem `whenStable`: as leituras ficam abertas até o teste responder. */
export async function assentar(fixture: ComponentFixture<unknown>): Promise<void> {
  await new Promise((resolver) => setTimeout(resolver, 0));
  fixture.detectChanges();
}

/** A página montada, com a rota das chamadas pedida e sem resposta. */
export function montar(): PaginaMontada {
  conta.set('conta-1');
  TestBed.configureTestingModule({ providers: provedores() });
  const http = TestBed.inject(HttpTestingController);
  const fixture = TestBed.createComponent(ConvocadosDaAvaliacaoBiopsicossocialPage);
  fixture.componentRef.setInput('id', PROCESSO);
  fixture.detectChanges();
  TestBed.tick();
  return { fixture, http };
}

export function daLista(chamadaId: string) {
  return ({ url }: { url: string }): boolean => url === listaDa(chamadaId);
}

export function responderLista(
  { http }: PaginaMontada,
  chamadaId: string,
  pessoas: readonly ConvocadoDaAvaliacaoBiopsicossocialDto[] = PESSOAS,
  headers: Record<string, string> = {},
): void {
  http
    .expectOne(daLista(chamadaId))
    .flush(pessoas, { headers: { 'X-Total-Count': String(pessoas.length), ...headers } });
}

/** A página com as duas chamadas lidas, e o resumo e a lista da segunda respondidos. */
export async function abrirComPessoas(
  headers: Record<string, string> = {},
): Promise<PaginaMontada> {
  const pagina = montar();
  pagina.http.expectOne(CHAMADAS).flush({ chamadas: [PRIMEIRA, SEGUNDA] });
  await assentar(pagina.fixture);
  pagina.http.expectOne(resumoDa(SEGUNDA.id)).flush(RESUMO);
  responderLista(pagina, SEGUNDA.id, PESSOAS, headers);
  await assentar(pagina.fixture);
  return pagina;
}
