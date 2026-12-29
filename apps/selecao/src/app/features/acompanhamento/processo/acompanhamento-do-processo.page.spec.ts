import { HttpHeaders, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  AceitesPendentes,
  PermissoesService,
  UserContextService,
} from '@uniplus/shared-auth/bootstrap';
import { apiOk, apiResultInterceptor } from '@uniplus/shared-core/http';
import { TiposDeFaseApi } from '@uniplus/shared-data/configuracao';
import { PUBLICACOES_BASE_PATH } from '@uniplus/shared-data/publicacoes';
import {
  PublicacaoDoProcessoApi,
  SELECAO_BASE_PATH,
  type SnapshotVigenteDto,
} from '@uniplus/shared-data/selecao';

import {
  CAPACIDADES_DO_TESTE,
  capacidadesDoTeste,
} from '../../../acesso/capacidades-na-banca.testing';
import { SEM_CAPACIDADES } from '../../../acesso/capacidades-na-banca';
import { CapacidadesNaBancaDoProcesso } from '../../../acesso/capacidades-na-banca.service';
import { TrilhaContextual } from '../../../trilha-contextual';
import { bancasDoProcessoDeTeste } from '../bancas/bancas-cadastradas.testing';
import {
  BANCA_DA_ETAPA,
  ETAPA,
  FASE,
  PROCESSO,
  processoComBancas,
  responderAnalises,
} from '../bancas/bancas.testing';
import { snapshotVigente } from '../../processo-seletivo/notas-do-enem/notas-do-enem.testing';
import { AcompanhamentoDoProcessoPage } from './acompanhamento-do-processo.page';

const ID = '11111111-1111-4111-8111-111111111111';
const snapshotDeTeste = (etapaDoEnem = true): SnapshotVigenteDto => ({
  snapshotPublicacaoId: 'snapshot-1',
  atoId: 'ato-1',
  schemaVersion: '1',
  algoritmoHash: 'SHA-256',
  hashConfiguracao: 'abc',
  hashEdital: 'def',
  configuracao: snapshotVigente({ etapaDoEnem }).configuracao,
});
const AVISO = 'Não há informações de acompanhamento disponíveis no momento';

describe('AcompanhamentoDoProcessoPage', () => {
  let http: HttpTestingController;
  let configurar: ReturnType<typeof signal<boolean>>;
  let publicarDaFase: ReturnType<typeof signal<boolean>>;
  let harness: RouterTestingHarness;
  let requisicoes: string[];

  beforeEach(async () => {
    requisicoes = [];
    capacidadesDoTeste.set(SEM_CAPACIDADES);
    configurar = signal(false);
    publicarDaFase = signal(false);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'acompanhamento/processos/:id', component: AcompanhamentoDoProcessoPage },
          { path: '', children: [] },
        ]),
        provideHttpClient(
          withInterceptors([
            (pedido, proximo) => {
              requisicoes.push(pedido.url);
              return proximo(pedido);
            },
            apiResultInterceptor,
            bancasDoProcessoDeTeste,
          ]),
        ),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: '' },
        { provide: PUBLICACOES_BASE_PATH, useValue: '' },
        {
          provide: UserContextService,
          useValue: { isAuthenticated: () => true, user: () => ({ id: 'u1' }) },
        },
        CAPACIDADES_DO_TESTE,
        { provide: AceitesPendentes, useValue: { aceitesRegistrados: signal(0) } },
        {
          provide: TiposDeFaseApi,
          useValue: { listar: () => of(apiOk([], 200, new HttpHeaders())) },
        },
        {
          provide: PermissoesService,
          useValue: {
            estado: () => 'carregada',
            temAlguma: (...codigos: string[]) =>
              configurar() ||
              (publicarDaFase() && codigos.includes('selecao:documentos-da-fase:publicar')),
            tem: () => false,
          },
        },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create(`/acompanhamento/processos/${ID}`);
  });

  afterEach(() => vi.restoreAllMocks());

  const responder = async (nome: string, status: string) => {
    TestBed.tick();
    http
      .expectOne(`/api/selecao/processos-seletivos/${ID}`)
      .flush({ id: ID, nome, situacao: { codigo: status.toUpperCase(), rotulo: status } });
    await Promise.resolve();
    harness.detectChanges();
  };
  const texto = () => (harness.routeNativeElement as HTMLElement).textContent ?? '';
  const trilha = () =>
    TestBed.inject(TrilhaContextual)
      .itens()
      ?.map((i) => i.label);

  it('carregando: sem aviso de ausência e com a trilha genérica', () => {
    expect(texto()).toContain('Carregando');
    expect(texto()).not.toContain(AVISO);
    expect(trilha()).toEqual(['Painel de processos', 'Acompanhamento']);
  });

  it('sucesso: nome, trilha completa, as seis abas e o conteúdo dos indicadores no lugar do aviso', async () => {
    await responder('Vestibular', 'publicado');
    expect(texto()).toContain('Vestibular');
    expect(texto()).not.toContain(AVISO);
    expect(harness.routeNativeElement?.querySelector('sel-indicadores-do-processo')).toBeTruthy();
    expect(harness.routeNativeElement?.querySelectorAll('[role="tab"]')).toHaveLength(6);
    expect(trilha()).toEqual(['Painel de processos', 'Vestibular', 'Acompanhamento']);
  });

  it('sucesso: mostra a seção de distribuições depois dos indicadores, na mesma aba', async () => {
    await responder('Vestibular', 'publicado');
    const secoes = Array.from(
      harness.routeNativeElement?.querySelectorAll('[role="tabpanel"] > *') ?? [],
    ).map((elemento) => elemento.tagName.toLowerCase());
    expect(secoes.indexOf('sel-distribuicoes-do-processo')).toBe(
      secoes.indexOf('sel-indicadores-do-processo') + 1,
    );
  });

  it.each([
    ['gera o envio', { gerarEnvioAoInep: true }],
    ['importa o retorno', { importarRetornoDoInep: true }],
  ] as const)(
    'quem %s oferece as notas do ENEM em um clique, sem poder configurar o processo',
    async (_caso, campos) => {
      capacidadesDoTeste.set({ ...SEM_CAPACIDADES, ...campos });
      await responder('Vestibular', 'publicado');

      const links = Array.from(
        (harness.routeNativeElement as HTMLElement).querySelectorAll<HTMLAnchorElement>('a'),
      );
      const notas = links.find((a) => a.textContent?.includes('Notas do ENEM'));
      expect(notas?.getAttribute('href')).toBe(`/processo-seletivo/${ID}/notas-do-enem`);
      expect(texto()).not.toContain('Editar processo');
    },
  );

  it.each([
    ['só consulta o retorno', { consultarRetornoDoInep: true }],
    ['só consulta os envios', { consultarEnviosDoInep: true }],
    ['não é designada', {}],
  ] as const)('quem %s não recebe o atalho das notas do ENEM', async (_caso, campos) => {
    capacidadesDoTeste.set({ ...SEM_CAPACIDADES, ...campos });
    await responder('Vestibular', 'publicado');

    expect(texto()).not.toContain('Notas do ENEM');
  });

  it('oferece o resultado preliminar e a agenda da banca no acompanhamento', async () => {
    const banca = { faseId: FASE, etapaId: ETAPA, bancaId: BANCA_DA_ETAPA, nome: 'Análise' };
    const comSessoes = { ...banca, podeAgendar: true, podeAbrirLinks: false, encerrada: false };
    capacidadesDoTeste.set({ ...SEM_CAPACIDADES, bancasComSessoes: [comSessoes] });
    configurar.set(true);
    await harness.navigateByUrl(`/acompanhamento/processos/${ID}?aba=bancas`);
    TestBed.tick();
    http.expectOne(`/api/selecao/processos-seletivos/${ID}`).flush(processoComBancas());
    await Promise.resolve();
    harness.detectChanges();
    responderAnalises(http);
    await harness.fixture.whenStable();

    const nomes = Array.from((harness.routeNativeElement as HTMLElement).querySelectorAll('a'))
      .filter((link) => link.getAttribute('href')?.endsWith('/sessoes'))
      .map((link) => link.textContent?.trim());
    expect(nomes).toEqual(['Sessões — Análise', 'Sessões da banca Banca de análise documental']);
    const resultado = (harness.routeNativeElement as HTMLElement).querySelector<HTMLAnchorElement>(
      `a[href="/processo-seletivo/${PROCESSO}/resultados-preliminares"]`,
    );
    expect(resultado?.textContent).toContain('Resultado preliminar');
  });

  it('não oferece as notas do ENEM enquanto o processo está em rascunho', async () => {
    capacidadesDoTeste.set({ ...SEM_CAPACIDADES, gerarEnvioAoInep: true });
    await responder('Vestibular', 'rascunho');

    expect(texto()).not.toContain('Notas do ENEM');
  });

  it('quem publica pela fase e atua em banca recebe os dois atalhos na mesma tela', async () => {
    publicarDaFase.set(true);
    capacidadesDoTeste.set({ ...SEM_CAPACIDADES, gerarEnvioAoInep: true });
    await responder('Vestibular', 'publicado');

    expect(texto()).toContain('Publicações');
    expect(texto()).toContain('Notas do ENEM');
    expect(texto()).not.toContain('Editar processo');
  });

  it('quando a leitura das capacidades falha, explica e oferece nova tentativa como apoio da tela', async () => {
    capacidadesDoTeste.set(SEM_CAPACIDADES);
    const servico = TestBed.inject(CapacidadesNaBancaDoProcesso);
    vi.spyOn(servico, 'capacidadesDe').mockReturnValue({ estado: 'indisponivel', mensagem: 'x' });
    const ler = vi
      .spyOn(servico, 'ler')
      .mockResolvedValue({ estado: 'lida', capacidades: SEM_CAPACIDADES });
    await responder('Vestibular', 'publicado');

    const botao = Array.from(
      (harness.routeNativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>('button'),
    ).find((b) => b.textContent?.includes('Não foi possível confirmar o acesso pelas bancas'));
    expect(botao?.textContent).toContain('Tentar de novo');
    ler.mockClear();
    botao?.click();

    expect(ler).toHaveBeenCalledWith(ID, true);
  });

  it('o primeiro item da trilha leva ao painel e os demais não têm ação', async () => {
    await responder('Vestibular', 'publicado');
    const itens = TestBed.inject(TrilhaContextual).itens() ?? [];
    expect(itens.map((item) => item.routerLink)).toEqual(['/dashboard', undefined, undefined]);
  });

  it('sem permissão de configurar não oferece atalhos', async () => {
    await responder('V', 'publicado');
    expect(texto()).not.toContain('Editar processo');
  });

  it('com a permissão, oferece os atalhos conforme o status', async () => {
    configurar.set(true);
    await responder('V', 'rascunho');
    expect(texto()).toContain('Editar processo');
    expect(texto()).not.toContain('Publicações');
  });

  it('quem publica pela fase recebe o atalho das publicações, sem o de editar', async () => {
    publicarDaFase.set(true);
    await responder('V', 'publicado');
    expect(texto()).toContain('Publicações');
    expect(texto()).not.toContain('Editar processo');
  });

  it('trocar de aba mantém a trilha e os atalhos e não consulta nada', async () => {
    configurar.set(true);
    await responder('Vestibular', 'publicado');
    http
      .expectOne(`/api/selecao/processos-seletivos/${ID}/snapshot-vigente`)
      .flush(snapshotDeTeste());
    await harness.fixture.whenStable();
    harness.detectChanges();
    harness.routeNativeElement?.querySelector<HTMLButtonElement>('#processo-aba-notas')?.click();
    harness.detectChanges();
    http.expectNone(() => true);
    expect(texto()).toContain('Publicações');
    expect(trilha()).toEqual(['Painel de processos', 'Vestibular', 'Acompanhamento']);
  });

  it.each([
    ['gerar envio', { gerarEnvioAoInep: true }],
    ['importar retorno', { importarRetornoDoInep: true }],
    ['consultar envios', { consultarEnviosDoInep: true }],
    ['consultar retorno', { consultarRetornoDoInep: true }],
    ['resolver conflito', { resolverConflitoDoInep: true }],
  ] as const)('a aba Notas oferece o destino para quem pode %s', async (_caso, capacidade) => {
    capacidadesDoTeste.set({ ...SEM_CAPACIDADES, ...capacidade });
    vi.spyOn(TestBed.inject(PublicacaoDoProcessoApi), 'obterSnapshotVigente').mockReturnValue(
      of(apiOk(snapshotDeTeste(), 200, new HttpHeaders())),
    );
    await responder('Vestibular', 'publicado');
    await harness.fixture.whenStable();
    harness.detectChanges();
    harness.routeNativeElement?.querySelector<HTMLButtonElement>('#processo-aba-notas')?.click();
    harness.detectChanges();
    const painel = harness.routeNativeElement?.querySelector(
      '[aria-labelledby="processo-aba-notas"]',
    );
    const link = painel?.querySelector<HTMLAnchorElement>(
      `a[href="/processo-seletivo/${ID}/notas-do-enem"]`,
    );
    expect(link?.textContent).toContain('Notas do ENEM');
  });

  it('a aba explica o tratamento das notas quando o acesso está ausente', async () => {
    vi.spyOn(TestBed.inject(PublicacaoDoProcessoApi), 'obterSnapshotVigente').mockReturnValue(
      of(apiOk(snapshotDeTeste(), 200, new HttpHeaders())),
    );
    await responder('Vestibular', 'publicado');
    await harness.fixture.whenStable();
    harness.detectChanges();
    harness.routeNativeElement?.querySelector<HTMLButtonElement>('#processo-aba-notas')?.click();
    harness.detectChanges();
    expect(texto()).toContain('banca de importação');
    expect(
      harness.routeNativeElement?.querySelector(`a[href="/processo-seletivo/${ID}/notas-do-enem"]`),
    ).toBeNull();
  });

  it.each([
    [{ estado: 'lendo' } as const, 'Confirmando acesso às notas'],
    [{ estado: 'recusada' } as const, 'Não foi possível confirmar o acesso às notas'],
    [
      { estado: 'indisponivel', mensagem: 'falha' } as const,
      'Não foi possível confirmar o acesso às notas',
    ],
  ])('informa o estado de confirmação de acesso %o', async (leitura, mensagem) => {
    vi.spyOn(TestBed.inject(CapacidadesNaBancaDoProcesso), 'capacidadesDe').mockReturnValue(
      leitura,
    );
    vi.spyOn(TestBed.inject(PublicacaoDoProcessoApi), 'obterSnapshotVigente').mockReturnValue(
      of(apiOk(snapshotDeTeste(), 200, new HttpHeaders())),
    );
    await responder('Vestibular', 'publicado');
    await harness.fixture.whenStable();
    harness.detectChanges();
    harness.routeNativeElement?.querySelector<HTMLButtonElement>('#processo-aba-notas')?.click();
    harness.detectChanges();
    expect(texto()).toContain(mensagem);
    expect(texto()).not.toContain('banca de importação');
    expect(harness.routeNativeElement?.querySelector(`[conteudoDasNotas] a`)).toBeNull();
  });

  it('mantém a mensagem padrão sem etapa ENEM', async () => {
    vi.spyOn(TestBed.inject(PublicacaoDoProcessoApi), 'obterSnapshotVigente').mockReturnValue(
      of(apiOk(snapshotDeTeste(false), 200, new HttpHeaders())),
    );
    await responder('Vestibular', 'publicado');
    await harness.fixture.whenStable();
    harness.detectChanges();
    expect(texto()).toContain('Não há informações de Notas disponíveis no momento');
  });

  it('rascunho não consulta a configuração publicada nem notas pessoais', async () => {
    await responder('Vestibular', 'rascunho');
    http.expectNone(`/api/selecao/processos-seletivos/${ID}/snapshot-vigente`);
    http.expectNone((pedido) => /edicoes|historico|notas-do-enem/.test(pedido.url));
  });

  it('não consulta notas pessoais durante a leitura e abertura da aba', async () => {
    capacidadesDoTeste.set({ ...SEM_CAPACIDADES, consultarEnviosDoInep: true });
    await responder('Vestibular', 'publicado');
    const snapshot = `/api/selecao/processos-seletivos/${ID}/snapshot-vigente`;
    http.expectOne(snapshot).flush(snapshotDeTeste());
    await harness.fixture.whenStable();
    harness.detectChanges();
    harness.routeNativeElement?.querySelector<HTMLButtonElement>('#processo-aba-notas')?.click();
    harness.detectChanges();
    await harness.fixture.whenStable();
    expect(requisicoes).toContain(snapshot);
    expect(
      requisicoes.filter((url) =>
        /edicoes-do-enem|lotes-de-notas|envios-ao-inep|notas-pessoais|notas-do-enem/.test(url),
      ),
    ).toEqual([]);
  });

  it('limpa a trilha ao sair', async () => {
    await harness.navigateByUrl('/');
    expect(trilha()).toBeUndefined();
  });
});
