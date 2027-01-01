import { Location } from '@angular/common';
import { provideLocationMocks } from '@angular/common/testing';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  NavigationCancel,
  NavigationEnd,
  Router,
  provideRouter,
  withComponentInputBinding,
} from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { SELECAO_BASE_PATH } from '@uniplus/shared-data/selecao';
import { esperarUmTurno } from '@uniplus/shared-testing';
import { filter, firstValueFrom } from 'rxjs';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { appRoutes } from '../../app.routes';
import { ESCOLHAS_PERDIDAS } from '../comum-das-bancas/confirmacao-de-saida';
import { ConfirmacaoDeSaida } from '../processo-seletivo/wizard/shared/saida-com-ato-digitado.guard';
import { URL_DO_CADASTRO } from './cadastro/cadastro.testing';
import { cadastroAberto } from './parecer/parecer.testing';

@Component({ template: '' })
class PaginaAnterior {}

const ENDERECO = '/processo-seletivo/p/fases/f/etapas/e/bancas/b/analise-documental/a1';
const rota = appRoutes
  .flatMap((item) => item.children ?? [])
  .find((item) => item.path?.endsWith('/analise-documental/:avaliacaoId'));

describe('voltar com escolhas não enviadas', () => {
  let harness: RouterTestingHarness;
  let http: HttpTestingController;

  afterEach(() => {
    try {
      http.verify();
    } finally {
      harness.fixture.destroy();
      document.body.replaceChildren();
      vi.restoreAllMocks();
    }
  });

  async function assentar(): Promise<void> {
    await esperarUmTurno();
    TestBed.tick();
    harness.detectChanges();
  }

  function esperarNavegacao(router: Router): Promise<NavigationEnd | NavigationCancel> {
    return firstValueFrom(
      router.events.pipe(
        filter((evento) => evento instanceof NavigationEnd || evento instanceof NavigationCancel),
      ),
    );
  }

  function configurarRotas(): void {
    if (!rota) throw new Error('Rota de análise documental não encontrada');
    const rotas = [
      { path: 'anterior', component: PaginaAnterior },
      { ...rota, canActivate: [] },
    ];
    TestBed.configureTestingModule({
      providers: [
        provideRouter(rotas, withComponentInputBinding()),
        provideLocationMocks(),
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: '' },
      ],
    });
  }

  async function montar(): Promise<void> {
    configurarRotas();
    http = TestBed.inject(HttpTestingController);
    TestBed.inject(Router).setUpLocationChangeListener();
    harness = await RouterTestingHarness.create();
    document.body.appendChild(harness.fixture.nativeElement as HTMLElement);
  }

  async function escolherParecer(): Promise<HTMLInputElement> {
    await harness.navigateByUrl('/anterior');
    await harness.navigateByUrl(ENDERECO);
    await assentar();
    http.expectOne(URL_DO_CADASTRO).flush(cadastroAberto(), { headers: { ETag: '"1"' } });
    await assentar();
    const opcao = (harness.fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>(
      'article input[type="radio"]',
    );
    if (!opcao) throw new Error('Opção do parecer não encontrada');
    opcao.focus();
    opcao.click();
    await assentar();
    return opcao;
  }

  it('ao desistir de voltar, permanece na tela e conserva o foco', async () => {
    await montar();
    const confirmar = vi
      .spyOn(TestBed.inject(ConfirmacaoDeSaida), 'confirmar')
      .mockReturnValue(false);
    const opcao = await escolherParecer();
    const router = TestBed.inject(Router);
    const navegacao = esperarNavegacao(router);
    TestBed.inject(Location).back();
    expect(await navegacao).toBeInstanceOf(NavigationCancel);
    expect(confirmar).toHaveBeenCalledWith(`${ESCOLHAS_PERDIDAS} Sair mesmo assim?`);
    expect(router.url).toBe(ENDERECO);
    expect(document.activeElement).toBe(opcao);
    expect(opcao.checked).toBe(true);
  });
});
