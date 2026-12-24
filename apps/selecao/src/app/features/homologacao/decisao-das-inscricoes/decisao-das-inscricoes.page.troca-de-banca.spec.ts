import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { NotificationService } from '@uniplus/shared-core/notifications';
import {
  SELECAO_BASE_PATH,
  SugestaoNaApuracaoCodigo,
  SituacaoDoParecerNaApuracaoCodigo,
} from '@uniplus/shared-data/selecao';
import { BehaviorSubject } from 'rxjs';
import { proverVocabulariosDaApuracao } from './vocabularios-da-apuracao.testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CapacidadesNaBancaDoProcesso } from '../../../acesso/capacidades-na-banca.service';
import { SEM_CAPACIDADES } from '../../../acesso/capacidades-na-banca';
import { DecisaoDasInscricoesPage } from './decisao-das-inscricoes.page';
import { ParecerEmConjuntoDialogComponent } from '../../parecer-da-banca/parecer-em-conjunto-dialog.component';
import { ParecerEmConjunto } from '../../parecer-da-banca/parecer-em-conjunto';
import { IndeferirDialogComponent } from './indeferir-dialog.component';
import { EstadoDaDecisao } from './estado-da-decisao';
import { FILTRO_PADRAO_DAS_DECISOES } from './filtro-das-decisoes';
import { lista } from './decisao-das-inscricoes.testing';

const parametros = convertToParamMap({ id: 'processo', faseId: 'fase', bancaId: 'banca' });
const url =
  '/api/selecao/processos-seletivos/processo/fases/fase/bancas/banca/apuracao-da-homologacao';
const outraUrl = url.replace('/bancas/banca/', '/bancas/outra/');
const inscricao = { inscricaoId: 'a', sugestao: { codigo: 'DEFERIR', rotulo: 'Deferir' } };
const capacidades = {
  ...SEM_CAPACIDADES,
  decidirHomologacao: true,
  bancasDeHomologacao: [{ faseId: 'fase', bancaId: 'banca', nome: 'Banca' }],
};
type Fixture = ComponentFixture<DecisaoDasInscricoesPage>;

describe('DecisaoDasInscricoesPage: troca de banca', () => {
  const ler = vi.fn();
  let http: HttpTestingController;
  let rota: BehaviorSubject<typeof parametros>;

  beforeEach(() => {
    rota = new BehaviorSubject(parametros);
    ler.mockReset().mockResolvedValue({ estado: 'lida', capacidades });
    TestBed.configureTestingModule({
      imports: [DecisaoDasInscricoesPage],
      providers: [
        proverVocabulariosDaApuracao(),
        provideRouter([]),
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: { paramMap: rota },
        },
        { provide: SELECAO_BASE_PATH, useValue: '' },
        { provide: CapacidadesNaBancaDoProcesso, useValue: { ler } },
        { provide: NotificationService, useValue: { success: vi.fn(), warning: vi.fn() } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  async function atualizar(fixture: Fixture): Promise<void> {
    await Promise.resolve();
    TestBed.tick();
    fixture.detectChanges();
  }

  async function abrir(): Promise<Fixture> {
    const fixture = TestBed.createComponent(DecisaoDasInscricoesPage);
    fixture.detectChanges();
    await atualizar(fixture);
    lista(http, url).flush([inscricao]);
    await atualizar(fixture);
    return fixture;
  }

  async function trocar(fixture: Fixture): Promise<void> {
    ler.mockResolvedValue({
      estado: 'lida',
      capacidades: {
        ...capacidades,
        bancasDeHomologacao: [
          ...capacidades.bancasDeHomologacao,
          { faseId: 'fase', bancaId: 'outra', nome: 'Outra' },
        ],
      },
    });
    rota.next(convertToParamMap({ id: 'processo', faseId: 'fase', bancaId: 'outra' }));
    await atualizar(fixture);
    expect(fixture.debugElement.query(By.directive(IndeferirDialogComponent))).toBeNull();
    expect(fixture.debugElement.query(By.directive(ParecerEmConjuntoDialogComponent))).toBeNull();
    expect(fixture.componentInstance['inscricao']()).toBeNull();
    expect(fixture.componentInstance['escopo']()).toBeNull();
    await atualizar(fixture);
    lista(http, outraUrl).flush([]);
  }

  async function abrirFiltro(fixture: Fixture): Promise<void> {
    fixture.debugElement.injector.get(EstadoDaDecisao).aplicarFiltro({
      ...FILTRO_PADRAO_DAS_DECISOES,
      sugestao: SugestaoNaApuracaoCodigo.DEFERIR,
      situacaoDoParecer: SituacaoDoParecerNaApuracaoCodigo.SEM_PARECER,
    });
    await atualizar(fixture);
    lista(http, url).flush([inscricao], { headers: { 'X-Total-Count': '1001' } });
    await atualizar(fixture);
    fixture.nativeElement.querySelector('sel-faixa-de-deferimento button.btn--secondary').click();
    await atualizar(fixture);
    http
      .expectOne((req) => req.url.endsWith('/motivos-de-decisao'))
      .flush([{ id: 'motivo', descricao: 'Favorável', sentido: { codigo: 'FAVORAVEL' } }]);
    await atualizar(fixture);
    const select = fixture.nativeElement.querySelector('sel-parecer-em-conjunto-dialog select');
    select.value = 'motivo';
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    fixture.nativeElement
      .querySelector('sel-parecer-em-conjunto-dialog button.btn--primary')
      .click();
    await atualizar(fixture);
  }

  function semNovosPedidos(): void {
    http.expectNone((req) => req.url.endsWith('/identificadores'));
    http.expectNone((req) => req.method === 'POST' && req.url.endsWith('/decisoes-da-homologacao'));
  }

  async function enviarComRespostaIncerta(fixture: Fixture): Promise<void> {
    await abrirFiltro(fixture);
    http
      .expectOne((req) => req.url.endsWith('/identificadores'))
      .flush(Array.from({ length: 1001 }, (_, i) => ({ inscricaoId: `id-${i}` })));
    await atualizar(fixture);
    http
      .expectOne((req) => req.method === 'POST' && req.url.endsWith('/decisoes-da-homologacao'))
      .flush({}, { status: 503, statusText: 'Indisponível' });
    await atualizar(fixture);
  }

  it('mostra o envio pendente ao reabrir o deferimento do filtro', async () => {
    const fixture = await abrir();
    await enviarComRespostaIncerta(fixture);
    fixture.nativeElement
      .querySelector('sel-parecer-em-conjunto-dialog button.btn--tertiary:not([aria-label])')
      .click();
    await atualizar(fixture);
    fixture.nativeElement.querySelector('sel-faixa-de-deferimento button.btn--secondary').click();
    await atualizar(fixture);
    const dialogo = fixture.nativeElement.querySelector('sel-parecer-em-conjunto-dialog');
    expect(dialogo.textContent).toContain('Este é o envio anterior, sem confirmação');
    expect(dialogo.textContent).toContain('1001 inscrições');
  });

  it('descarta o envio incerto do conjunto ao trocar de banca', async () => {
    const fixture = await abrir();
    await enviarComRespostaIncerta(fixture);
    await trocar(fixture);
    const conjunto = fixture.debugElement.injector.get(ParecerEmConjunto);
    expect(conjunto.incerta()).toBe(false);
    semNovosPedidos();
  });

  it.each(['individual', 'conjunto'])('limpa o diálogo %s ao trocar de banca', async (tipo) => {
    const fixture = await abrir();
    const seletor =
      tipo === 'individual'
        ? 'tbody tr button[aria-label^="Indeferir"]'
        : 'sel-faixa-de-deferimento button';
    fixture.nativeElement.querySelector(seletor).click();
    await atualizar(fixture);
    expect(
      fixture.debugElement.query(
        By.directive(
          tipo === 'individual' ? IndeferirDialogComponent : ParecerEmConjuntoDialogComponent,
        ),
      ),
    ).not.toBeNull();
    http.match(() => true).forEach((req) => req.flush([]));
    await trocar(fixture);
    http
      .match(() => true)
      .forEach((req) => {
        if (!req.cancelled) req.flush([]);
      });
  });

  it('não continua a leitura pendente depois de trocar de banca', async () => {
    const fixture = await abrir();
    await abrirFiltro(fixture);
    const pendente = http.expectOne((req) => req.url.endsWith('/identificadores'));
    await trocar(fixture);
    expect(pendente.cancelled).toBe(false);
    semNovosPedidos();
    pendente.flush([{ inscricaoId: 'a' }], { headers: { Link: '</api/x?cursor=p2>; rel="next"' } });
    await atualizar(fixture);
    semNovosPedidos();
  });

  it('não envia outro bloco depois de trocar de banca durante o parecer', async () => {
    const fixture = await abrir();
    await abrirFiltro(fixture);
    http
      .expectOne((req) => req.url.endsWith('/identificadores'))
      .flush(Array.from({ length: 1001 }, (_, i) => ({ inscricaoId: `id-${i}` })));
    await atualizar(fixture);
    const pendente = http.expectOne(
      (req) => req.method === 'POST' && req.url.endsWith('/decisoes-da-homologacao'),
    );
    expect(pendente.request.body.inscricaoIds).toHaveLength(1000);
    await trocar(fixture);
    expect(pendente.cancelled).toBe(false);
    semNovosPedidos();
    pendente.flush({ quantidadeDeDecisoes: 1000, decididoEm: '2026-12-18' });
    await atualizar(fixture);
    semNovosPedidos();
  });
});
