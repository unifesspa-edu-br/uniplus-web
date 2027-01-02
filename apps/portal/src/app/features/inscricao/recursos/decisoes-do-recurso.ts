import type {
  DecisaoContestadaDto,
  DecisaoContestavelDto,
  DecisaoPublicadaDto,
} from '@uniplus/shared-data/selecao';
import { conteudoIgualSemOrdemDeChaves } from '@uniplus/shared-utils';

import type { ModoDoRecurso } from './situacao-do-recurso';

/**
 * Se a pessoa pode marcar decisão ainda não contestada. A API aceita decisão nova também na alteração;
 * é aqui, e só aqui, que a tela segue essa regra.
 */
const PODE_MARCAR_DECISAO: Readonly<Record<ModoDoRecurso, boolean>> = {
  apresentar: true,
  alterar: true,
  soLeitura: false,
};

function contem(decisoes: readonly DecisaoContestadaDto[], decisao: DecisaoContestadaDto): boolean {
  return decisoes.some((outra) => conteudoIgualSemOrdemDeChaves(outra, decisao));
}

/** As decisões que o recurso gravado contesta, com o nome de cada uma: não podem ser retiradas. */
export function decisoesJaContestadas(
  contestaveis: readonly DecisaoContestavelDto[],
  contestadas: readonly DecisaoContestadaDto[],
): readonly DecisaoContestavelDto[] {
  return contestaveis.filter(({ decisao }) => contem(contestadas, decisao));
}

/** As decisões que a pessoa pode marcar para contestar neste envio. */
export function decisoesMarcaveis(
  contestaveis: readonly DecisaoContestavelDto[],
  contestadas: readonly DecisaoContestadaDto[],
  modo: ModoDoRecurso,
): readonly DecisaoContestavelDto[] {
  if (!PODE_MARCAR_DECISAO[modo]) return [];
  return contestaveis.filter(({ decisao }) => !contem(contestadas, decisao));
}

/**
 * A decisão única já vem marcada na apresentação. Na alteração, nenhuma: acrescentar uma decisão que
 * depois não pode ser retirada é escolha da pessoa.
 */
export function decisoesMarcadasDeInicio(
  marcaveis: readonly DecisaoContestavelDto[],
  modo: ModoDoRecurso,
): readonly DecisaoContestadaDto[] {
  return modo === 'apresentar' && marcaveis.length === 1 ? [marcaveis[0].decisao] : [];
}

/** As decisões do envio: todas as já contestadas, que têm de voltar, e as marcadas que a tela oferece. */
export function decisoesDoEnvio(
  contestadas: readonly DecisaoContestadaDto[],
  marcaveis: readonly DecisaoContestavelDto[],
  marcadas: readonly DecisaoContestadaDto[],
): readonly DecisaoContestadaDto[] {
  const novas = marcaveis.map(({ decisao }) => decisao).filter((d) => contem(marcadas, d));
  return [...contestadas, ...novas];
}

/** O nome da decisão com a fase ou a etapa em que foi tomada; nulo quando a lista não a traz. */
export function nomeDaDecisao(
  contestaveis: readonly DecisaoContestavelDto[],
  decisao: DecisaoContestadaDto,
): string | null {
  const contestavel = contestaveis.find((c) => conteudoIgualSemOrdemDeChaves(c.decisao, decisao));
  return contestavel ? `${contestavel.descricao} (${contestavel.lugar})` : null;
}

/** A resposta publicada para a decisão contestada; nulo enquanto não há publicação dela. */
export function decisaoPublicadaDe(
  publicadas: readonly DecisaoPublicadaDto[],
  decisao: DecisaoContestadaDto,
): DecisaoPublicadaDto | null {
  return (
    publicadas.find((publicada) => conteudoIgualSemOrdemDeChaves(publicada.decisao, decisao)) ??
    null
  );
}
