import type { ComposicaoDaBancaDto, DesignacaoDaComposicaoDto } from '@uniplus/shared-data/selecao';
import { FuncaoNaBancaCodigo, TitularidadeNaBancaCodigo } from '@uniplus/shared-data/selecao';
import type { UiSelectOption } from '@uniplus/shared-ui/components';

import { PESSOA_SEM_NOME, estaDesignada, integrantesEmOrdem } from './situacao-da-composicao';

function designadas(composicao: ComposicaoDaBancaDto): readonly DesignacaoDaComposicaoDto[] {
  return integrantesEmOrdem(composicao).filter(estaDesignada);
}

function opcao(designacao: DesignacaoDaComposicaoDto): UiSelectOption {
  const nome = designacao.nome ?? PESSOA_SEM_NOME;
  return {
    value: designacao.designacaoId,
    label: `${nome} (${designacao.funcao.rotulo}, ${designacao.titularidade.rotulo})`,
  };
}

/**
 * Quem pode ser substituído: a presidência titular com designação confirmada. A API confere se a
 * designação está vigente no período, e a recusa dela é mostrada.
 */
export function opcoesDeQuemSeSubstitui(
  composicao: ComposicaoDaBancaDto,
): readonly UiSelectOption[] {
  return designadas(composicao)
    .filter(
      (item) =>
        item.funcao.codigo === FuncaoNaBancaCodigo.PRESIDENCIA &&
        item.titularidade.codigo === TitularidadeNaBancaCodigo.TITULAR,
    )
    .map(opcao);
}

/**
 * Quem pode substituir: a vice-presidência e as pessoas suplentes com designação confirmada. A
 * API decide qual delas serve ao pedido, e a recusa dela é mostrada.
 */
export function opcoesDeQuemSubstitui(composicao: ComposicaoDaBancaDto): readonly UiSelectOption[] {
  return designadas(composicao)
    .filter(
      (item) =>
        item.funcao.codigo === FuncaoNaBancaCodigo.VICE_PRESIDENCIA ||
        item.titularidade.codigo === TitularidadeNaBancaCodigo.SUPLENTE,
    )
    .map(opcao);
}
