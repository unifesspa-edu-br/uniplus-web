import { CausaDaPendenciaDoCalculoCodigo } from '@uniplus/shared-data/selecao';

const ROTULOS_DA_API: Readonly<Record<CausaDaPendenciaDoCalculoCodigo, string>> = {
  CONFLITO_DO_INEP: 'Conflito do INEP sem decisão',
  CONSULTA_AO_INEP_INCOMPLETA: 'Consulta ao INEP incompleta',
  SEM_MODALIDADE: 'Sem modalidade de concorrência',
  NOTA_AUSENTE: 'Nota ausente',
  NOTA_DIVERGENTE: 'Nota diferente dos pesos atuais',
  DADO_DE_DESEMPATE_AUSENTE: 'Dado de desempate ausente',
  LINHAS_DO_INEP_ELIMINADAS: 'Linhas do INEP todas eliminadas',
  SEM_CURSO_DA_LISTA_DE_ESPERA: 'Sem curso da lista de espera',
};

/** O vocabulário das causas como a API o devolve. */
export const CAUSAS_DO_VOCABULARIO = Object.values(CausaDaPendenciaDoCalculoCodigo).map(
  (codigo) => ({
    codigo,
    rotulo: ROTULOS_DA_API[codigo],
    descricao: `Explicação de «${ROTULOS_DA_API[codigo]}».`,
  }),
);

export const vocabularioDasCausas = (base: string): string =>
  `${base}/api/selecao/vocabularios/causas-pendencia-calculo`;
