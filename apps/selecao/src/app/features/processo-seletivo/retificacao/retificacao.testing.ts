import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { PermissoesService } from '@uniplus/shared-auth/bootstrap';
import {
  CONFIGURACAO_BASE_PATH,
  TiposDeFaseApi,
  PrecedenciasFaseApi,
} from '@uniplus/shared-data/configuracao';
import { UnidadesApi } from '@uniplus/shared-data/organizacao';
import { PUBLICACOES_BASE_PATH, TiposAtoApi } from '@uniplus/shared-data/publicacoes';
import {
  DocumentosEAtosDoProcessoApi,
  PublicacaoDoProcessoApi,
} from '@uniplus/shared-data/selecao';
import { of } from 'rxjs';
import { RetificacaoDoProcessoPage } from './retificacao-do-processo.page';
import { VocabulariosDaRegra } from '../wizard/shared/deliberacao/vocabularios-da-regra.service';
import { AtoDaRetificacaoEmEdicao } from './ato-da-retificacao-em-edicao';
import { HttpHeaders, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import type { EnvironmentProviders, Provider } from '@angular/core';
import { apiResultInterceptor, apiOk } from '@uniplus/shared-core/http';
import {
  SELECAO_BASE_PATH,
  type DocumentoDaConfiguracao,
  type ProcessoSeletivoDto,
  SituacaoDoProcessoSeletivoCodigo,
} from '@uniplus/shared-data/selecao';

import { previstos } from '../publicacoes/publicacoes-do-processo.page.testing';
import type { VersaoBaseDaRetificacao } from './versao-base-da-retificacao';

export const BASE = 'http://localhost:5000';
export const PROCESSO_ID = '01960000-0000-7000-0000-0000000015a1';
export const OUTRO_PROCESSO_ID = '01960000-0000-7000-0000-0000000015a2';
export const ERRO_503 = { status: 503, statusText: 'Service Unavailable' };

export const rotaDoProcesso = (id: string): string =>
  `${BASE}/api/selecao/processos-seletivos/${id}`;
export const rotaDaConfiguracao = (id: string): string => `${rotaDoProcesso(id)}/configuracao`;

export const provedoresDeLeitura: (Provider | EnvironmentProviders)[] = [
  provideHttpClient(withInterceptors([apiResultInterceptor])),
  provideHttpClientTesting(),
  { provide: SELECAO_BASE_PATH, useValue: BASE },
];

export function documentoDaVersao(nome: string, versao = 3): DocumentoDaConfiguracao {
  return {
    formato: 'uniplus.selecao.configuracao',
    versaoFormato: 1,
    versao,
    identificacao: { nome },
  } as DocumentoDaConfiguracao;
}

export function processoNaSituacao(
  id: string,
  situacao: SituacaoDoProcessoSeletivoCodigo,
  nome = 'Medicina 2027',
): ProcessoSeletivoDto {
  return { id, nome, situacao: { codigo: situacao, rotulo: situacao } } as ProcessoSeletivoDto;
}

export function baseDaRetificacao(nome = 'Medicina 2027', versao = 3): VersaoBaseDaRetificacao {
  const documento = documentoDaVersao(nome, versao);
  return { id: PROCESSO_ID, versao, etag: '"v3"', documento };
}

export function respostaComEtag(documento: DocumentoDaConfiguracao, etag: string | null) {
  const headers = etag === null ? new HttpHeaders() : new HttpHeaders({ ETag: etag });
  return apiOk(documento, 200, headers);
}

export function comEtag(etag: string): { headers: HttpHeaders } {
  return { headers: new HttpHeaders({ ETag: etag }) };
}

/** Cede o event loop para a cadeia de `await` avançar até o desfecho. */
export function tick(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

export function provedoresDaPagina(): (Provider | EnvironmentProviders)[] {
  const headers = new HttpHeaders();
  return [
    ...provedoresDeLeitura,
    { provide: CONFIGURACAO_BASE_PATH, useValue: BASE },
    provideRouter([]),
    { provide: ActivatedRoute, useValue: { paramMap: of(convertToParamMap({ id: PROCESSO_ID })) } },
    { provide: PermissoesService, useValue: { estado: signal('carregada'), tem: () => true } },
    { provide: PUBLICACOES_BASE_PATH, useValue: BASE },
    ...provedoresDeCadastros(headers),
    ...provedoresDePublicacao(headers),
  ];
}

function provedoresDeCadastros(headers: HttpHeaders): Provider[] {
  const vazio = () => of(apiOk([], 200, headers));
  return [
    { provide: TiposAtoApi, useValue: { listar: vazio } },
    { provide: TiposDeFaseApi, useValue: { listar: vazio } },
    { provide: PrecedenciasFaseApi, useValue: { listar: vazio } },
    { provide: UnidadesApi, useValue: { listar: vazio } },
  ];
}

function provedoresDePublicacao(headers: HttpHeaders): Provider[] {
  return [
    {
      provide: PublicacaoDoProcessoApi,
      useValue: { obterSnapshotVigente: () => of(apiOk({ atoId: 'ato' }, 200, headers)) },
    },
    provedorDeDocumentos(headers),
  ];
}

export function consultaDePrevistos(headers: HttpHeaders) {
  return of(apiOk({ ...previstos(), numeroDaVersao: 3 }, 200, headers));
}

function provedorDeDocumentos(headers: HttpHeaders): Provider {
  return {
    provide: DocumentosEAtosDoProcessoApi,
    useValue: {
      obterProdutosPrevistos: () => consultaDePrevistos(headers),
      listarDocumentosAPublicar: () => of(apiOk([], 200, headers)),
      listarAtosDoProcesso: () => of(apiOk([{ id: 'ato', anexos: [] }], 200, headers)),
    },
  };
}

export function semVocabulariosDaRegraNaPaginaDeRetificacao(): void {
  TestBed.overrideComponent(RetificacaoDoProcessoPage, {
    remove: { providers: [VocabulariosDaRegra] },
  });
}

export function montarPagina(provedores: (Provider | EnvironmentProviders)[] = []): void {
  TestBed.configureTestingModule({
    imports: [RetificacaoDoProcessoPage],
    providers: [...provedoresDaPagina(), ...provedores],
  });
}

export function iniciarPagina(preencherPeriodo = true) {
  const pagina = TestBed.createComponent(RetificacaoDoProcessoPage);
  pagina.detectChanges();
  if (preencherPeriodo)
    pagina.debugElement.injector.get(AtoDaRetificacaoEmEdicao).formulario.patchValue({
      periodoInscricaoInicio: { texto: '2027-01-15T10:00', incompleta: false },
      periodoInscricaoFim: { texto: '2027-01-20T10:00', incompleta: false },
    });
  return pagina;
}

export function responderAndamento(
  controller: HttpTestingController,
  id: string,
  versao = 3,
  chaves: readonly string[] = [],
): void {
  const fases = chaves.map((chave) => ({ chave, andamento: { codigo: 'EM_ANDAMENTO' } }));
  controller
    .expectOne(`${rotaDoProcesso(id)}/andamento-fases`)
    .flush({ numeroDaVersao: versao, fases });
}

export function andamentoFicticio(fases: ReadonlyMap<string, string>) {
  return {
    andamentoConhecido: (chave: string) => fases.has(chave),
    faseConcluida: (chave: string) => fases.get(chave) === 'CONCLUIDA',
  };
}

export function responderLeitura(
  controller: HttpTestingController,
  id: string,
  documento: DocumentoDaConfiguracao = documentoDaVersao('Processo', 3),
): void {
  controller
    .expectOne(rotaDoProcesso(id))
    .flush(processoNaSituacao(id, SituacaoDoProcessoSeletivoCodigo.PUBLICADO));
  responderAndamento(controller, id, documento.versao);
  controller.expectOne(rotaDaConfiguracao(id)).flush(documento, comEtag(`"v${documento.versao}"`));
}

export async function responderAnalise(controller: HttpTestingController): Promise<void> {
  const pedidos = controller.match(
    (pedido) => pedido.method === 'POST' && pedido.url.endsWith('/retificacoes/analise'),
  );
  for (const pedido of pedidos) {
    pedido.flush({
      partesAlteradas: [{ codigo: 'datas', nome: 'Datas', ponteiro: '/datas' }],
      errors: [],
    });
  }
  await tick();
}
