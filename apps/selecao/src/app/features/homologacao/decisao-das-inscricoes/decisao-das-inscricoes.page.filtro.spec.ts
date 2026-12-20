import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { NotificationService } from '@uniplus/shared-core/notifications';
import { SELECAO_BASE_PATH, SugestaoNaApuracaoCodigo } from '@uniplus/shared-data/selecao';
import { BehaviorSubject } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CapacidadesNaBancaDoProcesso } from '../../../acesso/capacidades-na-banca.service';
import { SEM_CAPACIDADES } from '../../../acesso/capacidades-na-banca';
import { DecisaoDasInscricoesPage } from './decisao-das-inscricoes.page';
import { abrir, atualizar, lista } from './decisao-das-inscricoes.testing';
import { EstadoDaDecisao } from './estado-da-decisao';
import { FILTRO_PADRAO_DAS_DECISOES } from './filtro-das-decisoes';
import { proverVocabulariosDaApuracao } from './vocabularios-da-apuracao.testing';

const url =
  '/api/selecao/processos-seletivos/processo/fases/fase/bancas/banca/apuracao-da-homologacao';
describe('DecisaoDasInscricoesPage: filtro', () => {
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
          useValue: {
            ler: vi.fn().mockResolvedValue({
              estado: 'lida',
              capacidades: {
                ...SEM_CAPACIDADES,
                decidirHomologacao: true,
                bancasDeHomologacao: [{ faseId: 'fase', bancaId: 'banca', nome: 'Banca' }],
              },
            }),
          },
        },
        { provide: NotificationService, useValue: { success: vi.fn(), warning: vi.fn() } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());
  it('mantém as duas escolhas feitas em sequência', async () => {
    const fixture = await abrir();
    lista(http, url).flush([]);
    await atualizar(fixture);
    const selects = fixture.nativeElement.querySelectorAll(
      'select',
    ) as NodeListOf<HTMLSelectElement>;
    selects[0].value = 'DEFERIR';
    selects[0].dispatchEvent(new Event('change'));
    selects[1].value = 'COM_PARECER';
    selects[1].dispatchEvent(new Event('change'));
    const estado = fixture.debugElement.injector.get(EstadoDaDecisao);
    expect(estado.filtro()).toEqual({
      sugestao: 'DEFERIR',
      situacaoDoParecer: 'COM_PARECER',
      numeroDaInscricao: null,
    });
  });
  it('oferece deferimento do filtro apenas para sugestão deferir e sem parecer', async () => {
    const fixture = await abrir();
    lista(http, url).flush([], { headers: { 'X-Total-Count': '3' } });
    await atualizar(fixture);
    const faixa = fixture.nativeElement.querySelector('sel-faixa-de-deferimento');
    expect(faixa).not.toBeNull();
    expect(faixa.textContent).toContain('que a apuração recomenda deferir');
    expect(faixa.textContent).not.toContain('inscrições do filtro');
    const estado = fixture.debugElement.injector.get(EstadoDaDecisao);
    estado.aplicarFiltro({
      ...FILTRO_PADRAO_DAS_DECISOES,
      sugestao: SugestaoNaApuracaoCodigo.DEFERIR,
    });
    await atualizar(fixture);
    const botaoEmCarregamento = fixture.nativeElement.querySelector(
      'sel-faixa-de-deferimento button',
    );
    expect(botaoEmCarregamento.getAttribute('aria-disabled')).toBe('true');
    expect(botaoEmCarregamento.hasAttribute('disabled')).toBe(false);
    lista(http, url).flush([], { headers: { 'X-Total-Count': '3' } });
    await atualizar(fixture);
    const faixaAtual = fixture.nativeElement.querySelector('sel-faixa-de-deferimento');
    const botao = Array.from(
      faixaAtual.querySelectorAll('button') as NodeListOf<HTMLButtonElement>,
    ).find((item) => item.textContent?.includes('do filtro'));
    expect(botao).toBeDefined();
    expect(botao?.textContent).toContain('Deferir 3 inscrições do filtro');
  });
});
