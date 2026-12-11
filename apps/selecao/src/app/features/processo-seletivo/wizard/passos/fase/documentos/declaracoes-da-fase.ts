import type { ExigenciasDoRascunho } from '../../../processo-seletivo.models';
import {
  exigenciasLocalizadasDaFase,
  type ExigenciaLocalizada,
} from '../../../shared/exigencias/consulta-das-exigencias';
import { exigenciaCopiadaParaFase } from '../../../shared/exigencias/alcance-das-exigencias';
import { semAExigencia } from '../../../shared/exigencias/exigencias-documentais';
import { modeloParaTodasAsFases } from './documentos-declarados';

export function declaracaoHerdada(
  exigencias: ExigenciasDoRascunho,
  declaradas: readonly ExigenciaLocalizada[],
  tipo: string,
  faseCodigo: string,
): readonly ExigenciaLocalizada[] {
  if (declaradas.some((item) => item.documento.tipoDocumentoId === tipo && item.grupo === null))
    return [];
  const modelo = modeloParaTodasAsFases(exigencias, tipo);
  if (modelo === undefined) return [];
  const documento = exigenciaCopiadaParaFase(modelo, faseCodigo);
  return [{ identificadorNoRascunho: tipo, documento, grupo: null, repeticao: null }];
}

export function semDeclaracaoDaFase(
  exigencias: ExigenciasDoRascunho,
  faseCodigo: string,
  tipo: string,
  declaracao: ExigenciaLocalizada | undefined,
): ExigenciasDoRascunho {
  const localizadas = exigenciasLocalizadasDaFase(exigencias, faseCodigo);
  const identificador = identificadorDaDeclaracao(localizadas, tipo, declaracao);
  const emTodasAsFases = tiposComAlcance(exigencias, tipo, declaracao);
  return {
    ...semAExigencia(exigencias, identificador),
    emTodasAsFases,
  };
}

function tiposComAlcance(
  exigencias: ExigenciasDoRascunho,
  tipo: string,
  declaracao: ExigenciaLocalizada | undefined,
): readonly string[] {
  return declaracao?.grupo == null
    ? exigencias.emTodasAsFases.filter((item) => item !== tipo)
    : exigencias.emTodasAsFases;
}

function identificadorDaDeclaracao(
  localizadas: readonly ExigenciaLocalizada[],
  tipo: string,
  declaracao: ExigenciaLocalizada | undefined,
): string {
  return (
    localizadas.find((item) => item.identificadorNoRascunho === declaracao?.identificadorNoRascunho)
      ?.identificadorNoRascunho ??
    localizadas.find((item) => item.documento.tipoDocumentoId === tipo && item.grupo === null)
      ?.identificadorNoRascunho ??
    ''
  );
}

/**
 * A declaração que a tela chama por `id`: a de identificador igual ou, entre as do mesmo tipo de
 * documento, a solta antes da que compõe um grupo. A exigência que a fase só herda de "Todas as
 * fases do edital" é chamada pelo tipo do documento e só ganha identificador na regra depois que a
 * edição a materializa.
 */
export function declaracaoDaExigencia(
  declaracoes: readonly ExigenciaLocalizada[],
  id: string,
): ExigenciaLocalizada | undefined {
  const doTipo = declaracoes.filter((item) => item.documento.tipoDocumentoId === id);
  return (
    declaracoes.find((item) => item.identificadorNoRascunho === id) ??
    doTipo.find((item) => item.grupo === null) ??
    doTipo[0]
  );
}

export function identificadorDaExigencia(
  declaracoes: readonly ExigenciaLocalizada[],
  id: string,
): string {
  return declaracaoDaExigencia(declaracoes, id)?.identificadorNoRascunho ?? id;
}
