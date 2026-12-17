import type { CampoDaBanca } from '../../wizard/shared/deliberacao/recusas-da-regra';
import type { RecusaOrdenada } from '../../wizard/shared/recusas/ordem-das-recusas';
import { segmentosDoPonteiro } from '../../wizard/documento/ponteiro/segmentos-do-ponteiro';
import { tamanhoDoPrefixoDaBanca } from './recusas-das-bancas-no-documento';

export const CAMPOS_DE_DELIBERACAO = [
  'modo',
  'suplentes',
  'quorum',
  'criterio',
  'desempate',
  'encerramento',
  'semUnanimidade',
] as const satisfies readonly CampoDaBanca[];

type CampoDeDeliberacao = (typeof CAMPOS_DE_DELIBERACAO)[number];

export type DestinoDoCampoDaBanca =
  | 'tipo'
  | 'forma'
  | 'liberacao'
  | 'limite'
  | 'atribuicao'
  | 'composicao'
  | 'modalidades'
  | 'consequencia'
  | 'banca'
  | `deliberacao-${CampoDeDeliberacao}`;

/** Caminho da recusa relativo à banca, preservando os segmentos devolvidos pela API. */
export function campoRelativoDaBanca(ponteiro: string): string[] {
  const leitura = segmentosDoPonteiro(ponteiro);
  if (!leitura.lido) return [];
  const tamanho = tamanhoDoPrefixoDaBanca(leitura.segmentos);
  return tamanho ? leitura.segmentos.slice(tamanho) : [];
}

const destinosDiretos: Readonly<Record<string, DestinoDoCampoDaBanca>> = {
  tipoBancaCodigo: 'tipo',
  tipoBancaId: 'tipo',
  formaDaSessao: 'forma',
  limiteDeCadastrosPorAvaliador: 'limite',
  formaDeAtribuicaoAosAvaliadores: 'atribuicao',
  modalidadesDaConvocacao: 'modalidades',
  consequenciaDaAusencia: 'consequencia',
};

export function destinoDoCampoDaBanca(caminho: readonly string[]): DestinoDoCampoDaBanca {
  const [campo, subcampo] = caminho;
  if (campo && destinosDiretos[campo]) return destinosDiretos[campo];
  if (campo === 'declaracaoDeParticipacao' && subcampo === 'liberacao') return 'liberacao';
  if (campo !== 'regraDeDeliberacao') return 'banca';
  if (subcampo === 'faixaDeIntegrantes' || subcampo === 'integrantes') return 'composicao';
  const controle = CAMPOS_DE_DELIBERACAO.find((item) => item === subcampo);
  return controle ? `deliberacao-${controle}` : 'banca';
}

export function destinoDaRecusa(campo: string): DestinoDoCampoDaBanca {
  return destinoDoCampoDaBanca(campoRelativoDaBanca(campo));
}

export function recusasDoDestino(
  recusas: readonly RecusaOrdenada[],
  destino: DestinoDoCampoDaBanca,
): readonly RecusaOrdenada[] {
  return recusas.filter((recusa) => destinoDaRecusa(recusa.campo) === destino);
}
