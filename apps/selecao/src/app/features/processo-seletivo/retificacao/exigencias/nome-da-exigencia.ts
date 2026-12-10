import { sufixoDaPosicao } from '../../wizard/shared/exigencias/nomes-das-exigencias';
import type { TipoDocumentoDto } from '@uniplus/shared-data/configuracao';
import type {
  DocumentoDaConfiguracaoCronogramaFase,
  DocumentoDaConfiguracaoExigencia,
} from '@uniplus/shared-data/selecao';

export interface ContextoDoNomeDaExigencia {
  fases: readonly DocumentoDaConfiguracaoCronogramaFase[];
  exigencias: readonly DocumentoDaConfiguracaoExigencia[];
}

export function acrescentarExigenciasAoContexto(
  contexto: ContextoDoNomeDaExigencia,
  adicionais: readonly DocumentoDaConfiguracaoExigencia[],
): ContextoDoNomeDaExigencia {
  const exigencias = [...contexto.exigencias, ...adicionais];
  return {
    ...contexto,
    exigencias: exigencias.filter(
      (item, indice) => exigencias.findIndex((outra) => outra.chave === item.chave) === indice,
    ),
  };
}

export interface PartesDoNomeDaExigencia {
  documento: string;
  posicao: string;
  fase: string;
}

export function nomeDaFase(fase: DocumentoDaConfiguracaoCronogramaFase): string {
  return fase.tipoFaseNome || fase.tipoFaseCodigo;
}

export function nomeDaExigencia(
  exigencia: DocumentoDaConfiguracaoExigencia,
  tipos: readonly TipoDocumentoDto[],
  contexto: ContextoDoNomeDaExigencia,
): PartesDoNomeDaExigencia {
  const fase = contexto.fases.find((item) => item.chave === exigencia.faseChave);
  return {
    documento: nomeDoTipo(exigencia, tipos),
    posicao: posicaoDaExigencia(exigencia, contexto.exigencias),
    fase: fase ? nomeDaFase(fase) : exigencia.faseChave || 'não informada',
  };
}

export function nomeDoDocumento(partes: PartesDoNomeDaExigencia): string {
  return `${partes.documento}${partes.posicao}`;
}

export function nomeCompletoDaExigencia(partes: PartesDoNomeDaExigencia): string {
  return `${nomeDoDocumento(partes)} — fase ${partes.fase}`;
}

export function nomeDaExigenciaParaAcao(partes: PartesDoNomeDaExigencia): string {
  return `${nomeDoDocumento(partes)} da fase ${partes.fase}`;
}

function nomeDoTipo(
  exigencia: DocumentoDaConfiguracaoExigencia,
  tipos: readonly TipoDocumentoDto[],
): string {
  return (
    tipos.find((tipo) => tipo.codigo === exigencia.tipoDocumentoCodigo)?.nome ??
    exigencia.tipoDocumentoNome ??
    exigencia.tipoDocumentoCodigo ??
    'documento sem nome'
  );
}

function posicaoDaExigencia(
  exigencia: DocumentoDaConfiguracaoExigencia,
  exigencias: readonly DocumentoDaConfiguracaoExigencia[],
): string {
  const iguais = exigencias.filter(
    (item) =>
      item.faseChave === exigencia.faseChave &&
      (item.tipoDocumentoCodigo ?? item.tipoDocumentoNome) ===
        (exigencia.tipoDocumentoCodigo ?? exigencia.tipoDocumentoNome),
  );
  const chaves = [...new Set(iguais.map((item) => item.chave))];
  const indice = chaves.indexOf(exigencia.chave);
  return sufixoDaPosicao(indice, chaves.length);
}
