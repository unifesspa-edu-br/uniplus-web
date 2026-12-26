import {
  type ConsultaDeVinculoDto,
  SituacaoDoVinculoAtivoCodigo,
} from '@uniplus/shared-data/selecao';

import type { RecusaDaVerificacao } from './textos-do-aviso-de-vinculo';

/** O que a página sabe do vínculo de graduação desde que foi aberta. */
export interface VinculoNaPagina {
  /** Nula quando a API não informa a consulta. */
  readonly consulta: ConsultaDeVinculoDto | null;
  /** Houve pendência nesta abertura: só então o resultado sem vínculo é novidade para a pessoa. */
  readonly estevePendente: boolean;
  /** Vale até a página ser aberta de novo: repetir a verificação não mudaria a resposta. */
  readonly recusa: RecusaDaVerificacao | null;
  /** A lista de documentos que veio com o formulário foi montada antes de haver resultado. */
  readonly documentosSemOResultado: boolean;
}

export const VINCULO_NAO_LIDO: VinculoNaPagina = {
  consulta: null,
  estevePendente: false,
  recusa: null,
  documentosSemOResultado: false,
};

/** A recusa vale até a página ser aberta de novo: repetir o pedido não muda a resposta. */
export function cabeVerificar({ consulta, recusa }: VinculoNaPagina): boolean {
  return consulta?.podeVerificar === true && recusa === null;
}

/** O vínculo com a consulta que veio com o formulário, junto da lista de documentos. */
export function vinculoDoFormulario(
  atual: VinculoNaPagina,
  consulta: ConsultaDeVinculoDto | undefined,
): VinculoNaPagina {
  if (!consulta) return { ...atual, consulta: null, documentosSemOResultado: false };
  const documentosSemOResultado = ehPendente(consulta) && temResultado(atual.consulta);
  return { ...comConsulta(atual, consulta), documentosSemOResultado };
}

/** O vínculo com a resposta da verificação, que não traz a lista de documentos. */
export function vinculoVerificado(
  atual: VinculoNaPagina,
  consulta: ConsultaDeVinculoDto,
): VinculoNaPagina {
  const vinculo = comConsulta(atual, consulta);
  return ehPendente(consulta) ? vinculo : { ...vinculo, documentosSemOResultado: true };
}

/**
 * A API guarda o resultado da verificação, então a pendência que chega depois dele é a resposta
 * atrasada de outro pedido e não o desfaz.
 */
function comConsulta(atual: VinculoNaPagina, consulta: ConsultaDeVinculoDto): VinculoNaPagina {
  const pendente = ehPendente(consulta);
  if (pendente && temResultado(atual.consulta)) return atual;
  return { ...atual, consulta, estevePendente: atual.estevePendente || pendente };
}

function ehPendente(consulta: ConsultaDeVinculoDto): boolean {
  return consulta.situacao.codigo === SituacaoDoVinculoAtivoCodigo.PENDENTE;
}

function temResultado(consulta: ConsultaDeVinculoDto | null): boolean {
  const codigo = consulta?.situacao.codigo;
  return (
    codigo === SituacaoDoVinculoAtivoCodigo.COM_VINCULO ||
    codigo === SituacaoDoVinculoAtivoCodigo.SEM_VINCULO
  );
}
