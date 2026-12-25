import type { ComposicaoDaBancaDto, DesignacaoDaComposicaoDto } from '@uniplus/shared-data/selecao';
import { FuncaoNaBancaCodigo, TitularidadeNaBancaCodigo } from '@uniplus/shared-data/selecao';
import type { UiSelectOption } from '@uniplus/shared-ui/components';

import {
  PESSOA_SEM_NOME,
  designacaoDe,
  estaDesignada,
  integrantesEmOrdem,
} from './situacao-da-composicao';

/**
 * Toda pessoa titular com designação confirmada pode ser substituída. A API confere se a
 * designação está vigente no período, e a recusa dela é mostrada.
 */
export function podeSerSubstituida(designacao: DesignacaoDaComposicaoDto): boolean {
  return (
    estaDesignada(designacao) &&
    designacao.titularidade.codigo === TitularidadeNaBancaCodigo.TITULAR
  );
}

function opcao(designacao: DesignacaoDaComposicaoDto): UiSelectOption {
  const nome = designacao.nome ?? PESSOA_SEM_NOME;
  return {
    value: designacao.designacaoId,
    label: `${nome} (${designacao.funcao.rotulo}, ${designacao.titularidade.rotulo})`,
  };
}

export function opcoesDeQuemSeSubstitui(
  composicao: ComposicaoDaBancaDto,
): readonly UiSelectOption[] {
  return integrantesEmOrdem(composicao).filter(podeSerSubstituida).map(opcao);
}

export function ehPresidencia(composicao: ComposicaoDaBancaDto, designacaoId: string): boolean {
  return designacaoDe(composicao, designacaoId)?.funcao.codigo === FuncaoNaBancaCodigo.PRESIDENCIA;
}

/** A presidência só é substituída pelo vice; os demais titulares, inclusive o vice, por suplente. */
function substitui(
  composicao: ComposicaoDaBancaDto,
  substituidaId: string,
  candidata: DesignacaoDaComposicaoDto,
): boolean {
  const { titularidade, funcao } = candidata;
  return ehPresidencia(composicao, substituidaId)
    ? titularidade.codigo === TitularidadeNaBancaCodigo.TITULAR &&
        funcao.codigo === FuncaoNaBancaCodigo.VICE_PRESIDENCIA
    : titularidade.codigo === TitularidadeNaBancaCodigo.SUPLENTE &&
        funcao.codigo === FuncaoNaBancaCodigo.INTEGRANTE;
}

function escolhida(
  composicao: ComposicaoDaBancaDto,
  substituidaId: string,
): DesignacaoDaComposicaoDto | undefined {
  const designacao = designacaoDe(composicao, substituidaId);
  return designacao !== undefined && podeSerSubstituida(designacao) ? designacao : undefined;
}

/** Quem pode substituir a pessoa escolhida; sem escolha, ninguém. */
export function opcoesDeQuemSubstitui(
  composicao: ComposicaoDaBancaDto,
  substituidaId: string,
): readonly UiSelectOption[] {
  if (escolhida(composicao, substituidaId) === undefined) return [];
  return integrantesEmOrdem(composicao)
    .filter((item) => estaDesignada(item) && substitui(composicao, substituidaId, item))
    .map(opcao);
}

/** Por que não há quem escolher para substituir; vazio quando há. */
export function dicaSemQuemSubstitua(
  composicao: ComposicaoDaBancaDto,
  substituidaId: string,
): string {
  if (escolhida(composicao, substituidaId) === undefined) {
    return 'Escolha primeiro quem será substituído.';
  }
  if (opcoesDeQuemSubstitui(composicao, substituidaId).length > 0) return '';
  return ehPresidencia(composicao, substituidaId)
    ? 'A banca não tem vice com designação confirmada.'
    : 'A banca não tem suplente com designação confirmada. Marque a opção de escolher na portaria.';
}

/** As pessoas da portaria que já estão na composição, com designação não revogada. */
export function pessoasNaComposicao({ designacoes }: ComposicaoDaBancaDto): readonly string[] {
  return designacoes
    .filter(({ revogadaEm }) => revogadaEm === null)
    .flatMap(({ pessoaDaPortariaId }) => (pessoaDaPortariaId ? [pessoaDaPortariaId] : []));
}
