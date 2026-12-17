import {
  EstadoDaDesignacaoNaBancaCodigo,
  FuncaoNaBancaCodigo,
  TitularidadeNaBancaCodigo,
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
    cronogramaFases: [faseComBanca()],
    etapas: [etapaComBanca()],
  } as unknown as ProcessoSeletivoDto;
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
