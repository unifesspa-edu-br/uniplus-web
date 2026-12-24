import { FundamentoIsencao, SentidoDoMotivoCodigo } from '@uniplus/shared-data/selecao';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  HttpTestingController,
  TestRequest,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ApplicationRef, Signal, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { PERMISSAO, PermissoesService } from '@uniplus/shared-auth/bootstrap';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { NotificationService } from '@uniplus/shared-core/notifications';
import { CONFIGURACAO_BASE_PATH } from '@uniplus/shared-data/configuracao';
import {
  MotivoDeDecisaoDto,
  SELECAO_BASE_PATH,
  TipoMotivoDeDecisaoCodigo,
} from '@uniplus/shared-data/selecao';
import { vi } from 'vitest';
import { EdicaoDosMotivosDeDecisao } from './edicao-dos-motivos-de-decisao';
import { MotivosDeDecisaoPage } from './motivos-de-decisao.page';
import { MotivosDeDecisaoStore } from './motivos-de-decisao.store';

export const BASE = 'http://localhost:5000';
export const LISTA = `${BASE}/api/selecao/motivos-de-decisao`;
export const ESCRITA = `${BASE}/api/selecao/admin/motivos-de-decisao`;
export const FUNDAMENTOS = `${BASE}/api/selecao/fundamentos-isencao`;
export const SUBCLASSIFICACOES = `${BASE}/api/selecao/vocabularios/subclassificacoes-analise-documental`;
export const SUBCLASSIFICACOES_DA_API = [
  {
    codigo: 'SEM_ENVIO',
    rotulo: 'Falta de envio dos documentos',
  },
];
export const PERMISSAO_DE_MANTER = PERMISSAO.selecao.motivosDeDecisaoManter;

export const isencao: MotivoDeDecisaoDto = {
  id: '01960000-0000-7000-0000-0000000000a1',
  tipo: { codigo: TipoMotivoDeDecisaoCodigo.ISENCAO_DA_TAXA, rotulo: 'Isenção da taxa' },
  codigo: 'RENDA_ACIMA_DO_LIMITE',
  descricao: 'A renda familiar informada supera o limite do fundamento.',
  subclassificacao: FundamentoIsencao.CARENCIA_SOCIOECONOMICA,
  sentido: { codigo: SentidoDoMotivoCodigo.DESFAVORAVEL, rotulo: 'Sentido de teste desfavorável' },
  ativo: true,
  _links: {},
};

export const desativado: MotivoDeDecisaoDto = {
  ...isencao,
  id: '01960000-0000-7000-0000-0000000000a2',
  codigo: 'DOCUMENTO_ILEGIVEL',
  descricao: 'O documento enviado não pôde ser lido.',
  sentido: { codigo: SentidoDoMotivoCodigo.FAVORAVEL, rotulo: 'Sentido de teste favorável' },
  ativo: false,
};

const TIPOS_DA_API = [
  { codigo: TipoMotivoDeDecisaoCodigo.ISENCAO_DA_TAXA, rotulo: 'Isenção da taxa' },
  {
    codigo: TipoMotivoDeDecisaoCodigo.HOMOLOGACAO_DAS_INSCRICOES,
    rotulo: 'Homologação das inscrições',
  },
  { codigo: TipoMotivoDeDecisaoCodigo.ANALISE_DOCUMENTAL, rotulo: 'Análise documental' },
  { codigo: TipoMotivoDeDecisaoCodigo.HETEROIDENTIFICACAO, rotulo: 'Heteroidentificação' },
  {
    codigo: TipoMotivoDeDecisaoCodigo.AVALIACAO_BIOPSICOSSOCIAL,
    rotulo: 'Avaliação biopsicossocial',
  },
  { codigo: TipoMotivoDeDecisaoCodigo.CLASSIFICACAO, rotulo: 'Classificação' },
  { codigo: TipoMotivoDeDecisaoCodigo.GABARITO_DA_PROVA, rotulo: 'Gabarito da prova' },
  { codigo: TipoMotivoDeDecisaoCodigo.NOTA_DA_ETAPA, rotulo: 'Nota da etapa' },
];

export const FUNDAMENTOS_DA_API = [
  {
    codigo: FundamentoIsencao.CARENCIA_SOCIOECONOMICA,
    nome: 'Baixa renda',
    descricao: 'Renda familiar baixa.',
  },
  {
    codigo: FundamentoIsencao.DOACAO_MEDULA_OSSEA,
    nome: 'Doador de medula',
    descricao: 'Doador cadastrado.',
  },
];

export const problema = (status: number, corpo: object) =>
  [
    JSON.stringify({ type: 'about:blank', title: 'Falha', status, ...corpo }),
    { status, statusText: 'Erro', headers: { 'content-type': 'application/problem+json' } },
  ] as const;

export interface OpcoesDaPagina {
  readonly concedidas?: readonly string[];
  /** Deixa as leituras dos dois vocabulários sem resposta, para o teste responder. */
  readonly semSubclassificacoes?: boolean;
}

function configurarTestBed(concedidas: Signal<readonly string[]>): void {
  TestBed.configureTestingModule({
    imports: [MotivosDeDecisaoPage],
    providers: [
      provideHttpClient(withInterceptors([apiResultInterceptor])),
      provideHttpClientTesting(),
      provideRouter([]),
      { provide: SELECAO_BASE_PATH, useValue: BASE },
      { provide: CONFIGURACAO_BASE_PATH, useValue: BASE },
      { provide: PermissoesService, useValue: { tem: (c: string) => concedidas().includes(c) } },
    ],
  });
}

function elementoDe<T extends HTMLElement>(
  fixture: ComponentFixture<MotivosDeDecisaoPage>,
  seletor: string,
): T {
  const encontrado = (fixture.nativeElement as HTMLElement).querySelector<T>(seletor);
  expect(encontrado, seletor).not.toBeNull();
  return encontrado as T;
}

function consultasDaTela(fixture: ComponentFixture<MotivosDeDecisaoPage>) {
  const raiz = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const elemento = <T extends HTMLElement>(seletor: string): T => elementoDe<T>(fixture, seletor);
  return {
    raiz,
    elemento,
    texto: (seletor?: string): string =>
      ((seletor ? elemento(seletor) : raiz()).textContent ?? '').replace(/\s+/gu, ' '),
    existe: (seletor: string): boolean => raiz().querySelector(seletor) !== null,
    pelaEtiqueta: (nome: string) => elemento<HTMLButtonElement>(`button[aria-label="${nome}"]`),
  };
}

function ferramentasDaTela(fixture: ComponentFixture<MotivosDeDecisaoPage>) {
  const app = TestBed.inject(ApplicationRef);
  const propagar = async (): Promise<void> => {
    await Promise.resolve();
    app.tick();
    fixture.detectChanges();
  };
  return { propagar, ...consultasDaTela(fixture) };
}

function parametrosDaLeitura(req: TestRequest): Record<string, string | null> {
  const { params } = req.request;
  return {
    tipo: params.get('tipo'),
    apenasAtivos: params.get('apenasAtivos'),
    limit: params.get('limit'),
    cursor: params.get('cursor'),
    ...(params.has('subclassificacao') ? { subclassificacao: params.get('subclassificacao') } : {}),
  };
}

function leitorDaLista(http: HttpTestingController, propagar: () => Promise<void>) {
  return async (
    dados: readonly MotivoDeDecisaoDto[],
    conferir?: (params: Record<string, string | null>) => void,
  ): Promise<void> => {
    const req = http.expectOne((r) => r.url === LISTA && r.method === 'GET');
    conferir?.(parametrosDaLeitura(req));
    req.flush(dados);
    await propagar();
  };
}

function servicosDaPagina(fixture: ComponentFixture<MotivosDeDecisaoPage>) {
  const injetor = fixture.debugElement.injector;
  const notificacoes = TestBed.inject(NotificationService);
  return {
    edicao: injetor.get(EdicaoDosMotivosDeDecisao),
    store: injetor.get(MotivosDeDecisaoStore),
    sucessos: vi.spyOn(notificacoes, 'success'),
    erros: vi.spyOn(notificacoes, 'errorFromProblem'),
  };
}

async function carregarPagina(
  fixture: ComponentFixture<MotivosDeDecisaoPage>,
  tela: ReturnType<typeof ferramentasDaTela>,
  lerLista: ReturnType<typeof leitorDaLista>,
  itens: readonly MotivoDeDecisaoDto[],
): Promise<void> {
  fixture.detectChanges();
  TestBed.inject(HttpTestingController)
    .expectOne(`${BASE}/api/configuracao/vocabularios/tipos-de-decisao`)
    .flush(TIPOS_DA_API);
  await tela.propagar();
  await lerLista(itens);
}

async function responderSubclassificacoes(
  tela: ReturnType<typeof ferramentasDaTela>,
): Promise<void> {
  const http = TestBed.inject(HttpTestingController);
  http.expectOne(FUNDAMENTOS).flush(FUNDAMENTOS_DA_API);
  http.expectOne(SUBCLASSIFICACOES).flush(SUBCLASSIFICACOES_DA_API);
  await tela.propagar();
}

/** A página montada com a lista do tipo inicial já carregada, e as ferramentas para conduzi-la. */
export async function montarPagina(
  itens: readonly MotivoDeDecisaoDto[] = [isencao],
  opcoes: OpcoesDaPagina = {},
) {
  const concedidas = signal<readonly string[]>(opcoes.concedidas ?? [PERMISSAO_DE_MANTER]);
  configurarTestBed(concedidas);
  const fixture = TestBed.createComponent(MotivosDeDecisaoPage);
  const http = TestBed.inject(HttpTestingController);
  const tela = ferramentasDaTela(fixture);
  const lerLista = leitorDaLista(http, tela.propagar);
  const servicos = servicosDaPagina(fixture);
  await carregarPagina(fixture, tela, lerLista, itens);
  if (!opcoes.semSubclassificacoes) await responderSubclassificacoes(tela);
  return { ...tela, ...servicos, fixture, http, concedidas, lerLista };
}

export type Pagina = Awaited<ReturnType<typeof montarPagina>>;

export async function montarPaginaParaIsencao(
  itens: readonly MotivoDeDecisaoDto[] = [isencao],
  opcoes: OpcoesDaPagina = {},
) {
  const pagina = await montarPagina(itens, opcoes);
  pagina.store.escolherTipo(TipoMotivoDeDecisaoCodigo.ISENCAO_DA_TAXA);
  await pagina.propagar();
  await pagina.lerLista(itens);
  return pagina;
}
