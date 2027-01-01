import { PesoPorAreaComponent } from './peso-por-area.component';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { signal, type Type } from '@angular/core';
import { PermissoesService } from '@uniplus/shared-auth/bootstrap';
import { AppConfigService, type AppConfig } from '@uniplus/shared-data/config';
import { CONFIGURACAO_BASE_PATH, PesosEnemApi } from '@uniplus/shared-data/configuracao';
import {
  SELECAO_BASE_PATH,
  SituacaoDoProcessoSeletivoCodigo,
  type ProcessoSeletivoDto,
} from '@uniplus/shared-data/selecao';
import { vi } from 'vitest';

import { ProcessoSeletivoStore } from '../../processo-seletivo.store';
import { CadastroInicial } from '../../shared/cadastro-inicial.service';
import { GravacaoDoProcesso } from '../../shared/gravacao/gravacao-do-processo';
import { ReleituraDoSnapshot } from '../../shared/releitura-do-snapshot.service';
import { GravacaoDaClassificacao } from '../classificacao/gravacao-da-classificacao.service';
import { LeituraDoCadastroDePesos } from '../classificacao/leitura-do-cadastro-de-pesos.service';
import { CatalogosDeClassificacao } from '../classificacao/catalogos-de-classificacao.service';

export const BASE = 'http://localhost:5000';
export const RESOLUCAO = 'Resolução nº 966/2026/Consepe';
export const OUTRA_RESOLUCAO = 'Resolução nº 12/2020/Consepe';
export const ROTA_PESOS = '/api/configuracao/pesos-area-enem';
export const ROTA_AREAS = '/api/configuracao/pesos-area-enem/areas';

/**
 * Linhas do cadastro de Peso por Área. As áreas têm códigos que nenhuma constante da tela
 * conhece: se a tela mostrar "Área de teste A", mostrou o que a API devolveu.
 */
export function linha(
  resolucao: string,
  grupo: { codigo: string; rotulo: string },
  areas: unknown[],
) {
  return {
    id: `${resolucao}-${grupo.codigo}`,
    resolucao,
    grupoCurso: grupo,
    areas,
    baseLegal: `${resolucao} – Anexo I`,
    criadoEm: '2026-09-01T00:00:00Z',
  };
}

export const TECNOLOGICA = { codigo: 'TECNOLOGICA', rotulo: 'Tecnológica' };
export const SAUDE = { codigo: 'SAUDE_E_BIOLOGICAS', rotulo: 'Saúde e Biológicas' };

export const PESOS = [
  linha(RESOLUCAO, TECNOLOGICA, [
    { codigo: 'AREA_TESTE_A', rotulo: 'Área de teste A', peso: 2, corte: 400 },
    { codigo: 'AREA_TESTE_B', rotulo: 'Área de teste B', peso: 1.5, corte: null },
  ]),
  linha(RESOLUCAO, SAUDE, [
    { codigo: 'AREA_TESTE_A', rotulo: 'Área de teste A', peso: 3, corte: null },
    { codigo: 'AREA_TESTE_B', rotulo: 'Área de teste B', peso: 1, corte: null },
  ]),
  linha(OUTRA_RESOLUCAO, TECNOLOGICA, [
    { codigo: 'AREA_TESTE_A', rotulo: 'Área de teste A', peso: 1, corte: null },
  ]),
];

export const ERRO_500 = {
  corpo: { type: 'about:blank', title: 'Erro interno.', status: 500, code: 'x', traceId: 't' },
  opcoes: { status: 500, statusText: 'Internal Server Error' },
};

export const SELETOR_RESOLUCAO = '#f-resolucao-peso-area';

export interface Montagem {
  readonly fixture: ComponentFixture<unknown>;
  readonly store: ProcessoSeletivoStore;
  readonly controller: HttpTestingController;
  readonly el: HTMLElement;
}

export interface MontagemDe<T> extends Montagem {
  readonly componente: T;
}

let controllerAtual: HttpTestingController | null = null;

/** Permissões de quem opera o wizard; o link do cadastro depende delas. */
export const concedidas = signal<readonly string[]>(['configuracao:pesos-area-enem:manter']);

/** A releitura do detalhe que o botão do aviso aciona; cada teste decide o que ela faz. */
export const releitura = {
  reler: vi.fn(async (): Promise<'lida' | 'falhou' | 'superada'> => 'lida'),
  mensagemDaFalha: signal<string | null>('Erro interno.'),
  reset: () => releitura.reler.mockReset(),
};

export interface OpcoesDaMontagem {
  readonly config?: AppConfig;
  readonly pesosApi?: unknown;
  readonly antesDeMontar?: (store: ProcessoSeletivoStore) => void;
  /** O passo é quem acompanha o cadastro e carrega os catálogos; a seção sozinha não os pede. */
  readonly comoSecao?: boolean;
}

const PROVEDORES_DA_MONTAGEM = [
  ProcessoSeletivoStore,
  CadastroInicial,
  GravacaoDoProcesso,
  CatalogosDeClassificacao,
  GravacaoDaClassificacao,
  LeituraDoCadastroDePesos,
  provideHttpClient(withInterceptors([apiResultInterceptor])),
  provideHttpClientTesting(),
  {
    provide: PermissoesService,
    useValue: { tem: (codigo: string) => concedidas().includes(codigo) },
  },
  { provide: ReleituraDoSnapshot, useValue: releitura },
  { provide: SELECAO_BASE_PATH, useValue: BASE },
  { provide: CONFIGURACAO_BASE_PATH, useValue: BASE },
];

async function configurarMontagem<T>(tipo: Type<T>, opcoes: OpcoesDaMontagem): Promise<void> {
  const pesos = opcoes.pesosApi ? [{ provide: PesosEnemApi, useValue: opcoes.pesosApi }] : [];
  await TestBed.configureTestingModule({
    imports: [tipo],
    providers: [...PROVEDORES_DA_MONTAGEM, ...pesos],
  }).compileComponents();
}

function carregarAsRegras({ formula, eliminacao, fada, desempate }: CatalogosDeClassificacao) {
  [formula, eliminacao, fada, desempate].forEach((regras) => regras.carregar());
}

function prepararMontagem(opcoes: OpcoesDaMontagem): ProcessoSeletivoStore {
  if (opcoes.config) TestBed.inject(AppConfigService).load(opcoes.config);
  const store = TestBed.inject(ProcessoSeletivoStore);
  opcoes.antesDeMontar?.(store);
  if (opcoes.comoSecao) {
    TestBed.inject(LeituraDoCadastroDePesos).iniciarLeitura();
    carregarAsRegras(TestBed.inject(CatalogosDeClassificacao));
  }

  return store;
}

export async function montar<T>(
  tipo: Type<T>,
  opcoes: OpcoesDaMontagem = {},
): Promise<MontagemDe<T>> {
  await configurarMontagem(tipo, opcoes);
  const store = prepararMontagem(opcoes);
  const fixture = TestBed.createComponent(tipo);
  const controller = TestBed.inject(HttpTestingController);
  controllerAtual = controller;
  iniciarComponente(fixture, controller);
  return montagemDoComponente(fixture, store, controller);
}

function montagemDoComponente<T>(
  fixture: ComponentFixture<T>,
  store: ProcessoSeletivoStore,
  controller: HttpTestingController,
): MontagemDe<T> {
  return {
    fixture,
    componente: fixture.componentInstance,
    store,
    controller,
    el: fixture.nativeElement as HTMLElement,
  };
}

function iniciarComponente<T>(
  fixture: ComponentFixture<T>,
  controller: HttpTestingController,
): void {
  fixture.detectChanges();
  controller.match((r) => r.url.includes('/regras-catalogo')).forEach((r) => r.flush([]));
  fixture.detectChanges();
}

/** Depois de cada teste: devolve as permissões ao padrão e confere que nenhum pedido sobrou. */
export function encerrarMontagem(): void {
  concedidas.set(['configuracao:pesos-area-enem:manter']);
  releitura.reset();
  // Solta a referência antes de conferir: uma falha aqui não pode vazar para o teste seguinte.
  const controller = controllerAtual;
  controllerAtual = null;
  controller?.verify();
}

export function pedidosDoCadastro(m: Montagem) {
  return m.controller.match((r) => r.url.endsWith(ROTA_PESOS));
}

/** Responde a leitura do cadastro que está pendente — e só uma deve estar. */
export function responderPesos(m: Montagem, corpo: readonly object[] = PESOS): void {
  m.controller.expectOne((r) => r.url.endsWith(ROTA_PESOS)).flush([...corpo]);
  responderAreas(m);
}

/** A lista oficial é lida uma vez só: responde se ela estiver pendente. */
export function responderAreas(m: Montagem): void {
  m.controller
    .match((r) => r.url.endsWith(ROTA_AREAS))
    .forEach((r) => r.flush([...AREAS_DO_CADASTRO]));
  m.fixture.detectChanges();
}

export function falharPesos(m: Montagem): void {
  m.controller.expectOne((r) => r.url.endsWith(ROTA_PESOS)).flush(ERRO_500.corpo, ERRO_500.opcoes);
  m.controller
    .match((r) => r.url.endsWith(ROTA_AREAS))
    .forEach((r) => r.flush([...AREAS_DO_CADASTRO]));
  m.fixture.detectChanges();
}

/** Classificação baseada em ENEM com a média ponderada local — o caso que exige a resolução. */
export function marcarEnemComMediaPonderada(m: Montagem): void {
  rascunhoComResolucao('')(m.store);
  m.fixture.detectChanges();
}

export function escolherNoSeletor(m: Montagem, valor: string): void {
  const select = seletor(m);
  select.value = valor;
  select.dispatchEvent(new Event('change'));
  m.fixture.detectChanges();
}

export function seletor(m: Montagem): HTMLSelectElement {
  const select = m.el.querySelector<HTMLSelectElement>(SELETOR_RESOLUCAO);
  if (select === null) throw new Error('seletor da resolução ausente');
  return select;
}

export function botao(m: Montagem, rotulo: string): HTMLButtonElement | undefined {
  return Array.from(m.el.querySelectorAll('button') as NodeListOf<HTMLButtonElement>).find((b) =>
    texto(b).includes(rotulo),
  );
}

/** A resolução que a consulta lê, sob o rótulo do campo. */
export function resolucaoEmConsulta(m: Montagem): string | undefined {
  return Array.from(m.el.querySelectorAll('dl'))
    .find((par) => texto(par.querySelector('dt')) === 'Resolução de Peso por Área')
    ?.querySelector('dd')
    ?.textContent?.trim();
}

export function texto(el: Element | null): string {
  return (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
}

/** Rascunho já com ENEM, média ponderada e a resolução — como fica depois de reabrir o processo. */
export function rascunhoComResolucao(resolucao: string) {
  return (store: ProcessoSeletivoStore) =>
    store.patchObjectSection('classificacao', {
      regraCalculoCodigo: 'FORMULA_MEDIA_PONDERADA',
      regraCalculoVersao: '1.0',
      baseadoEmEnem: true,
      resolucaoPesoAreaEnem: resolucao,
    });
}

/** O processo gravou `resolucao` com este quadro — a cópia congelada que o detalhe devolve. */
export function processoGravadoCom(
  resolucao: string,
  quadro: unknown[],
  status: SituacaoDoProcessoSeletivoCodigo = SituacaoDoProcessoSeletivoCodigo.RASCUNHO,
) {
  return (store: ProcessoSeletivoStore) => {
    rascunhoComResolucao(resolucao)(store);
    const classificacao = { resolucaoPesoAreaEnem: resolucao, quadroPesoAreaEnem: quadro };
    store.remoteSnapshot.set(detalheComClassificacao(status, classificacao));
    store.classificacao.registrarLida(
      classificacao as unknown as ProcessoSeletivoDto['classificacao'],
    );
  };
}

function detalheComClassificacao(
  status: SituacaoDoProcessoSeletivoCodigo,
  classificacao: object,
): ProcessoSeletivoDto {
  return { situacao: { codigo: status, rotulo: status }, classificacao } as ProcessoSeletivoDto;
}

/** As cinco áreas, na ordem oficial do cadastro — a Redação primeiro. */
export const AREAS_OFICIAIS = [
  { codigo: 'REDACAO', rotulo: 'Redação', peso: 2, corte: 400 },
  { codigo: 'CIENCIAS_DA_NATUREZA', rotulo: 'Ciências da Natureza', peso: 1.5, corte: null },
  { codigo: 'CIENCIAS_HUMANAS', rotulo: 'Ciências Humanas', peso: 2.5, corte: null },
  { codigo: 'LINGUAGENS', rotulo: 'Linguagens', peso: 2.5, corte: null },
  { codigo: 'MATEMATICA', rotulo: 'Matemática', peso: 1.5, corte: null },
];

/** As mesmas áreas na ordem em que a cópia congelada chega: por código. */
export const AREAS_POR_CODIGO = [...AREAS_OFICIAIS].sort((a, b) => (a.codigo < b.codigo ? -1 : 1));

export const ROTULOS_OFICIAIS = AREAS_OFICIAIS.map((area) => area.rotulo);

/** A lista única que `GET …/pesos-area-enem/areas` publica — a ordem de qualquer quadro. */
export const AREAS_DO_CADASTRO = [
  ...AREAS_OFICIAIS.map(({ codigo, rotulo }) => ({ codigo, rotulo })),
  { codigo: 'AREA_TESTE_A', rotulo: 'Área de teste A' },
  { codigo: 'AREA_TESTE_B', rotulo: 'Área de teste B' },
];

export const QUADRO_CONGELADO = [
  {
    grupoAreaEnem: TECNOLOGICA,
    baseLegal: `${RESOLUCAO} – Anexo I (congelada)`,
    areas: [{ codigo: 'AREA_TESTE_A', rotulo: 'Área de teste A', peso: 9, corte: 700 }],
  },
];

/** O catálogo que a seção lê, para conferir a leitura do cadastro. */
export function catalogos(): CatalogosDeClassificacao {
  return TestBed.inject(CatalogosDeClassificacao);
}

/** Monta só a seção, como o passo a usa: ele é quem acompanha o cadastro e carrega os catálogos. */
export async function montarSecao(
  opcoes: Omit<OpcoesDaMontagem, 'comoSecao'> = {},
): Promise<MontagemDe<PesoPorAreaComponent>> {
  return montar(PesoPorAreaComponent, { ...opcoes, comoSecao: true });
}
