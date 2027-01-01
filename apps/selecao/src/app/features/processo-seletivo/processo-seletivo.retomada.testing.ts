import { fornecerVocabulariosDaRegra } from './wizard/shared/deliberacao/vocabularios-da-regra.testing';
import { VocabulariosDaRegra } from './wizard/shared/deliberacao/vocabularios-da-regra.service';
import { EnvironmentProviders, Provider } from '@angular/core';
import { HttpHeaders } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, provideRouter } from '@angular/router';
import { PermissoesService } from '@uniplus/shared-auth/bootstrap';
import { apiOk } from '@uniplus/shared-core/http';
import { TipoProcessoDto, TiposProcessoApi } from '@uniplus/shared-data/configuracao';
import { GeoApi } from '@uniplus/shared-data/geo';
import { UnidadeDto, UnidadesApi } from '@uniplus/shared-data/organizacao';
import {
  DocumentoAPublicarDto,
  ClassificacaoDoProcessoApi,
  CronogramaDoProcessoApi,
  DocumentosEAtosDoProcessoApi,
  FinalidadeDoDocumentoCodigo,
  FormulariosDoProcessoApi,
  FundamentoIsencaoDto,
  ItemConformidadeDto,
  OrigemCandidatosCodigo,
  ProcessoSeletivoDto,
  ProcessosSeletivosApi,
  PublicacaoDoProcessoApi,
  SituacaoDoProcessoSeletivoCodigo,
  VagasDoProcessoApi,
} from '@uniplus/shared-data/selecao';
import { errorResult, mockProblemDetails, okResult } from '@uniplus/shared-testing';
import { BehaviorSubject, NEVER, of } from 'rxjs';
import { vi } from 'vitest';

import { ProcessoSeletivoPage } from './processo-seletivo.page';
import { PROVEDORES_DE_CATALOGO_VAZIO } from './catalogos-vazios-do-assistente.testing';
import { PASSOS } from './wizard/processo-seletivo.data';

export const PROCESSO_ID = '019f41cf-69fd-759a-ac6d-09acabc1b027';
export const OUTRO_ID = '019f41cf-69fd-759a-ac6d-09acabc1b099';
export const TIPO_ORIGEM_ID = '019f41cf-69fd-759a-ac6d-09acabc1b028';
export const UNIDADE_ORIGEM_ID = '019f41cf-69fd-759a-ac6d-09acabc1b029';

/**
 * A primeira montagem da página compila o assistente inteiro, com todos os passos: no runner do
 * CI isso passa dos 5 s padrão, embora o teste em si leve milissegundos.
 */
export const MONTAGEM_LENTA = { timeout: 30_000 };

export type ParamMapDaRota = BehaviorSubject<{ get: (k: string) => string | null }>;

const concedeSoPublicar = (codigo: string): boolean => codigo === 'selecao:processos:publicar';

const respostaVazia = <T>() => of(apiOk<readonly T[]>([], 200, new HttpHeaders()));

const falhaDeCatalogo = { listar: () => of(errorResult(mockProblemDetails({ status: 503 }))) };

/** Os clientes que a retomada não usa mas que o grafo de injeção da página exige. */
const PROVEDORES_SEM_LEITURA: readonly Provider[] = [
  { provide: FormulariosDoProcessoApi, useValue: {} },
  { provide: ClassificacaoDoProcessoApi, useValue: {} },
  { provide: VagasDoProcessoApi, useValue: {} },
  { provide: CronogramaDoProcessoApi, useValue: {} },
];

const UNIDADE_ADMINISTRADORA = {
  origemId: UNIDADE_ORIGEM_ID,
  sigla: 'IGE',
  slug: 'ige',
  nome: 'Instituto de Geociências e Engenharias',
};

const INSTANTES_DO_DOCUMENTO_CONFIRMADO = {
  criadoEm: '2026-08-20T12:00:00Z',
  expiraEm: '2026-08-20T12:15:00Z',
  confirmadoEm: '2026-08-20T12:05:00Z',
};

const TAXA_DE_INSCRICAO = {
  cobra: true,
  valor: 230,
  fundamentos: ['CADASTRO_UNICO', 'DOACAO_MEDULA_OSSEA'].map((codigo) => ({
    codigo,
    rotulo: codigo,
  })),
};

const ORIGEM_INSCRICAO = {
  codigo: OrigemCandidatosCodigo.INSCRICAO_PROPRIA,
  rotulo: 'Inscrição própria',
};

function identificacaoDoDetalhe() {
  return {
    id: PROCESSO_ID,
    nome: 'Vestibular 2026.1',
    tipoProcesso: { origemId: TIPO_ORIGEM_ID, codigo: 'VESTIBULAR', nome: 'Vestibular' },
    situacao: { codigo: SituacaoDoProcessoSeletivoCodigo.RASCUNHO, rotulo: 'Rascunho' },
    origemCandidatos: ORIGEM_INSCRICAO,
    unidadeAdministradora: UNIDADE_ADMINISTRADORA,
    localidade: { codigoIbge: '1504208', nome: 'Marabá', uf: 'PA' },
  };
}

function dimensoesVaziasDoDetalhe() {
  return {
    etapas: [],
    atendimentoEspecializado: null,
    distribuicaoVagas: [],
    fada: null,
    criteriosDesempate: [],
    opcoesDosDados: [],
    classificacao: null,
    cronogramaFases: [],
    documentosExigidos: [],
    regrasDeComprovacao: [],
  };
}

function dimensoesDeFormularioEReferenciaVazias() {
  return { formularios: [], referenciaTemporalDados: null };
}

/**
 * Detalhe oficial mínimo. As dimensões que o wizard ainda não edita entram
 * vazias de propósito — o teste do snapshot remoto confere que elas sobrevivem
 * à projeção, e é isso que o teste protege.
 */
export function detalhe(overrides: Partial<ProcessoSeletivoDto> = {}): ProcessoSeletivoDto {
  return {
    ...identificacaoDoDetalhe(),
    ...dimensoesVaziasDoDetalhe(),
    ...dimensoesDeFormularioEReferenciaVazias(),
    configuracaoTaxaInscricao: TAXA_DE_INSCRICAO,
    ...overrides,
  } as ProcessoSeletivoDto;
}

const FINALIDADE_EDITAL = {
  codigo: FinalidadeDoDocumentoCodigo.DOCUMENTO_DO_EDITAL,
  rotulo: 'Documento do edital',
};
const STATUS_CONFIRMADO = {
  codigo: 'CONFIRMADO' as DocumentoAPublicarDto['status']['codigo'],
  rotulo: 'Confirmado',
};
const SEM_RECUSA = { motivoDaRecusa: null, mensagem: null };
/** O documento do processo como um todo: não é de nenhuma fase. */
const VINCULO_DO_DOCUMENTO = {
  processoSeletivoId: PROCESSO_ID,
  finalidade: FINALIDADE_EDITAL,
  faseId: null,
};

export function documento(overrides: Partial<DocumentoAPublicarDto> = {}): DocumentoAPublicarDto {
  return {
    id: '019f41cf-69fd-759a-ac6d-09acabc1b030',
    ...VINCULO_DO_DOCUMENTO,
    nomeArquivo: 'edital-de-abertura.pdf',
    tipoDeMidia: 'application/pdf',
    status: STATUS_CONFIRMADO,
    tamanhoBytes: 2048,
    hashSha256: 'a'.repeat(64),
    ...SEM_RECUSA,
    ...INSTANTES_DO_DOCUMENTO_CONFIRMADO,
    ...overrides,
  };
}

export interface CenarioOpts {
  readonly id?: string | null;
  readonly obter?: ReturnType<typeof vi.fn>;
  /** O checklist estrutural que o servidor devolve — sem item nenhum por padrão. */
  readonly obterConformidade?: ReturnType<typeof vi.fn>;
  readonly listarDocumentos?: ReturnType<typeof vi.fn>;
  /** Simula catálogo de tipos indisponível. */
  readonly tiposFalham?: boolean;
  /** Simula catálogo de unidades indisponível. */
  readonly unidadesFalham?: boolean;
  /** Permite emitir mudanças de rota durante o teste. */
  readonly paramMap?: ParamMapDaRota;
}

function leiturasDoServidor(opts: CenarioOpts) {
  return {
    obter: opts.obter ?? vi.fn(() => of(okResult(detalhe()))),
    obterConformidade:
      opts.obterConformidade ?? vi.fn(() => of(okResult({ itens: [] as ItemConformidadeDto[] }))),
    definirTaxaInscricao: vi.fn(() => of(okResult(undefined))),
    listarDocumentos: opts.listarDocumentos ?? vi.fn(() => of(okResult([]))),
  };
}

type LeiturasDoServidor = ReturnType<typeof leiturasDoServidor>;

function provedoresDaIdentificacao(opts: CenarioOpts): Provider[] {
  const tipos = { listar: () => respostaVazia<TipoProcessoDto>() };
  const unidades = { listar: () => respostaVazia<UnidadeDto>() };
  return [
    { provide: TiposProcessoApi, useValue: opts.tiposFalham ? falhaDeCatalogo : tipos },
    { provide: UnidadesApi, useValue: opts.unidadesFalham ? falhaDeCatalogo : unidades },
    { provide: GeoApi, useValue: { listarCidades: () => respostaVazia<never>() } },
  ];
}

function provedorDeProcessos(leituras: LeiturasDoServidor): Provider {
  return {
    provide: ProcessosSeletivosApi,
    useValue: {
      obter: leituras.obter,
      listarFundamentosIsencao: () => of(okResult<readonly FundamentoIsencaoDto[]>([])),
      definirTaxaInscricao: leituras.definirTaxaInscricao,
    },
  };
}

function provedorDeDocumentos(leituras: LeiturasDoServidor): Provider {
  return {
    provide: DocumentosEAtosDoProcessoApi,
    useValue: { listarDocumentosAPublicar: leituras.listarDocumentos },
  };
}

function provedorDaPublicacao(leituras: LeiturasDoServidor): Provider {
  return {
    provide: PublicacaoDoProcessoApi,
    useValue: {
      obterConformidade: leituras.obterConformidade,
      // A Revisão de processo publicado lê o ato vigente; estas suítes não exercitam o ato.
      obterSnapshotVigente: () => NEVER,
    },
  };
}

function provedoresDoProcesso(leituras: LeiturasDoServidor): Provider[] {
  return [
    provedorDeProcessos(leituras),
    provedorDeDocumentos(leituras),
    provedorDaPublicacao(leituras),
  ];
}

function provedorDaRota(opts: CenarioOpts): Provider {
  const id = opts.id === undefined ? PROCESSO_ID : opts.id;
  return {
    provide: ActivatedRoute,
    useValue: {
      snapshot: { paramMap: { get: () => id } },
      paramMap: opts.paramMap ?? of({ get: () => id }),
    },
  };
}

function provedoresDoModulo(
  opts: CenarioOpts,
  leituras: LeiturasDoServidor,
): (Provider | EnvironmentProviders)[] {
  return [
    fornecerVocabulariosDaRegra(),
    { provide: PermissoesService, useValue: { tem: concedeSoPublicar } },
    provideRouter([]),
    ...provedoresDaIdentificacao(opts),
    ...PROVEDORES_DE_CATALOGO_VAZIO,
    ...provedoresDoProcesso(leituras),
    ...PROVEDORES_SEM_LEITURA,
    provedorDaRota(opts),
  ];
}

function configurarModulo(opts: CenarioOpts, leituras: LeiturasDoServidor): void {
  TestBed.configureTestingModule({
    imports: [ProcessoSeletivoPage],
    providers: provedoresDoModulo(opts, leituras),
  });
  TestBed.overrideComponent(ProcessoSeletivoPage, {
    remove: { providers: [VocabulariosDaRegra] },
  });
}

// O roteador do TestBed não conhece as rotas reais; navegar de verdade rejeitaria com NG04002.
// Os testes que verificam a troca de endereço leem este espião.
function espiarNavegacao() {
  return vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
}

function abrirPagina(leituras: LeiturasDoServidor) {
  const navigate = espiarNavegacao();
  const fixture = TestBed.createComponent(ProcessoSeletivoPage);
  fixture.detectChanges();
  return {
    fixture,
    ...leituras,
    navigate,
    componente: fixture.componentInstance,
    // O store é provido pela própria página, não pelo injector do TestBed.
    store: fixture.componentInstance.store,
    host: fixture.nativeElement as HTMLElement,
  };
}

export function montar(opts: CenarioOpts = {}) {
  const leituras = leiturasDoServidor(opts);
  configurarModulo(opts, leituras);
  return abrirPagina(leituras);
}

export const propagar = async (): Promise<void> => {
  // Uma volta por await encadeado de `retomar`: o detalhe, os documentos do edital, o rascunho
  // da publicação e o checklist que dá o estado do stepper. Sobra de volta não atrapalha quem
  // precisa de menos.
  for (let volta = 0; volta < 8; volta += 1) await Promise.resolve();
};

export function item(codigo: string, dimensao: string, ok: boolean): ItemConformidadeDto {
  return { codigo, dimensao, mensagem: codigo, ok };
}

export function indiceDoPasso(rotulo: string): number {
  return PASSOS.findIndex((passo) => passo.rotulo === rotulo);
}
