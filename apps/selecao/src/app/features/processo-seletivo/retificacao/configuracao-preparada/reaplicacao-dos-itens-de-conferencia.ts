import type {
  DocumentoDaConfiguracaoBanca,
  DocumentoDaConfiguracaoItemDeConferencia,
} from '@uniplus/shared-data/selecao';
import { versoesDiferentes } from '../../wizard/shared/comparacao-de-versoes-do-processo';
import { comCampo } from '../../wizard/documento/edicoes/secao-do-documento';
import { conflitoDaBanca } from './conflito-da-banca';
import type { InclusaoEmConflito } from './conflitos-com-edicao';

type Banca = DocumentoDaConfiguracaoBanca;
type Item = DocumentoDaConfiguracaoItemDeConferencia;
type Listas = [readonly Item[], readonly Item[], readonly Item[]];

export function semItensDeConferencia(banca: Banca | undefined): Banca | undefined {
  return banca && comCampo(banca, 'itensDeConferencia', undefined);
}

function unico(lista: readonly Item[], chave: string): Item | undefined {
  const encontrados = lista.filter((item) => item.chave === chave);
  return encontrados.length === 1 ? encontrados[0] : undefined;
}

function diferem(primeiro: Item | undefined, segundo: Item | undefined): boolean {
  const campos = (item: Item | undefined) =>
    item && {
      chave: item.chave,
      texto: item.texto,
      modalidadesDaConvocacao: item.modalidadesDaConvocacao,
    };
  return versoesDiferentes(campos(primeiro), campos(segundo));
}

function escolherItem(
  listas: Listas,
  chave: string,
  conflitos: InclusaoEmConflito[],
): Item | undefined {
  const [antigo, novo, editado] = listas.map((lista) => unico(lista, chave));
  if (!diferem(antigo, editado) || !diferem(novo, editado)) return novo;
  if (!diferem(antigo, novo)) return sobreporItem(novo, editado);
  conflitos.push({
    parte: 'banca',
    chave,
    nome: editado?.texto || antigo?.texto || 'Item de conferência sem nome informado',
  });
  return novo;
}

function sobreporItem(novo: Item | undefined, editado: Item | undefined): Item | undefined {
  return (
    editado &&
    comCampo({ ...novo, ...editado }, 'modalidadesDaConvocacao', editado.modalidadesDaConvocacao)
  );
}

function ordemDasChaves(listas: Listas, conflitos: InclusaoEmConflito[], banca: Banca): string[] {
  const [antiga, nova, editada] = listas.map((lista) => lista.map((item) => item.chave));
  const comuns = antiga.filter((chave) => nova.includes(chave) && editada.includes(chave));
  const ordemNova = nova.filter((chave) => comuns.includes(chave));
  const ordemEditada = editada.filter((chave) => comuns.includes(chave));
  const mudouNova = versoesDiferentes(comuns, ordemNova);
  const mudouEditada = versoesDiferentes(comuns, ordemEditada);
  if (mudouNova && mudouEditada && versoesDiferentes(ordemNova, ordemEditada))
    conflitosDeOrdem(banca, conflitos);
  const ordem = mudouEditada && !mudouNova ? editada : nova;
  return [...new Set([...ordem, ...nova, ...editada, ...antiga])];
}

function conflitosDeOrdem(banca: Banca, conflitos: InclusaoEmConflito[]): void {
  conflitos.push(conflitoDaBanca(banca));
}

export function reaplicarItensDeConferencia(
  bancas: [Banca, Banca, Banca],
  resultado: Banca,
  conflitos: InclusaoEmConflito[],
): Banca {
  const listas = bancas.map((banca) => banca.itensDeConferencia ?? []) as Listas;
  if (!versoesDiferentes(listas[0], listas[2])) return resultado;
  const itens = ordemDasChaves(listas, conflitos, bancas[2]).flatMap((chave) => {
    const item = escolherItem(listas, chave, conflitos);
    return item ? [item] : [];
  });
  const valor = itens.length || bancas[2].itensDeConferencia !== undefined ? itens : undefined;
  return comCampo(resultado, 'itensDeConferencia', valor);
}

type LugarComBancas = { bancas: readonly Banca[]; limpo?: LugarComBancas };

function retirarItens<T extends LugarComBancas>(lugar: T): T {
  const bancas = lugar.bancas.map((banca) => semItensDeConferencia(banca) as Banca);
  const limpo = lugar.limpo && {
    ...lugar.limpo,
    bancas: lugar.limpo.bancas.map((banca) => semItensDeConferencia(banca) as Banca),
  };
  return { ...lugar, bancas, limpo };
}

export function retirarItensDosLugares<T extends LugarComBancas>(lugares: [T, T, T]): [T, T, T] {
  return [retirarItens(lugares[0]), retirarItens(lugares[1]), retirarItens(lugares[2])];
}

export function escolherBancaComItens<T extends LugarComBancas>(
  lugares: [T, T, T],
  chave: string,
  conflitos: InclusaoEmConflito[],
  escolher: (lugares: [T, T, T]) => Banca | undefined,
): Banca | undefined {
  const [antiga, editada, nova] = lugares.map((lugar) =>
    lugar.bancas.find((banca) => banca.chave === chave),
  );
  if (!antiga || !editada || !nova) return escolher(lugares);
  const escolhida = escolher(retirarItensDosLugares(lugares)) ?? nova;
  const resultado = comCampo(escolhida, 'itensDeConferencia', nova.itensDeConferencia);
  return reaplicarItensDeConferencia([antiga, nova, editada], resultado, conflitos);
}
