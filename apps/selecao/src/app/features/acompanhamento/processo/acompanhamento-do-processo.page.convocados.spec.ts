import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { beforeEach, describe, expect, it } from 'vitest';

import { PermissoesService, UserContextService } from '@uniplus/shared-auth/bootstrap';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { SELECAO_BASE_PATH } from '@uniplus/shared-data/selecao';

import { SEM_CAPACIDADES } from '../../../acesso/capacidades-na-banca';
import {
  CAPACIDADES_DO_TESTE,
  capacidadesDoTeste,
} from '../../../acesso/capacidades-na-banca.testing';
import { recusar } from '../bancas/dialogos.testing';
import { AcompanhamentoDoProcessoPage } from './acompanhamento-do-processo.page';

const ID = '11111111-1111-4111-8111-111111111111';
const PROCESSO = `/api/selecao/processos-seletivos/${ID}`;
const CHAMADAS = `${PROCESSO}/convocados-da-avaliacao-biopsicossocial/chamadas`;
const PERMISSAO_DA_LISTA = 'selecao:convocados-da-avaliacao-biopsicossocial:consultar';
const ATALHO = 'Convocados PcD: avaliação biopsicossocial';
const TENTAR = 'Tentar de novo';

const estado = signal<'carregando' | 'carregada'>('carregada');
const permissoes = signal<readonly string[]>([]);
const conta = signal('conta-1');

function provedores() {
  return [
    provideRouter([{ path: 'processos/:id', component: AcompanhamentoDoProcessoPage }]),
    provideHttpClient(withInterceptors([apiResultInterceptor])),
    provideHttpClientTesting(),
    { provide: SELECAO_BASE_PATH, useValue: '' },
    {
      provide: UserContextService,
      useValue: { isAuthenticated: () => true, user: () => ({ id: conta() }) },
    },
    CAPACIDADES_DO_TESTE,
    {
      provide: PermissoesService,
      useValue: {
        estado: () => estado(),
        temAlguma: () => false,
        tem: (codigo: string) => permissoes().includes(codigo),
      },
    },
  ];
}

describe('AcompanhamentoDoProcessoPage: convocados para a avaliação biopsicossocial', () => {
  let http: HttpTestingController;
  let harness: RouterTestingHarness;

  beforeEach(() => {
    estado.set('carregada');
    permissoes.set([PERMISSAO_DA_LISTA]);
    conta.set('conta-1');
    capacidadesDoTeste.set(SEM_CAPACIDADES);
    TestBed.configureTestingModule({ providers: provedores() });
    http = TestBed.inject(HttpTestingController);
  });

  async function assentar(): Promise<void> {
    await new Promise((resolver) => setTimeout(resolver, 0));
    harness.detectChanges();
  }

  async function responderProcesso(situacao = 'PUBLICADO'): Promise<void> {
    TestBed.tick();
    http.expectOne(PROCESSO).flush({
      id: ID,
      nome: 'Processo de teste',
      situacao: { codigo: situacao, rotulo: situacao },
    });
    await assentar();
  }

  async function abrir(situacao?: string): Promise<void> {
    harness = await RouterTestingHarness.create(`/processos/${ID}`);
    await responderProcesso(situacao);
  }

  const raiz = () => harness.routeNativeElement as HTMLElement;
  const atalho = () =>
    Array.from(raiz().querySelectorAll('a')).find((a) => a.textContent?.trim() === ATALHO);
  const tentarDeNovo = () =>
    Array.from(raiz().querySelectorAll('button')).find((b) => b.textContent?.includes(TENTAR));

  it('sem a permissão não parte pedido das chamadas', async () => {
    permissoes.set([]);
    await abrir();

    http.expectNone(CHAMADAS);
    expect(atalho()).toBeUndefined();
  });

  it('com as permissões ainda carregando não parte pedido', async () => {
    estado.set('carregando');
    await abrir();

    http.expectNone(CHAMADAS);
  });

  it('com o processo em rascunho não parte pedido', async () => {
    await abrir('RASCUNHO');

    http.expectNone(CHAMADAS);
    expect(atalho()).toBeUndefined();
  });

  it.each([
    ['com chamada', [{ id: 'chamada', numero: 1 }]],
    ['ainda sem chamada', []],
  ])('quem é suplente, sem banca nas capacidades, vê o atalho %s', async (_caso, chamadas) => {
    await abrir();
    http.expectOne(CHAMADAS).flush({ chamadas });
    await assentar();

    expect(atalho()?.getAttribute('href')).toBe(
      `/processo-seletivo/${ID}/convocados-da-avaliacao-biopsicossocial`,
    );
  });

  it.each([403, 404])('a recusa %s não mostra o atalho e não diz nada', async (status) => {
    await abrir();
    recusar(http.expectOne(CHAMADAS), status);
    await assentar();

    expect(atalho()).toBeUndefined();
    expect(tentarDeNovo()).toBeUndefined();
  });

  it('com a leitura indisponível oferece tentar de novo e, lida, mostra o atalho', async () => {
    await abrir();
    recusar(http.expectOne(CHAMADAS), 503);
    await assentar();
    expect(atalho()).toBeUndefined();

    tentarDeNovo()?.click();
    TestBed.tick();
    http.expectOne(CHAMADAS).flush({ chamadas: [] });
    await assentar();

    expect(atalho()).toBeDefined();
    expect(tentarDeNovo()).toBeUndefined();
  });

  it('outra conta pede de novo e não herda o atalho', async () => {
    await abrir();
    http.expectOne(CHAMADAS).flush({ chamadas: [] });
    await assentar();

    conta.set('conta-2');
    await responderProcesso();

    expect(atalho()).toBeUndefined();
    recusar(http.expectOne(CHAMADAS), 404);
    await assentar();
    expect(atalho()).toBeUndefined();
  });
});
