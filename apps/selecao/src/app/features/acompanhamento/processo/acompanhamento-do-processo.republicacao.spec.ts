import { HttpHeaders, provideHttpClient, withInterceptors } from '@angular/common/http';
import { Location } from '@angular/common';
import { provideLocationMocks } from '@angular/common/testing';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NavigationEnd, Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { filter, firstValueFrom, of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  AceitesPendentes,
  PermissoesService,
  UserContextService,
} from '@uniplus/shared-auth/bootstrap';
import { apiOk, apiResultInterceptor } from '@uniplus/shared-core/http';
import { TiposDeFaseApi } from '@uniplus/shared-data/configuracao';
import { PUBLICACOES_BASE_PATH } from '@uniplus/shared-data/publicacoes';
import { SELECAO_BASE_PATH, type SnapshotVigenteDto } from '@uniplus/shared-data/selecao';
import {
  CAPACIDADES_DO_TESTE,
  capacidadesDoTeste,
} from '../../../acesso/capacidades-na-banca.testing';
import { SEM_CAPACIDADES } from '../../../acesso/capacidades-na-banca';
import { bancasDoProcessoDeTeste } from '../bancas/bancas-cadastradas.testing';
import { snapshotVigente } from '../../processo-seletivo/notas-do-enem/notas-do-enem.testing';
import * as leituraDoEnem from '../../processo-seletivo/notas-do-enem/leitura-da-etapa-do-enem';
import { AcompanhamentoDoProcessoPage } from './acompanhamento-do-processo.page';

const ID = '11111111-1111-4111-8111-111111111111';
const ROTA = `/api/selecao/processos-seletivos/${ID}`;

function publicacao(etapaDoEnem: boolean): SnapshotVigenteDto {
  return {
    snapshotPublicacaoId: etapaDoEnem ? 'nova' : 'anterior',
    atoId: 'ato',
    schemaVersion: '1',
    algoritmoHash: 'algoritmo',
    hashConfiguracao: 'configuracao',
    hashEdital: 'edital',
    configuracao: snapshotVigente({ etapaDoEnem }).configuracao,
  };
}

describe('republicação da configuração das notas', () => {
  let http: HttpTestingController;
  let harness: RouterTestingHarness;

  beforeEach(async () => {
    capacidadesDoTeste.set(SEM_CAPACIDADES);
    TestBed.configureTestingModule({
      providers: [
        provideLocationMocks(),
        provideRouter([
          { path: 'acompanhamento/processos/:id', component: AcompanhamentoDoProcessoPage },
        ]),
        provideHttpClient(withInterceptors([apiResultInterceptor, bancasDoProcessoDeTeste])),
        provideHttpClientTesting(),
        CAPACIDADES_DO_TESTE,
        { provide: SELECAO_BASE_PATH, useValue: '' },
        { provide: PUBLICACOES_BASE_PATH, useValue: '' },
        {
          provide: UserContextService,
          useValue: { isAuthenticated: () => true, user: () => ({ id: 'u1' }) },
        },
        { provide: AceitesPendentes, useValue: { aceitesRegistrados: signal(0) } },
        {
          provide: TiposDeFaseApi,
          useValue: { listar: () => of(apiOk([], 200, new HttpHeaders())) },
        },
        {
          provide: PermissoesService,
          useValue: { estado: () => 'carregada', temAlguma: () => false, tem: () => false },
        },
      ],
    });
    TestBed.inject(Router).setUpLocationChangeListener();
    http = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create(`/acompanhamento/processos/${ID}`);
  });

  async function prepararPublicacao(): Promise<void> {
    TestBed.tick();
    http.expectOne(ROTA).flush({
      id: ID,
      nome: 'Vestibular',
      situacao: { codigo: 'PUBLICADO', rotulo: 'Publicado' },
    });
    await Promise.resolve();
    harness.detectChanges();
    http.expectOne(`${ROTA}/snapshot-vigente`).flush(publicacao(false));
    await harness.fixture.whenStable();
    harness.detectChanges();
    await vi.waitFor(() => {
      harness.detectChanges();
      expect(harness.routeNativeElement?.textContent).toContain(
        'Não há informações de Notas disponíveis no momento',
      );
    });
  }

  it('relê a publicação ao abrir Notas e mantém o foco e o aviso de situação', async () => {
    await prepararPublicacao();
    const botao =
      harness.routeNativeElement?.querySelector<HTMLButtonElement>('#processo-aba-notas');
    expect(botao).toBeTruthy();
    botao?.focus();
    const navegacao = firstValueFrom(
      TestBed.inject(Router).events.pipe(filter((evento) => evento instanceof NavigationEnd)),
    );
    botao?.click();
    await navegacao;
    harness.detectChanges();
    expect(document.activeElement).toBe(botao);
    const pedido = http.expectOne(`${ROTA}/snapshot-vigente`);
    const status = harness.routeNativeElement?.querySelector('[conteudoDasNotas] [role="status"]');
    expect(status).toBeTruthy();
    expect(harness.routeNativeElement?.textContent).toContain('Carregando informações das notas');
    pedido.flush(publicacao(true));
    await harness.fixture.whenStable();
    harness.detectChanges();
    expect(harness.routeNativeElement?.textContent).toContain('banca de importação');
    expect(harness.routeNativeElement?.querySelector('[conteudoDasNotas] [role="status"]')).toBe(
      status,
    );
    http.expectNone((req) =>
      /edicoes-do-enem|lotes-de-notas|envios-ao-inep|notas-pessoais/.test(req.url),
    );
  });

  it.each(['sucesso', 'falha'])(
    'ao voltar a Notas prevalece a publicação nova sobre %s anterior',
    async (respostaAntiga) => {
      const leitura = vi.spyOn(leituraDoEnem, 'lerEtapaDoEnemPublicada');
      await prepararPublicacao();
      const router = TestBed.inject(Router);
      const botao =
        harness.routeNativeElement?.querySelector<HTMLButtonElement>('#processo-aba-notas');
      const entrada = firstValueFrom(
        router.events.pipe(filter((evento) => evento instanceof NavigationEnd)),
      );
      botao?.click();
      await entrada;
      harness.detectChanges();
      http.expectOne(`${ROTA}/snapshot-vigente`).flush(publicacao(true));
      await vi.waitFor(() => {
        harness.detectChanges();
        expect(harness.routeNativeElement?.textContent).toContain('banca de importação');
      });
      const localizacao = TestBed.inject(Location);
      let fim = firstValueFrom(
        router.events.pipe(filter((evento) => evento instanceof NavigationEnd)),
      );
      localizacao.back();
      await fim;
      expect(router.url).not.toContain('aba=notas');
      harness.detectChanges();
      fim = firstValueFrom(router.events.pipe(filter((evento) => evento instanceof NavigationEnd)));
      localizacao.forward();
      await fim;
      expect(router.url).toContain('aba=notas');
      harness.detectChanges();
      const releitura = http.expectOne(`${ROTA}/snapshot-vigente`);
      const barreira = leitura.mock.results[2].value.then(() => undefined).catch(() => undefined);
      http.expectNone(`${ROTA}/snapshot-vigente`);
      fim = firstValueFrom(router.events.pipe(filter((evento) => evento instanceof NavigationEnd)));
      localizacao.back();
      await fim;
      harness.detectChanges();
      fim = firstValueFrom(router.events.pipe(filter((evento) => evento instanceof NavigationEnd)));
      localizacao.forward();
      await fim;
      harness.detectChanges();
      const publicacaoAtual = http.expectOne(`${ROTA}/snapshot-vigente`);
      http.expectNone(`${ROTA}/snapshot-vigente`);
      publicacaoAtual.flush(publicacao(true));
      await vi.waitFor(() => {
        harness.detectChanges();
        expect(harness.routeNativeElement?.textContent).toContain('banca de importação');
      });
      if (respostaAntiga === 'falha') {
        releitura.flush(null, { status: 503, statusText: 'Indisponível' });
      } else {
        releitura.flush(publicacao(false));
      }
      await barreira;
      await harness.fixture.whenStable();
      harness.detectChanges();
      expect(harness.routeNativeElement?.textContent).toContain('banca de importação');
      expect(harness.routeNativeElement?.textContent).not.toContain(
        'Não foi possível carregar as informações das notas',
      );
      http.expectNone((req) =>
        /edicoes-do-enem|lotes-de-notas|envios-ao-inep|notas-pessoais/.test(req.url),
      );
      leitura.mockRestore();
    },
  );
});
