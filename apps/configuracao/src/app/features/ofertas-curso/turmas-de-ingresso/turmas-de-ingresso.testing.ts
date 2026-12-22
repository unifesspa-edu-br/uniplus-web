import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ApplicationRef, EnvironmentProviders, Provider } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { PERMISSAO, PermissoesService } from '@uniplus/shared-auth/bootstrap';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import {
  CONFIGURACAO_BASE_PATH,
  OfertaCursoDto,
  TurmaDeIngressoDto,
} from '@uniplus/shared-data/configuracao';
import { LISTA, mesmaOferta } from '../ofertas-curso.testing';
import { TurmasDeIngressoPage } from './turmas-de-ingresso.page';

export const BASE = 'http://localhost:5000';
export const MANTER_OFERTAS = PERMISSAO.configuracao.ofertasCursoManter;

/** Medicina do requisito: 30 vagas anuais, em duas turmas de 15. */
export const MEDICINA: OfertaCursoDto = mesmaOferta('01960000-0000-7000-0000-0000000000d9', {
  codigo: 'MEDICINA_MARABA',
  vagasAnuaisAutorizadas: 30,
});

export const PRIMEIRA_TURMA: TurmaDeIngressoDto = {
  id: '01960000-0000-7000-0000-000000000a01',
  ofertaCursoId: MEDICINA.id,
  numero: 1,
  nome: 'Medicina 2027 — turma 1',
  anoDeIngresso: 2027,
  periodoDeIngresso: 2,
  totalDeVagas: 15,
  identificadorDoCurriculoNoSistemaAcademico: '6412',
};

export const SEGUNDA_TURMA: TurmaDeIngressoDto = {
  ...PRIMEIRA_TURMA,
  id: '01960000-0000-7000-0000-000000000a02',
  numero: 2,
  nome: 'Medicina 2027 — turma 2',
  periodoDeIngresso: 4,
};

export const TURMAS_DE_MEDICINA: readonly TurmaDeIngressoDto[] = [PRIMEIRA_TURMA, SEGUNDA_TURMA];

export const URL_DA_OFERTA = `${LISTA}/${MEDICINA.id}`;
export const URL_DAS_TURMAS = `${URL_DA_OFERTA}/turmas`;

/** O que a leitura das turmas precisa para falar com a API de teste. */
export const PROVEDORES_DA_API: readonly (Provider | EnvironmentProviders)[] = [
  provideHttpClient(withInterceptors([apiResultInterceptor])),
  provideHttpClientTesting(),
  { provide: CONFIGURACAO_BASE_PATH, useValue: BASE },
];

export class PaginaDasTurmas {
  readonly http = TestBed.inject(HttpTestingController);
  private readonly app = TestBed.inject(ApplicationRef);

  constructor(private readonly harness: RouterTestingHarness) {}

  get raiz(): HTMLElement {
    return this.harness.routeNativeElement as HTMLElement;
  }

  texto(): string {
    return (this.raiz.textContent ?? '').replace(/\s+/g, ' ');
  }

  linhas(): string[][] {
    return Array.from(this.raiz.querySelectorAll('tbody tr'), (linha) =>
      Array.from(linha.querySelectorAll('td'), (celula) => celula.textContent?.trim() ?? ''),
    );
  }

  async responder(turmas: readonly TurmaDeIngressoDto[] = TURMAS_DE_MEDICINA): Promise<void> {
    this.http.expectOne(URL_DA_OFERTA).flush(MEDICINA);
    this.http.expectOne(URL_DAS_TURMAS).flush(turmas);
    await this.propagar();
  }

  async propagar(): Promise<void> {
    await Promise.resolve();
    this.app.tick();
    this.harness.detectChanges();
  }
}

function configurarRotaDasTurmas(permissoes: readonly string[]): void {
  TestBed.configureTestingModule({
    providers: [
      ...PROVEDORES_DA_API,
      provideRouter([{ path: 'ofertas-curso/:ofertaId/turmas', component: TurmasDeIngressoPage }]),
      {
        provide: PermissoesService,
        useValue: { tem: (codigo: string) => permissoes.includes(codigo) },
      },
    ],
  });
}

/** Abre a página pelo endereço das turmas de Medicina, com as leituras ainda sem resposta. */
export async function abrirTurmas(
  permissoes: readonly string[] = [MANTER_OFERTAS],
): Promise<PaginaDasTurmas> {
  configurarRotaDasTurmas(permissoes);
  const harness = await RouterTestingHarness.create();
  await harness.navigateByUrl(`/ofertas-curso/${MEDICINA.id}/turmas`);
  const pagina = new PaginaDasTurmas(harness);
  await pagina.propagar();
  return pagina;
}
