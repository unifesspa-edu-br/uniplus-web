import { idsDeDescricao } from '@uniplus/shared-utils';

import { haRecusaAtiva, type RecusaOrdenada } from '../recusas/ordem-das-recusas';

/** O que a tela mostra e declara a quem usa leitor de tela para um controle da regra da banca. */
export interface EstadoDoControle {
  /** A conferência feita na tela; some enquanto uma recusa do servidor ainda vale ao controle. */
  readonly erro: string | undefined;
  readonly recusas: readonly RecusaOrdenada[];
  /** Há erro da tela ou recusa que ainda vale; a recusa a conferir não marca o controle. */
  readonly invalido: boolean;
  /** Os `id` que descrevem o controle: a dica, o erro da tela e as recusas do servidor. */
  readonly descritoPor: string | null;
}

function idsQueDescrevem(
  id: string,
  dica: boolean,
  erro: boolean,
  recusas: boolean,
): string | null {
  return idsDeDescricao(
    dica ? `${id}-dica` : null,
    erro ? `${id}-erro` : null,
    recusas ? `${id}-recusas` : null,
  );
}

/** Reúne o erro da tela e as recusas do servidor de um controle, ligados ao `id` dele. */
export function estadoDoControle(
  id: string,
  erroDaTela: string | undefined,
  recusas: readonly RecusaOrdenada[],
  comDica = false,
): EstadoDoControle {
  const ativa = haRecusaAtiva(recusas);
  const erro = ativa || !erroDaTela ? undefined : erroDaTela;
  return {
    erro,
    recusas,
    invalido: ativa || erro !== undefined,
    descritoPor: idsQueDescrevem(id, comDica, erro !== undefined, recusas.length > 0),
  };
}
