import type { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import {
  EstadoDaDesignacaoNaBancaCodigo,
  FuncaoNaBancaCodigo,
  TitularidadeNaBancaCodigo,
  type AnaliseComBancasDoProcessoDto,
  type AnalisesComBancasDoProcessoDto,
  type ComposicaoDaBancaDto,
  type DesignacaoDaComposicaoDto,
  type ProcessoSeletivoDto,
  type SubstituicaoNaBancaDto,
} from '@uniplus/shared-data/selecao';

export const PROCESSO = '01960000-0000-7000-0000-000000000a01';
export const FASE = '01960000-0000-7000-0000-000000000a02';
export const ETAPA = '01960000-0000-7000-0000-000000000a03';
export const BANCA_DA_FASE = '01960000-0000-7000-0000-000000000a04';
export const BANCA_DA_ETAPA = '01960000-0000-7000-0000-000000000a05';

export const ROTA_DA_BANCA_DA_FASE = `/api/selecao/processos-seletivos/${PROCESSO}/fases/${FASE}/bancas/${BANCA_DA_FASE}`;
export const ROTA_DA_BANCA_DA_ETAPA = `/api/selecao/processos-seletivos/${PROCESSO}/fases/${FASE}/etapas/${ETAPA}/bancas/${BANCA_DA_ETAPA}`;

function faseComBanca() {
  return {
    id: FASE,
    codigo: 'HOMOLOGACAO_INSCRICOES',
    tipoFase: { organizadaEmChamadas: false },
    cronograma: { unidadeResponsavel: { sigla: 'CEPS', nome: 'Centro de Processos Seletivos' } },
    bancasRequeridas: [
      {
        id: BANCA_DA_FASE,
        nome: 'Banca de homologação das inscrições',
        candidatosAtendidos: [{ codigo: 'RENDA' }, { codigo: 'ETNICO_RACIAL' }],
      },
    ],
  };
}

function etapaComBanca() {
  return {
    id: ETAPA,
    identificacao: { nome: 'Análise de documentos', faseCodigo: 'HOMOLOGACAO_INSCRICOES' },
    bancas: [{ id: BANCA_DA_ETAPA, nome: 'Banca de análise documental' }],
  };
}

/** Um processo publicado com uma banca na fase de homologação e outra na etapa dela. */
export function processoComBancas(situacao = 'PUBLICADO'): ProcessoSeletivoDto {
  return {
    id: PROCESSO,
    nome: 'Processo de teste',
    situacao: { codigo: situacao, rotulo: situacao },
    distribuicaoVagas: [],
    cronogramaFases: [faseComBanca()],
    etapas: [etapaComBanca()],
  } as unknown as ProcessoSeletivoDto;
}

export function rotaDasAnalises(processoId = PROCESSO): string {
  return `/api/selecao/processos-seletivos/${processoId}/analises-com-bancas`;
}

const ANALISE_DA_FASE: AnaliseComBancasDoProcessoDto = {
  fase: {
    id: FASE,
    codigo: 'HOMOLOGACAO_INSCRICOES',
    nome: 'Homologação das inscrições',
    organizadaEmChamadas: false,
  },
  etapa: null,
  unidade: { sigla: 'CEPS', nome: 'Centro de Processos Seletivos' },
  bancaDeclaradaId: BANCA_DA_FASE,
  rotulo: 'Banca de homologação das inscrições',
  categorias: ['RENDA', 'ETNICO_RACIAL'],
  modalidades: [],
  bancas: [{ bancaId: BANCA_DA_FASE, numero: 1 }],
};

const ANALISE_DA_ETAPA: AnaliseComBancasDoProcessoDto = {
  ...ANALISE_DA_FASE,
  etapa: { id: ETAPA, nome: 'Análise de documentos' },
  bancaDeclaradaId: BANCA_DA_ETAPA,
  rotulo: 'Banca de análise documental',
  categorias: [],
  bancas: [{ bancaId: BANCA_DA_ETAPA, numero: 1 }],
};

/** As análises do mesmo processo: uma banca na fase de homologação e outra na etapa dela. */
export function analisesDoProcesso(): AnalisesComBancasDoProcessoDto {
  return { analises: [ANALISE_DA_FASE, ANALISE_DA_ETAPA] };
}

/**
 * Responde à leitura das análises, que a aba faz assim que pode. Chame antes de esperar a tela
 * assentar: com a leitura pendente ela não assenta.
 */
export function responderAnalises(http: HttpTestingController, processoId = PROCESSO): void {
  TestBed.tick();
  http.expectOne(rotaDasAnalises(processoId)).flush(analisesDoProcesso());
}

const DESIGNACAO_PADRAO: Omit<DesignacaoDaComposicaoDto, 'designacaoId'> = {
  nome: 'Betina Teste',
  titularidade: { codigo: TitularidadeNaBancaCodigo.TITULAR, rotulo: 'Titular' },
  funcao: { codigo: FuncaoNaBancaCodigo.INTEGRANTE, rotulo: 'Integrante' },
  vigenteDe: '2027-01-01T11:00:00Z',
  vigenteAte: null,
  estado: { codigo: EstadoDaDesignacaoNaBancaCodigo.DESIGNADA, rotulo: 'Designada' },
  vigente: true,
  portaria: 'Portaria 12/2027',
  portariaId: null,
  pessoaDaPortariaId: null,
  designadaEm: '2027-01-02T11:00:00Z',
  revogadaEm: null,
};

export function designacao(
  campos: Partial<DesignacaoDaComposicaoDto> & { designacaoId: string },
): DesignacaoDaComposicaoDto {
  return { ...DESIGNACAO_PADRAO, ...campos };
}

export function composicao(
  designacoes: readonly DesignacaoDaComposicaoDto[] = [],
  substituicoes: readonly SubstituicaoNaBancaDto[] = [],
): ComposicaoDaBancaDto {
  return { consultadaEm: '2027-02-05T12:00:00Z', designacoes, substituicoes };
}

export const PRESIDENCIA = {
  funcao: { codigo: FuncaoNaBancaCodigo.PRESIDENCIA, rotulo: 'Presidência' },
} as const;

export const VICE = {
  funcao: { codigo: FuncaoNaBancaCodigo.VICE_PRESIDENCIA, rotulo: 'Vice-presidência' },
} as const;

export const SUPLENTE = {
  titularidade: { codigo: TitularidadeNaBancaCodigo.SUPLENTE, rotulo: 'Suplente' },
} as const;

/** De 08/02 a 10/02 em Belém, período ainda por vir na hora da consulta das composições de teste. */
export const PERIODO_DA_SUBSTITUICAO = {
  iniciadaEm: '2027-02-08T11:00:00Z',
  encerradaEm: '2027-02-10T21:00:00Z',
} as const;

export function substituicao(
  id: string,
  substituidaId: string,
  substitutaId: string,
  periodo: Partial<Pick<SubstituicaoNaBancaDto, 'iniciadaEm' | 'encerradaEm'>> = {},
): SubstituicaoNaBancaDto {
  return {
    id,
    designacaoSubstituidaId: substituidaId,
    designacaoSubstitutaId: substitutaId,
    ...PERIODO_DA_SUBSTITUICAO,
    registradaEm: '2027-01-20T11:00:00Z',
    ...periodo,
  };
}

/** Marlene preside, Diogo é o vice, Renato é integrante e Isabella e Sofia são suplentes. */
export const BANCA_COM_SUPLENTES: readonly DesignacaoDaComposicaoDto[] = [
  designacao({ designacaoId: 'marlene', nome: 'Marlene Teste', ...PRESIDENCIA }),
  designacao({ designacaoId: 'diogo', nome: 'Diogo Teste', ...VICE }),
  designacao({ designacaoId: 'renato', nome: 'Renato Teste' }),
  designacao({ designacaoId: 'isabella', nome: 'Isabella Teste', ...SUPLENTE }),
  designacao({ designacaoId: 'sofia', nome: 'Sofia Teste', ...SUPLENTE }),
];
