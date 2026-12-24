import { rotuloDoSentido } from '@uniplus/shared-data/selecao';

import type { MotivoOferecido } from './grupos-de-motivos';

/** O nome que o vocabulário dá à subclassificação do motivo, pelo tipo de decisão dele. */
export type NomeDaSubclassificacao = (tipoDeDecisaoCodigo: string, codigo: string) => string;

/** O que a tela diz do motivo além da descrição: o sentido, a subclassificação e se está desativado. */
export function detalheDoMotivo(motivo: MotivoOferecido, nome: NomeDaSubclassificacao): string {
  return [
    motivo.sentido === null ? null : rotuloDoSentido(motivo.sentido),
    motivo.subclassificacao === null
      ? null
      : nome(motivo.tipoDeDecisaoCodigo, motivo.subclassificacao),
    motivo.desativado ? 'desativado no cadastro' : null,
  ]
    .filter((parte) => parte !== null)
    .join(' · ');
}

/** O motivo como a consulta o lê: a descrição e, entre parênteses, o detalhe. */
export function textoDoMotivoLido(motivo: MotivoOferecido, nome: NomeDaSubclassificacao): string {
  const detalhe = detalheDoMotivo(motivo, nome);
  return detalhe === '' ? motivo.descricao : `${motivo.descricao} (${detalhe})`;
}
