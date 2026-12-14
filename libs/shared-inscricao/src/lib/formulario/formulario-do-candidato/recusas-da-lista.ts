import { conteudoIgualSemOrdemDeChaves } from '@uniplus/shared-utils';
import { campoIndexado, erroEm, type ErroDoServidor } from './formulario-do-candidato.model';

function novoIndice(indice: number, antes: readonly unknown[], depois: readonly unknown[]): number {
  if (indice >= antes.length) return -1;
  const valor = antes[indice];
  const ocorrencia = antes
    .slice(0, indice + 1)
    .filter((item) => conteudoIgualSemOrdemDeChaves(item, valor)).length;
  let encontradas = 0;
  return depois.findIndex((item) => {
    if (conteudoIgualSemOrdemDeChaves(item, valor)) encontradas++;
    return encontradas === ocorrencia;
  });
}

export function atualizarRecusasDaLista(
  erros: readonly ErroDoServidor[],
  campo: string,
  antes: unknown,
  depois: unknown,
): readonly ErroDoServidor[] {
  if (conteudoIgualSemOrdemDeChaves(antes, depois)) return erros;
  return erros.flatMap((erro) => atualizarRecusa(erro, campo, antes, depois));
}

function atualizarRecusa(erro: ErroDoServidor, campo: string, antes: unknown, depois: unknown) {
  if (!erroEm(erro, campo)) return [erro];
  if (!campoIndexado(erro.campo, campo) || !Array.isArray(antes) || !Array.isArray(depois))
    return [];
  const indice = Number(erro.campo.slice(campo.length + 1, -1));
  const atual = novoIndice(indice, antes, depois);
  return atual < 0 ? [] : [{ ...erro, campo: `${campo}[${atual}]` }];
}
