import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { AceitesPendentes, PERMISSAO, PermissoesService } from '@uniplus/shared-auth/bootstrap';
import { PUBLICACOES_BASE_PATH } from '@uniplus/shared-data/publicacoes';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { SELECAO_BASE_PATH } from '@uniplus/shared-data/selecao';

import { CAPACIDADES_DO_TESTE } from '../../../acesso/capacidades-na-banca.testing';
import { EnviosDasBancas } from './envios-das-bancas';
import { BancasDoProcessoComponent } from './bancas-do-processo.component';
import {
  BANCA_DA_ETAPA,
  composicao,
  designacao,
  ETAPA,
  FASE,
  PRESIDENCIA,
  PROCESSO,
  processoComBancas,
  ROTA_DA_BANCA_DA_ETAPA,
  ROTA_DA_BANCA_DA_FASE,
  responderAnalises,
  rotaDasAnalises,
} from './bancas.testing';
import { bancasDoProcessoDeTeste } from './bancas-cadastradas.testing';

const PODE_CONSULTAR = PERMISSAO.selecao.bancasConsultar;

describe('BancasDoProcessoComponent', () => {
  let fixture: ComponentFixture<BancasDoProcessoComponent>;
  let http: HttpTestingController;
  let concedidas: ReturnType<typeof signal<readonly string[]>>;
  let estadoDasPermissoes: ReturnType<typeof signal<string>>;

  const texto = (): string => (fixture.nativeElement as HTMLElement).textContent ?? '';
  const botaoDaBanca = (nome: string): HTMLButtonElement =>
    Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>('button'),
    ).find((botao) => botao.textContent?.trim().startsWith(nome)) as HTMLButtonElement;

  const assentar = async (): Promise<void> => {
    await fixture.whenStable();
    fixture.detectChanges();
  };

  async function montar(
    situacao = 'PUBLICADO',
    processo = processoComBancas(situacao),
  ): Promise<void> {
    fixture = TestBed.createComponent(BancasDoProcessoComponent);
    fixture.componentRef.setInput('processo', processo);
    fixture.detectChanges();
    const vaiLer =
      estadoDasPermissoes() === 'carregada' &&
      concedidas().includes(PODE_CONSULTAR) &&
      situacao !== 'RASCUNHO';
    if (vaiLer) responderAnalises(http);
    await assentar();
  }

  beforeEach(() => {
    concedidas = signal([PODE_CONSULTAR]);
    estadoDasPermissoes = signal('carregada');
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        EnviosDasBancas,
        CAPACIDADES_DO_TESTE,
        provideHttpClient(withInterceptors([apiResultInterceptor, bancasDoProcessoDeTeste])),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: '' },
        { provide: PUBLICACOES_BASE_PATH, useValue: '' },
        {
          provide: AceitesPendentes,
          useValue: { solicitar: () => undefined, aceitesRegistrados: signal(0) },
        },
        {
          provide: PermissoesService,
          useValue: {
            estado: () => estadoDasPermissoes(),
            temAlguma: (...codigos: string[]) => codigos.some((c) => concedidas().includes(c)),
          },
        },
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('mostra as bancas por fase e por etapa, com o nome da fase, e não consulta nenhuma composição antes de abrir', async () => {
    await montar();

    expect(texto()).toContain('Banca de homologação das inscrições — Homologação das inscrições');
    expect(texto()).toContain('Banca de análise documental — Homologação das inscrições');
    expect(texto()).toContain('Julga as categorias de documento: RENDA, ETNICO_RACIAL.');
    expect(texto()).toContain('Unidade responsável: CEPS — Centro de Processos Seletivos');
    http.expectNone(() => true);
  });

  it('oferece «Sessões» só na banca cuja agenda a pessoa pode abrir', async () => {
    await montar();
    const banca = { faseId: FASE, etapaId: ETAPA, bancaId: BANCA_DA_ETAPA, nome: 'Análise' };
    fixture.componentRef.setInput('bancasComSessoes', [
      { ...banca, podeAgendar: true, podeAbrirLinks: false, encerrada: false },
    ]);
    await assentar();

    const links = (fixture.nativeElement as HTMLElement).querySelectorAll('a');
    expect(links).toHaveLength(1);
    expect(links[0].textContent?.trim()).toBe('Sessões da banca Banca de análise documental');
    expect(links[0].getAttribute('href')).toBe(
      `/processo-seletivo/${PROCESSO}/fases/${FASE}/etapas/${ETAPA}/bancas/${BANCA_DA_ETAPA}/sessoes`,
    );
  });

  it.each([false, true])(
    'oferece recursos na banca informada nas capacidades: %s',
    async (individual) => {
      await montar();
      fixture.componentRef.setInput('bancasDeRecurso', [
        {
          faseId: FASE,
          bancaId: BANCA_DA_ETAPA,
          nome: 'Análise',
          podePresidir: false,
          decididoPorUmaPessoa: individual,
        },
      ]);
      await assentar();
      const links = (fixture.nativeElement as HTMLElement).querySelectorAll('a');
      expect(links).toHaveLength(1);
      expect(links[0].getAttribute('href')).toBe(
        `/processo-seletivo/${PROCESSO}/fases/${FASE}/bancas/${BANCA_DA_ETAPA}/recursos`,
      );
    },
  );

  it('diz que o acesso foi negado a quem não pode consultar as bancas, sem consultar nada', async () => {
    concedidas.set([]);
    await montar();

    expect(texto()).toContain('Você não tem permissão para consultar as bancas');
    expect(fixture.nativeElement.querySelector('sel-banca-do-processo')).toBeNull();
  });

  it('espera as permissões carregarem antes de decidir', async () => {
    estadoDasPermissoes.set('carregando');
    await montar();

    expect(texto()).toContain('Verificando o acesso às bancas');
    expect(texto()).not.toContain('Acesso negado');
  });

  it('avisa que o processo em rascunho ainda não tem bancas a montar', async () => {
    await montar('RASCUNHO');

    expect(texto()).toContain('O processo ainda não foi publicado');
  });

  /** Monta a aba e deixa a leitura das análises pendente, para o teste responder como quiser. */
  function montarSemResponder() {
    fixture = TestBed.createComponent(BancasDoProcessoComponent);
    fixture.componentRef.setInput('processo', processoComBancas());
    fixture.detectChanges();
    TestBed.tick();
    return http.expectOne(rotaDasAnalises());
  }

  const recusada = (status: number) => ({
    status,
    statusText: 'recusa',
    headers: { 'content-type': 'application/problem+json' },
  });

  it.each([
    [404, 'Nenhuma banca deste processo é da sua unidade'],
    [403, 'porque tem inscrição nele'],
    [500, 'Não foi possível carregar as bancas'],
  ])('explica a recusa %i da leitura das análises', async (status, esperado) => {
    montarSemResponder().flush({ title: 'Recusado', status }, recusada(status));
    await assentar();

    expect(texto()).toContain(esperado);
    expect(fixture.nativeElement.querySelector('sel-distribuicao-entre-bancas')).toBeNull();
  });

  it('diz que o processo não declara bancas quando a leitura vem vazia', async () => {
    montarSemResponder().flush({ analises: [] });
    await assentar();

    expect(texto()).toContain('Nenhuma banca declarada');
  });

  it('ao abrir a banca da fase, consulta a composição dela e mostra a tabela com cabeçalhos', async () => {
    await montar();

    botaoDaBanca('Banca de homologação das inscrições').click();
    const req = http.expectOne(ROTA_DA_BANCA_DA_FASE + '/composicao');
    req.flush(composicao([designacao({ designacaoId: 'a', nome: 'Betina', ...PRESIDENCIA })]));
    await assentar();

    const cabecalhos = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>('th[scope="col"]'),
    ).map((th) => th.textContent?.trim());
    expect(cabecalhos).toEqual([
      'Nome',
      'Titularidade',
      'Função',
      'Vigência',
      'Situação',
      'Portaria',
    ]);
    expect(texto()).toContain('Betina');
    expect(texto()).toContain('Designada');
    expect(texto()).toContain('Na presidência agora: Betina');
  });

  it('consulta a composição só na primeira vez que a banca é aberta', async () => {
    await montar();

    const botao = botaoDaBanca('Banca de análise documental');
    botao.click();
    http.expectOne(ROTA_DA_BANCA_DA_ETAPA + '/composicao').flush(composicao());
    await assentar();
    botao.click();
    botao.click();
    await assentar();

    http.expectNone(() => true);
    expect(botao.getAttribute('aria-expanded')).toBe('true');
  });

  it('diz o que fazer quando a API recusa por falta de permissão na unidade', async () => {
    await montar();

    botaoDaBanca('Banca de homologação das inscrições').click();
    http.expectOne(ROTA_DA_BANCA_DA_FASE + '/composicao').flush(
      { type: 'about:blank', title: 'Sem permissão', status: 403 },
      {
        status: 403,
        statusText: 'Forbidden',
        headers: { 'content-type': 'application/problem+json' },
      },
    );
    await assentar();

    expect(texto()).toContain('Você não tem permissão para consultar a composição desta banca');
  });

  it('diz que a banca não foi encontrada e oferece nova tentativa na falha de leitura', async () => {
    await montar();

    botaoDaBanca('Banca de análise documental').click();
    http.expectOne(ROTA_DA_BANCA_DA_ETAPA + '/composicao').flush(
      { type: 'about:blank', title: 'Falha', status: 500 },
      {
        status: 500,
        statusText: 'Server Error',
        headers: { 'content-type': 'application/problem+json' },
      },
    );
    await assentar();

    expect(texto()).toContain('Não foi possível carregar a composição');
    const nova = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>('button'),
    ).find((botao) => botao.textContent?.includes('Tentar novamente')) as HTMLButtonElement;
    nova.click();
    http.expectOne(ROTA_DA_BANCA_DA_ETAPA + '/composicao').flush(composicao());
    await assentar();
  });

  it('põe a unidade, as regras e as bancas num só corpo de cada quadro', async () => {
    await montar();

    const raiz = fixture.nativeElement as HTMLElement;
    const quadros = Array.from(raiz.querySelectorAll('section.panel'), (quadro) =>
      Array.from(quadro.children, (parte) => parte.classList[0]).join(),
    );
    expect(quadros.length).toBeGreaterThan(0);
    expect(quadros.every((partes) => partes === 'panel-head,panel-body')).toBe(true);
    expect(raiz.querySelector('.panel-body > .analise__unidade')).toBeTruthy();
    expect(raiz.querySelector('.panel-body > sel-regras-do-edital')).toBeTruthy();
    expect(raiz.querySelector('.panel-body > sel-banca-do-processo')).toBeTruthy();
    expect(raiz.querySelector('.panel-body .panel-body')).toBeNull();
  });

  it('leva aos recursos que aguardam banca no processo, só quem pode indicar', async () => {
    const link = () =>
      (fixture.nativeElement as HTMLElement).querySelectorAll('a[href$="recursos-sem-banca"]');
    await montar();
    expect(link()).toHaveLength(0);

    concedidas.set([PODE_CONSULTAR, PERMISSAO.selecao.bancasIndicar]);
    await assentar();

    expect(Array.from(link(), (item) => item.textContent?.trim())).toEqual([
      'Recursos que aguardam banca',
    ]);
  });

  it.each([
    [[], 0],
    [[PERMISSAO.selecao.bancasIndicar], 0],
    [[PODE_CONSULTAR], 0],
    [[PODE_CONSULTAR, PERMISSAO.selecao.bancasIndicar], 1],
  ])('oferece a entrada conforme as permissões %s', async (permissoes, quantidade) => {
    concedidas.set(permissoes);
    await montar();

    const links = (fixture.nativeElement as HTMLElement).querySelectorAll(
      'a[href$="recursos-sem-banca"]',
    );
    expect(links).toHaveLength(quantidade);
  });

  it('quem só cuida das bancas recebe o processo sem fases e ainda chega aos recursos', async () => {
    concedidas.set([PODE_CONSULTAR, PERMISSAO.selecao.bancasIndicar]);
    await montar('PUBLICADO', { ...processoComBancas(), cronogramaFases: [], etapas: [] });

    const link = (fixture.nativeElement as HTMLElement).querySelector(
      'a[href$="recursos-sem-banca"]',
    );
    expect(link?.textContent?.trim()).toBe('Recursos que aguardam banca');
  });
});
