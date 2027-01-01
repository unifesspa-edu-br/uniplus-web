import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { NotificationService } from '@uniplus/shared-core/notifications';
import { SELECAO_BASE_PATH } from '@uniplus/shared-data/selecao';
import { BehaviorSubject } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CapacidadesNaBancaDoProcesso } from '../../../acesso/capacidades-na-banca.service';
import { SEM_CAPACIDADES } from '../../../acesso/capacidades-na-banca';
import { DecisaoDasInscricoesPage } from './decisao-das-inscricoes.page';
import { IndeferirDialogComponent } from './indeferir-dialog.component';
import { abrir, atualizar, lista } from './decisao-das-inscricoes.testing';
import { proverVocabulariosDaApuracao } from './vocabularios-da-apuracao.testing';

const url =
  '/api/selecao/processos-seletivos/processo/fases/fase/bancas/banca/apuracao-da-homologacao';
const capacidades = {
  ...SEM_CAPACIDADES,
  decidirHomologacao: true,
  bancasDeHomologacao: [{ faseId: 'fase', bancaId: 'banca', nome: 'Banca' }],
};

describe('DecisaoDasInscricoesPage: anúncio da região de estado', () => {
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [DecisaoDasInscricoesPage],
      providers: [
        proverVocabulariosDaApuracao(),
        provideRouter([]),
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: {
            paramMap: new BehaviorSubject(
              convertToParamMap({ id: 'processo', faseId: 'fase', bancaId: 'banca' }),
            ),
          },
        },
        { provide: SELECAO_BASE_PATH, useValue: '' },
        {
          provide: CapacidadesNaBancaDoProcesso,
          useValue: { ler: vi.fn().mockResolvedValue({ estado: 'lida', capacidades }) },
        },
        { provide: NotificationService, useValue: { success: vi.fn(), warning: vi.fn() } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('anuncia o carregamento e a conclusão na região de estado', async () => {
    const fixture = await abrir();
    const regiao = (): string =>
      fixture.nativeElement
        .querySelector('#estado-da-lista-de-decisoes')
        ?.textContent.replace(/\s+/g, ' ')
        .trim() ?? '';
    expect(regiao()).toBe('Carregando inscrições');
    lista(http, url).flush([{ inscricaoId: 'a', numeroInscricao: '101' }]);
    await atualizar(fixture);
    const botao = fixture.nativeElement.querySelector('tbody tr button[aria-label^="Indeferir"]');
    botao.click();
    await atualizar(fixture);
    http.expectOne((req) => req.url.endsWith('/motivos-de-decisao')).flush([]);
    const dialogo = fixture.debugElement.query(By.directive(IndeferirDialogComponent));
    dialogo.componentInstance.decidido.emit();
    await atualizar(fixture);
    expect(regiao()).toBe('Carregando inscrições');
    lista(http, url).flush([]);
    await atualizar(fixture);
    expect(regiao()).toBe('Parecer registrado.');
    http.match(() => true).forEach((req) => req.flush([]));
  });
});
