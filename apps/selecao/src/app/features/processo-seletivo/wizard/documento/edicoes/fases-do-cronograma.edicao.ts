import type {
  DocumentoDaConfiguracao,
  DocumentoDaConfiguracaoCronogramaFase,
} from '@uniplus/shared-data/selecao';

import { referenciaComValores, type ReferenciaTemporalDoFormulario } from './coleta.edicao';
import { comPartePorChave } from './partes-por-chave';
import { comCampo, comLista, naSecao } from './secao-do-documento';

type Fase = DocumentoDaConfiguracaoCronogramaFase;

/**
 * A fase como o formulário a tem. A janela é a hora de parede do campo de data e hora; a posição
 * da fase na lista do formulário é a posição dela no cronograma, porque as fases não têm `ordem`.
 */
export interface FaseDoFormulario {
  readonly origem?: number;
  readonly chave: string;
  readonly tipoFaseCodigo: string;
  readonly inicio: string;
  readonly fim: string;
  readonly unidadeResponsavelCodigo: string;
}

/** Edita a fase da chave; sem ela no documento, nada muda. Chave repetida vale a primeira fase. */
export function naFase(
  documento: DocumentoDaConfiguracao,
  chave: string,
  alterar: (fase: Fase) => Fase,
): DocumentoDaConfiguracao {
  const fases = comPartePorChave(documento.cronograma?.fases ?? [], chave, alterar);
  if (fases === undefined) return documento;
  return naSecao(documento, 'cronograma', (cronograma) => comLista(cronograma, 'fases', fases));
}

/**
 * A data de referência dos dados da fase da chave. `null` volta a usar a data do processo; a fase
 * citada vai pela chave dela no cronograma do documento.
 */
export function definirReferenciaTemporalDaFase(
  documento: DocumentoDaConfiguracao,
  chave: string,
  referencia: ReferenciaTemporalDoFormulario | null,
): DocumentoDaConfiguracao {
  return naFase(documento, chave, (fase) =>
    comCampo(
      fase,
      'referenciaTemporalDosDados',
      referencia === null
        ? undefined
        : referenciaComValores(fase.referenciaTemporalDosDados, referencia),
    ),
  );
}
