import type {
  DocumentoDaConfiguracao,
  DocumentoDaConfiguracaoExigencia,
} from '@uniplus/shared-data/selecao';
import type { AlteracoesDasExigencias } from './alteracoes-das-exigencias';

export interface MudancaDaExigencia {
  readonly chave: string;
  readonly fase: string | undefined;
  readonly tipoDeDocumento: string | undefined;
}

export interface MudancasDasExigencias {
  readonly incluidas: readonly MudancaDaExigencia[];
  readonly retiradas: readonly MudancaDaExigencia[];
  readonly restauradas: readonly MudancaDaExigencia[];
}

export function mudancasDasExigencias(
  documento: DocumentoDaConfiguracao,
  alteracoes: AlteracoesDasExigencias,
): MudancasDasExigencias {
  const base = documento.documentosExigidos?.exigencias ?? [];
  const existentes = new Set(base.map(({ chave }) => chave));
  const retiradas = new Set(alteracoes.retiradas);
  return {
    incluidas: alteracoes.novas.exigencias.map(descrever),
    retiradas: base.filter(({ chave }) => retiradas.has(chave)).map(descrever),
    restauradas: alteracoes.restauracoes.flatMap(({ exigencias }) =>
      exigencias.filter(({ chave }) => !existentes.has(chave)).map(descrever),
    ),
  };
}

function descrever(exigencia: DocumentoDaConfiguracaoExigencia): MudancaDaExigencia {
  return {
    chave: exigencia.chave,
    fase: exigencia.faseChave,
    tipoDeDocumento: exigencia.tipoDocumentoCodigo,
  };
}
