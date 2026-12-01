import { valorExibido } from '@uniplus/shared-inscricao/resposta-da-inscricao';
import type { Item as ItemDoAviso } from './tipos-das-edicoes-nao-salvas';

export function exibirValorDoAviso(item: ItemDoAviso | undefined, valor: unknown) {
  const rotulo = (codigo: unknown) =>
    item?.valoresSelecionaveis?.find((v) => v.codigo === codigo)?.descricao ?? codigo;
  const exibicao = Array.isArray(valor) ? valor.map((v) => ({ rotulo: rotulo(v) })) : rotulo(valor);
  const tipo = Array.isArray(valor) ? 'OPCOES' : (item?.apresentacao.tipoDeCampo.codigo ?? '');
  return valorExibido(tipo, exibicao);
}

export function exibirCamposDoGrupo(
  itens: readonly ItemDoAviso[],
  respostas: Record<string, unknown>,
) {
  return itens.map((item) => ({
    rotulo: item.apresentacao.rotulo,
    exibido: exibirValorDoAviso(item, respostas[item.dadoCodigo]),
  }));
}
