import {
  FormaDeAberturaDoRecursoCodigo,
  OperadorCodigo,
  RegraDeDivisaoDeVotosCodigo,
} from '@uniplus/shared-data/selecao';
import { bancaDaEtapaDoServidor, bancaDoServidor } from './bancas-do-servidor.testing';
import {
  etapaDoServidor,
  faseDoServidor,
  PARAMETROS_DO_RECURSO,
  RECURSO_DA_FASE,
  recursoDaEtapaDoServidor,
} from './cronograma-do-servidor.testing';

export const CONDICAO = [
  [{ dado: 'MODALIDADE_CONVOCACAO', operador: OperadorCodigo.ALGUM_DE, valor: ['AC', 'LB_PPI'] }],
];
export const ABERTURA = FormaDeAberturaDoRecursoCodigo.RESULTADO_POR_BANCA;
export const DIVISAO = RegraDeDivisaoDeVotosCodigo.RESULTADO_FAVORAVEL_A_PESSOA_CANDIDATA;
const parametros = {
  ...PARAMETROS_DO_RECURSO,
  formaDeAberturaDoRecurso: { codigo: ABERTURA, rotulo: 'Por banca' },
};

export function faseCompletaDoServidor() {
  return {
    ...faseDoServidor({
      bancasRequeridas: [bancaDoServidor()],
      publicacoes: { regraRecurso: { ...RECURSO_DA_FASE, parametros } },
    }),
    etapaDePreAnaliseChave: 'conferencia',
  };
}

export function etapaCompletaDoServidor() {
  return {
    ...etapaDoServidor({
      identificacao: {
        faseProdutoraChave: 'fase-produtora',
        etapaDePreAnaliseChave: 'conferencia',
      },
      bancas: [bancaDaEtapaDoServidor()],
      publicacoes: { recursos: [recursoDaEtapaDoServidor({ parametros })] },
    }),
    condicaoDoPublico: CONDICAO,
    regraDeDivisaoDeVotos: { codigo: DIVISAO, rotulo: 'Favorável' },
  };
}
