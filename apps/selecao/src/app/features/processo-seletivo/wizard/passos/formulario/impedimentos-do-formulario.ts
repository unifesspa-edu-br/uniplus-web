import { todosOsCampos, type ConteudoDoFormulario } from '@uniplus/shared-inscricao/formulario';
import type { Impedimento, ItemDoFormulario } from '@uniplus/shared-inscricao/formulario';

/** O impedimento com a condição e a mensagem que o pedido exige. */
export interface ImpedimentoCompleto<O> {
  readonly quando: NonNullable<Impedimento<O>['quando']>;
  readonly mensagem: string;
}

/**
 * O impedimento pronto para o pedido, ou `null` quando ainda falta a condição ou a mensagem:
 * o pedido não aceita nenhuma das duas vazias, e a tela não inventa o que a pessoa não escreveu.
 */
export function impedimentoCompleto<O>(impedimento: Impedimento<O>): ImpedimentoCompleto<O> | null {
  const { quando, mensagem } = impedimento;
  if (quando == null || quando.length === 0) return null;
  if (mensagem == null || mensagem.trim() === '') return null;
  return { quando, mensagem };
}

/** Os campos do formulário com o impedimento ligado e sem a condição ou sem a mensagem. */
export function camposComImpedimentoIncompleto(
  conteudo: ConteudoDoFormulario,
): readonly ItemDoFormulario[] {
  return todosOsCampos(conteudo).filter((campo) => {
    const impedimento = campo.regras.impedimento;
    return impedimento != null && impedimentoCompleto(impedimento) === null;
  });
}
