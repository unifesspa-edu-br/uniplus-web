import type {
  BancaDeAvaliacaoDto,
  CadastroDaBancaDto,
  RegrasDaChamadaDto,
} from '@uniplus/shared-data/selecao';
import type { JsonDaApi } from '@uniplus/shared-e2e';

/** A chamada pode vir sem número, para simular uma resposta incompleta. */
export interface ChamadaSimulada {
  readonly id: string;
  readonly numero?: number;
}
export type CadastroSimuladoNaLista = Omit<JsonDaApi<CadastroDaBancaDto>, 'chamada'> & {
  readonly chamada: ChamadaSimulada;
};
export type RegrasSimuladas = Omit<JsonDaApi<RegrasDaChamadaDto>, 'numero' | 'analiseComecaEm'> & {
  readonly numero?: number;
  readonly analiseComecaEm?: string | null;
};

export const PROCESSO = '00000000-0000-4000-8000-0000000000c1';
export const FASE = '00000000-0000-4000-8000-0000000000c2';
export const ETAPA = '00000000-0000-4000-8000-0000000000c3';
export const BANCA_DE_ANALISE = '00000000-0000-4000-8000-0000000000c4';

export const URL_DA_LISTA = `/processo-seletivo/${PROCESSO}/fases/${FASE}/etapas/${ETAPA}/bancas/${BANCA_DE_ANALISE}/analise-documental`;

export const BANCA: JsonDaApi<BancaDeAvaliacaoDto> = {
  faseId: FASE,
  etapaId: ETAPA,
  bancaId: BANCA_DE_ANALISE,
  nome: 'Banca de análise de renda',
  podeConduzir: false,
  papel: 'AVALIA_O_MERITO',
  modoDeDeliberacao: 'ATO_INDIVIDUAL',
};

export const AMPLA = { codigo: 'AC', nome: 'Ampla concorrência' };
export const ESCOLA_PUBLICA = { codigo: 'EP', nome: 'Escola pública' };

export const CHAMADA_1: JsonDaApi<RegrasDaChamadaDto> = {
  id: 'c1',
  numero: 1,
  analiseComecaEm: '2020-01-11',
  permiteAssumir: true,
  limite: 5,
};

export const CHAMADA_2: JsonDaApi<RegrasDaChamadaDto> = { ...CHAMADA_1, id: 'c2', numero: 2 };

export function numeroDaInscricao(numeroDaLinha: number): string {
  return String(2027000000 + numeroDaLinha);
}

export function cadastroDaBanca(
  numeroDaLinha: number,
  parcial: Partial<JsonDaApi<CadastroDaBancaDto>> = {},
): JsonDaApi<CadastroDaBancaDto> {
  return {
    avaliacaoId: `00000000-0000-4000-8000-00000000d0${String(numeroDaLinha).padStart(2, '0')}`,
    numeroInscricao: numeroDaInscricao(numeroDaLinha),
    nome: `Pessoa Candidata ${numeroDaLinha}`,
    modalidade: AMPLA,
    chamada: { id: 'c1', numero: 1 },
    situacao: 'DISPONIVEL',
    atribuidaAMim: false,
    ...parcial,
  };
}

/** Três cadastros que diferem em modalidade, chamada e situação, para os filtros. */
export function cadastrosVariados(): JsonDaApi<CadastroDaBancaDto>[] {
  return [
    cadastroDaBanca(1),
    cadastroDaBanca(2, { modalidade: ESCOLA_PUBLICA, chamada: { id: 'c2', numero: 2 } }),
    cadastroDaBanca(3, { situacao: 'EM_ANALISE', atribuidaAMim: true }),
  ];
}

/** Como a API responde enquanto não lê a convocação: a chamada sem número. */
export function cadastroSemNumeroDaChamada(numeroDaLinha: number): CadastroSimuladoNaLista {
  return { ...cadastroDaBanca(numeroDaLinha), chamada: { id: 'c1' } };
}

/** A resposta em que a API omite os campos informados. */
export function semOsCampos<T extends object, K extends keyof T>(
  objeto: T,
  ...campos: readonly K[]
): Omit<T, K> {
  const mantidos = Object.entries(objeto).filter(([campo]) => !campos.includes(campo as K));
  return Object.fromEntries(mantidos) as Omit<T, K>;
}
