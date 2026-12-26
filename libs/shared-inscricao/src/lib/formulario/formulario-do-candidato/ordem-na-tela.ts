import type { DestinoDaRecusa, ErroDoServidor } from './formulario-do-candidato.model';

interface ComOrdem {
  readonly dadoCodigo: string;
  readonly ordem: number;
}

interface GrupoComOrdem {
  readonly codigo: string;
  readonly ordem: number;
  readonly subitens: readonly ComOrdem[];
}

/** O que a ordem da tela lê do formulário: os códigos e a ordem configurada de cada um. */
export interface FormularioComOrdem {
  readonly coleta: {
    readonly itens: readonly ComOrdem[];
    readonly grupos: readonly GrupoComOrdem[];
  };
}

/** As ocorrências de cada grupo, na ordem em que a tela as mostra. */
export type OcorrenciasNaOrdem = Readonly<
  Record<string, readonly { readonly id: string }[] | null>
>;

/**
 * Onde a recusa de pergunta ou de grupo aparece na tela; nula para as demais. A ordem configurada é
 * uma só para perguntas e grupos, e a API a repete entre as seções; dentro do grupo valem a posição
 * da ocorrência na lista e a ordem do subitem. Vale para o formulário publicado, o único que recebe
 * recusas: nele toda pergunta está numa seção.
 */
export function posicaoNaTela(
  { coleta }: FormularioComOrdem,
  { campo, destino }: Pick<ErroDoServidor, 'campo' | 'destino'>,
  ocorrencias: OcorrenciasNaOrdem,
): readonly number[] | null {
  const [codigo] = campo.replace(/^grupos\./, '').split(/[.[]/);
  const pergunta = coleta.itens.find((item) => item.dadoCodigo === codigo);
  if (pergunta) return [pergunta.ordem];
  const grupo = coleta.grupos.find((item) => item.codigo === codigo);
  if (!grupo) return null;
  return [grupo.ordem, ...posicaoNoGrupo(grupo, destino, ocorrencias[grupo.codigo] ?? [])];
}

/** A ocorrência e o subitem; a recusa da ocorrência inteira vem antes dos subitens dela. */
function posicaoNoGrupo(
  grupo: GrupoComOrdem,
  destino: DestinoDaRecusa,
  ocorrencias: readonly { readonly id: string }[],
): number[] {
  if (destino.tipo !== 'ocorrencia' && destino.tipo !== 'campo-da-ocorrencia') return [];
  const posicao = ocorrencias.findIndex((ocorrencia) => ocorrencia.id === destino.identificador);
  if (destino.tipo === 'ocorrencia') return [posicao];
  const subitem = grupo.subitens.find((item) => item.dadoCodigo === destino.dado);
  return subitem ? [posicao, subitem.ordem] : [posicao];
}

/** Compara posição a posição; a que termina antes, como a do grupo inteiro, vem primeiro. */
export function compararPosicoes(uma: readonly number[], outra: readonly number[]): number {
  const diferente = uma.findIndex((valor, i) => valor !== outra[i]);
  if (diferente < 0 || diferente >= outra.length) return uma.length - outra.length;
  return uma[diferente] - outra[diferente];
}
