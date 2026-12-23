import type { DocumentoDaConfiguracaoRegraDeComprovacao } from '@uniplus/shared-data/selecao';
import { conteudoComparavel } from './mesmo-conteudo';
import { ordemQueMuda } from './ordem-no-resumo';
import type { Comparacao } from './situacao-no-arquivo';

const REGRAS = 'documentosExigidos.regrasDeComprovacao';

export interface RegraDescrita {
  /** Só com o que se pode editar. */
  readonly regra: DocumentoDaConfiguracaoRegraDeComprovacao;
  /** O que a tela escreve da regra. Regras diferentes podem ter a mesma descrição. */
  readonly descricao: string;
  /** O que a regra reúne. */
  readonly itens: readonly RegraDescrita[];
}

interface Par<T> {
  readonly antes: T;
  readonly depois: T;
}

interface RegrasComparadas<T> {
  readonly incluidas: readonly T[];
  readonly retiradas: readonly T[];
  readonly alteradas: readonly Par<T>[];
  readonly comparacao: Comparacao<T>;
}

/**
 * A regra não tem chave. A que continua igual é reconhecida pelo conteúdo inteiro; entre as que
 * sobram, a mesma descrição dos dois lados é uma regra que mudou por dentro. Cada uma tem um só par.
 */
export function compararRegras<T extends RegraDescrita>(
  antes: readonly T[],
  depois: readonly T[],
): RegrasComparadas<T> {
  const iguais = emPares(antes, depois, ({ regra }) => conteudoComparavel(regra, REGRAS));
  const [saem, entram] = semPar(antes, depois, iguais);
  const alteradas = emPares(saem, entram, ({ descricao }) => descricao);
  const [retiradas, incluidas] = semPar(saem, entram, alteradas);
  const chaves = new Map<T, string>(retiradas.map((regra) => [regra, 'retirada']));
  [...iguais, ...alteradas].forEach((par, numero) => {
    chaves.set(par.antes, `par ${numero}`).set(par.depois, `par ${numero}`);
  });
  const chave = (regra: T) => chaves.get(regra) ?? 'incluída';
  return { incluidas, retiradas, alteradas, comparacao: { antes, depois, chave } };
}

/** Se muda a ordem do que a regra reúne, nela ou em uma das regras que ela contém. */
export function mudaAOrdemDosItens({ antes, depois }: Par<RegraDescrita>): boolean {
  const { comparacao, alteradas } = compararRegras(antes.itens, depois.itens);
  const ordem = ordemQueMuda(comparacao, ({ descricao }) => descricao);
  return ordem !== undefined || alteradas.some(mudaAOrdemDosItens);
}

function emPares<T>(
  antes: readonly T[],
  depois: readonly T[],
  chave: (item: T) => string,
): Par<T>[] {
  const restantes = antes.map((item) => ({ item, chave: chave(item) }));
  return depois.flatMap((item) => {
    const procurada = chave(item);
    const posicao = restantes.findIndex((outro) => outro.chave === procurada);
    return posicao < 0 ? [] : [{ antes: restantes.splice(posicao, 1)[0].item, depois: item }];
  });
}

function semPar<T>(
  antes: readonly T[],
  depois: readonly T[],
  pares: readonly Par<T>[],
): [T[], T[]] {
  const comPar = new Set(pares.flatMap((par) => [par.antes, par.depois]));
  const sobram = (itens: readonly T[]) => itens.filter((item) => !comPar.has(item));
  return [sobram(antes), sobram(depois)];
}
