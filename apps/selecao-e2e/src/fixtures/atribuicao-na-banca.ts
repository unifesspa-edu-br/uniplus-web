import type {
  BancaDeAvaliacaoDto,
  CadastroDaBancaDto,
  DesignacaoEmExercicioNaBancaDto,
} from '@uniplus/shared-data/selecao';
import type { JsonDaApi } from '@uniplus/shared-e2e';
import { BANCA, ESCOLA_PUBLICA, URL_DA_LISTA, cadastroDaBanca } from './lista-da-banca';

export const BANCA_DE_PRE_ANALISE: JsonDaApi<BancaDeAvaliacaoDto> = {
  ...BANCA,
  nome: 'Banca de pré-análise',
  papel: 'CONFERE_E_PEDE_REENVIO',
};

export const URL_DA_PRE_ANALISE = URL_DA_LISTA.replace(/analise-documental$/, 'pre-analise');

export const FERNANDA: DesignacaoEmExercicioNaBancaDto = {
  designacaoId: '00000000-0000-4000-8000-0000000000e1',
  nome: 'Fernanda Laura Nicole Drumond',
  emAnalise: 2,
};

export const SEM_NOME: DesignacaoEmExercicioNaBancaDto = {
  designacaoId: '00000000-0000-4000-8000-0000000000e2',
  nome: null,
  emAnalise: 0,
};

export const OPCAO_DA_FERNANDA = 'Fernanda Laura Nicole Drumond — 2 cadastros em análise';

const KEVIN = {
  designacaoId: '00000000-0000-4000-8000-0000000000e3',
  nome: 'Kevin Anderson Carvalho',
};

/** Um disponível, um em análise com outra pessoa e um concluído, que não se redistribui. */
export function cadastrosDaPresidencia(): JsonDaApi<CadastroDaBancaDto>[] {
  return [
    cadastroDaBanca(1),
    cadastroDaBanca(2, {
      modalidade: ESCOLA_PUBLICA,
      situacao: 'EM_ANALISE',
      atribuidaA: KEVIN,
    }),
    cadastroDaBanca(3, { situacao: 'CONCLUIDA', atribuidaA: KEVIN }),
  ];
}
