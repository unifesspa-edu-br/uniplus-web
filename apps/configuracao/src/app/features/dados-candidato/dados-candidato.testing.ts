import { provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  HttpTestingController,
  TestRequest,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ApplicationRef, signal, type WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { PermissoesService } from '@uniplus/shared-auth/bootstrap';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { NotificationService } from '@uniplus/shared-core/notifications';
import {
  CONFIGURACAO_BASE_PATH,
  TipoDoDadoCodigo,
  type DadoCandidatoDto,
  type DadoCandidatoView,
} from '@uniplus/shared-data/configuracao';
import { expect, vi } from 'vitest';
import { EdicaoDoDado } from './edicao-do-dado';
import { EdicaoDosDados } from './edicao-dos-dados';
import {
  FASES_DA_API,
  corRaca,
  emManutencao,
  noCatalogo,
  trabalha,
} from './dados-candidato.fixtures';
import { DadosCandidatoPage } from './dados-candidato.page';
import { DadosCandidatoStore } from './dados-candidato.store';
import { atenderVocabulariosDoDado } from './vocabularios-do-dado.testing';

const BASE = 'http://localhost:5000';
export const LISTA = `${BASE}/api/configuracao/admin/dados-candidato`;
export const CATALOGO = `${BASE}/api/configuracao/dados-candidato`;
export const TIPOS_DO_DADO = `${BASE}/api/configuracao/vocabularios/tipos-do-dado`;
export const FASES = `${BASE}/api/configuracao/tipos-de-fase`;
export const PROTECAO = `${BASE}/api/configuracao/admin/protecao-do-catalogo`;
export const TITULO_DA_LISTA = 'cfg-dados-list-title';
export const PERMISSAO_DE_MANTER = 'configuracao:dados-candidato:manter';
export const PERMISSAO_DE_CONSULTAR = 'configuracao:dados-candidato:consultar';

export const problema = (status: number, corpo: object = {}) =>
  [
    JSON.stringify({ type: 'about:blank', title: 'Falha', status, ...corpo }),
    { status, statusText: 'Erro', headers: { 'content-type': 'application/problem+json' } },
  ] as const;

export const recusaDeCampo = (field: string, message: string, code = 'x') =>
  problema(422, {
    code: 'uniplus.validation_failed',
    title: 'Requisição inválida',
    errors: [{ field, code, message }],
  });

export const sucesso = () => [null, { status: 204, statusText: 'No Content' }] as const;
export const criado = (id = 'novo-id') => [id, { status: 201, statusText: 'Created' }] as const;

export const urlDoDado = (dado: DadoCandidatoDto): string => `${LISTA}/${dado.id}`;

export interface OpcoesDaPagina {
  readonly concedidas?: readonly string[];
  readonly pendencias?: readonly unknown[];
}

/** O dublê das permissões, que a diretiva consulta por uma ou por qualquer de várias. */
function permissoesConcedidas(concedidas: () => readonly string[]) {
  const tem = (codigo: string) => concedidas().includes(codigo);
  return { tem, temAlguma: (...codigos: string[]) => codigos.some(tem) };
}

function configurarModulo(concedidas: () => readonly string[]): void {
  TestBed.configureTestingModule({
    imports: [DadosCandidatoPage],
    providers: [
      provideHttpClient(withInterceptors([apiResultInterceptor])),
      provideHttpClientTesting(),
      provideRouter([]),
      { provide: CONFIGURACAO_BASE_PATH, useValue: BASE },
      { provide: PermissoesService, useValue: permissoesConcedidas(concedidas) },
    ],
  });
}

/** A página montada, e as ferramentas para conduzi-la como a pessoa faz. */
export class PaginaDosDados {
  readonly fixture: ComponentFixture<DadosCandidatoPage> =
    TestBed.createComponent(DadosCandidatoPage);
  readonly http = TestBed.inject(HttpTestingController);
  private readonly app = TestBed.inject(ApplicationRef);
  private readonly injetor = this.fixture.debugElement.injector;
  readonly edicao = this.injetor.get(EdicaoDosDados);
  readonly editor = this.injetor.get(EdicaoDoDado);
  readonly store = this.injetor.get(DadosCandidatoStore);
  private readonly notificacoes = TestBed.inject(NotificationService);
  readonly sucessos = vi.spyOn(this.notificacoes, 'success');
  readonly erros = vi.spyOn(this.notificacoes, 'errorFromProblem');
  readonly informacoes = vi.spyOn(this.notificacoes, 'info');

  constructor(readonly permissoes: WritableSignal<readonly string[]>) {}

  readonly propagar = async (): Promise<void> => {
    await Promise.resolve();
    this.app.tick();
    this.fixture.detectChanges();
  };
  readonly raiz = (): HTMLElement => this.fixture.nativeElement as HTMLElement;
  readonly elemento = <T extends HTMLElement>(seletor: string): T => {
    const encontrado = this.raiz().querySelector<T>(seletor);
    expect(encontrado, seletor).not.toBeNull();
    return encontrado as T;
  };
  readonly existe = (seletor: string): boolean => this.raiz().querySelector(seletor) !== null;
  readonly texto = (seletor?: string): string =>
    ((seletor ? this.elemento(seletor) : this.raiz()).textContent ?? '').replace(/\s+/gu, ' ');
  readonly pelaEtiqueta = (nome: string): HTMLButtonElement =>
    this.elemento(`button[aria-label="${nome}"]`);
  readonly botaoPeloTexto = (
    rotulo: string,
    dentro: ParentNode = this.raiz(),
  ): HTMLButtonElement | undefined =>
    [...dentro.querySelectorAll<HTMLButtonElement>('button')].find(
      (b) => b.textContent?.replace(/\s+/gu, ' ').trim() === rotulo,
    );
  readonly acionar = async (botao: HTMLElement): Promise<void> => {
    botao.focus();
    botao.click();
    await this.propagar();
  };
  /** A releitura da lista que a escrita pede; a ausência dela é falha do teste, não indiferença. */
  readonly pedidoDaLista = (): TestRequest =>
    this.http.expectOne((r) => r.url === LISTA && r.method === 'GET');
  readonly atenderPendencias = (itensPendentes: readonly unknown[] = []): void => {
    for (const req of this.http.match((r) => r.url === PROTECAO)) {
      if (!req.cancelled) req.flush(itensPendentes);
    }
  };
  readonly recarregarCom = async (
    lista: readonly DadoCandidatoDto[],
    pendentes: readonly unknown[] = [],
  ): Promise<void> => {
    await this.propagar();
    this.pedidoDaLista().flush(lista.map(emManutencao));
    this.atenderPendencias(pendentes);
    await this.propagar();
  };
  readonly digitar = (seletor: string, valor: string): void => {
    const campo = this.elemento<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>(
      seletor,
    );
    campo.value = valor;
    campo.dispatchEvent(new Event(campo instanceof HTMLSelectElement ? 'change' : 'input'));
  };
  readonly submeter = (seletor: string): void => {
    this.elemento<HTMLFormElement>(seletor).dispatchEvent(
      new Event('submit', { cancelable: true }),
    );
  };
  readonly atenderTiposDoDado = (): void => {
    for (const req of this.http.match((r) => r.url === TIPOS_DO_DADO)) {
      if (!req.cancelled)
        req.flush([
          { codigo: TipoDoDadoCodigo.SIM_OU_NAO, rotulo: 'Sim ou não' },
          { codigo: TipoDoDadoCodigo.OPCAO, rotulo: 'Opção' },
          { codigo: TipoDoDadoCodigo.TEXTO, rotulo: 'Texto' },
        ]);
    }
  };
  readonly atenderApoios = (catalogo: readonly DadoCandidatoView[] = []): void => {
    this.atenderTiposDoDado();
    atenderVocabulariosDoDado(this.http);
    for (const req of this.http.match((r) => r.url === CATALOGO && r.method === 'GET')) {
      if (!req.cancelled) req.flush(catalogo.map(noCatalogo));
    }
    for (const req of this.http.match((r) => r.url === FASES && r.method === 'GET')) {
      if (!req.cancelled) req.flush(FASES_DA_API);
    }
  };
  readonly titulo = (): HTMLElement => this.elemento(`#${TITULO_DA_LISTA}`);
  readonly novo = (): HTMLButtonElement => this.elemento('#cfg-dados-novo');
  readonly editar = (f: DadoCandidatoDto = trabalha) =>
    this.pelaEtiqueta(`Editar o dado ${f.codigo}`);
  readonly desativar = (f: DadoCandidatoDto = trabalha) =>
    this.pelaEtiqueta(`Desativar o dado ${f.codigo}`);
  readonly reativar = (f: DadoCandidatoDto = trabalha) =>
    this.pelaEtiqueta(`Reativar o dado ${f.codigo}`);
  readonly nomeDaLinha = (f: DadoCandidatoDto = trabalha) =>
    this.pelaEtiqueta(`Ver o detalhe de ${f.descritivo.nome}`);
  readonly drawerDoDado = (): HTMLDialogElement =>
    this.elemento('dialog[aria-label="Dado do candidato"]');
  readonly detalhe = (): HTMLDialogElement =>
    this.elemento('dialog[aria-label="Detalhe do dado do candidato"]');
  readonly statusDaPagina = (): string =>
    this.elemento(':scope > span.sr-only[role="status"]').textContent ?? '';

  /** Carrega a lista e a situação da proteção, como a página faz ao abrir. */
  async carregar(
    itens: readonly DadoCandidatoDto[],
    pendencias: readonly unknown[],
  ): Promise<void> {
    this.fixture.detectChanges();
    this.pedidoDaLista().flush(itens.map(emManutencao));
    this.atenderPendencias(pendencias);
    atenderVocabulariosDoDado(this.http);
    await this.propagar();
  }

  /** Clica de verdade em "Editar" da linha e entrega o dado, o catálogo e as fases que a edição lê. */
  async abrirEdicao(
    dado: DadoCandidatoDto = trabalha,
    carregado: DadoCandidatoDto = dado,
    catalogo: readonly DadoCandidatoView[] = [],
  ): Promise<void> {
    await this.acionar(this.editar(dado));
    this.http.expectOne(urlDoDado(dado)).flush(emManutencao(carregado));
    await this.propagar();
    this.atenderApoios(catalogo);
    await this.propagar();
  }

  /** Clica de verdade em "Novo dado"; as fases chegam logo em seguida. */
  async abrirCriacao(): Promise<void> {
    await this.acionar(this.novo());
    this.atenderApoios();
    await this.propagar();
  }

  /** Entrega a recarga do dado aberto, que segue a toda escrita da edição; a cópia faz o sinal mudar, como o JSON novo da API. */
  async recarregarODado(dado: DadoCandidatoDto, comLista = true): Promise<void> {
    await this.propagar();
    this.http.expectOne(urlDoDado(dado)).flush(emManutencao(structuredClone(dado)));
    this.atenderPendencias();
    if (comLista) this.pedidoDaLista().flush([emManutencao(dado)]);
    else this.http.expectNone((r) => r.url === LISTA && r.method === 'GET');
    await this.propagar();
    this.atenderPendencias();
    await this.propagar();
  }
}

/** A página montada com a lista já carregada. */
export async function montarPagina(
  itens: readonly DadoCandidatoDto[] = [trabalha, corRaca],
  opcoes: OpcoesDaPagina = {},
): Promise<PaginaDosDados> {
  const concedidas = signal<readonly string[]>(opcoes.concedidas ?? [PERMISSAO_DE_MANTER]);
  configurarModulo(concedidas);
  const pagina = new PaginaDosDados(concedidas);
  await pagina.carregar(itens, opcoes.pendencias ?? []);
  return pagina;
}

export type Pagina = PaginaDosDados;

/**
 * Compila a página uma vez, antes dos testes do arquivo. Assim, o primeiro teste
 * não paga sozinho a compilação de toda a árvore de componentes.
 */
export async function compilarPaginaUmaVez(): Promise<void> {
  configurarModulo(() => [PERMISSAO_DE_MANTER]);
  await TestBed.compileComponents();
  TestBed.createComponent(DadosCandidatoPage).destroy();
  TestBed.resetTestingModule();
}
