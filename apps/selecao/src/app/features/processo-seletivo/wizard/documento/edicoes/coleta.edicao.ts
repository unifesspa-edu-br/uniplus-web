import type {
  DocumentoDaConfiguracao,
  DocumentoDaConfiguracaoColeta,
  DocumentoDaConfiguracaoCalculoDoDado,
  TipoDaReferenciaTemporal,
} from '@uniplus/shared-data/selecao';

import { textoQueVale } from '../valor-que-vale';
import { comAlteracoes } from './partes-por-chave';
import { comCampo, comCodigo, comLista, naSecao } from './secao-do-documento';

type Referencia = NonNullable<DocumentoDaConfiguracaoColeta['referenciaTemporalDosDados']>;

/** A data a que os dados do candidato se referem, como o formulário a tem. */
export interface ReferenciaTemporalDoFormulario {
  readonly tipo: TipoDaReferenciaTemporal | '';
  readonly data: string;
  readonly faseChave: string;
}

/** A referência com o que o formulário declara; o que ele não toca segue como o documento o tem. */
export function referenciaComValores(
  atual: Referencia | undefined,
  valores: ReferenciaTemporalDoFormulario,
): Referencia {
  return comAlteracoes(
    atual ?? {},
    (referencia) => comCodigo(referencia, 'tipo', valores.tipo || undefined, ['tipoRotulo']),
    (referencia) => comCampo(referencia, 'data', textoQueVale(referencia.data, valores.data)),
    (referencia) =>
      comCampo(referencia, 'faseChave', textoQueVale(referencia.faseChave, valores.faseChave)),
  );
}

/** `null` retira a referência temporal; ela só nasce quando a pessoa a declara. */
export function definirReferenciaTemporal(
  documento: DocumentoDaConfiguracao,
  referencia: ReferenciaTemporalDoFormulario | null,
): DocumentoDaConfiguracao {
  return naSecao(documento, 'coleta', (coleta) =>
    comCampo(
      coleta,
      'referenciaTemporalDosDados',
      referencia === null
        ? undefined
        : referenciaComValores(coleta.referenciaTemporalDosDados, referencia),
    ),
  );
}

type Derivacao = DocumentoDaConfiguracaoCalculoDoDado;

function posicaoDoDado(atuais: readonly Derivacao[], codigo: string, ocorrencia: number) {
  return atuais.flatMap((entrada, indice) => (entrada.codigoDoDado === codigo ? [indice] : []))[
    ocorrencia
  ];
}

function comRegrasDoDado(
  atuais: readonly Derivacao[],
  dadoCodigo: string,
  regras: Derivacao['regras'],
  ocorrencia: number,
): Derivacao[] {
  const posicao = posicaoDoDado(atuais, dadoCodigo, ocorrencia);
  if (posicao === undefined)
    return ocorrencia === 0
      ? [...atuais, { codigoDoDado: dadoCodigo, ...(regras !== undefined && { regras }) }]
      : [...atuais];
  return atuais.map((entrada, indice) =>
    indice === posicao ? comCampo(entrada, 'regras', regras) : entrada,
  );
}

/**
 * As regras de derivação do dado: a lista inteira que a tela edita substitui a do dado, e o dado
 * que ainda não tinha regra ganha a entrada ao fim. As regras dos outros dados não são tocadas.
 */
export function definirRegrasDeDerivacao(
  documento: DocumentoDaConfiguracao,
  dadoCodigo: string,
  regras: Derivacao['regras'],
  ocorrencia = 0,
): DocumentoDaConfiguracao {
  return naSecao(documento, 'coleta', (coleta) =>
    comLista(
      coleta,
      'calculosDosDados',
      comRegrasDoDado(coleta.calculosDosDados ?? [], dadoCodigo, regras, ocorrencia),
    ),
  );
}
