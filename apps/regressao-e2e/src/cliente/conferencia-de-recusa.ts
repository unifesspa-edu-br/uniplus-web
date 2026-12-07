import type { ExpectativaInscricao } from '../config/tipos';
import type { ResultadoEnvioApi } from './cliente-selecao-api';

function identificador(valor: string | undefined): string {
  return valor && /^[\w.:[\]-]+$/.test(valor) ? valor : '(ausente)';
}

export function descreverEnvio(envio: ResultadoEnvioApi): string {
  const erros = envio.problema?.errors ?? [];
  const lista = erros.map(
    (erro) => `campo ${identificador(erro.field)}, código ${identificador(erro.code)}`,
  );
  if (lista.length === 0 && envio.problema?.code)
    lista.push(`código ${identificador(envio.problema.code)}`);
  return `HTTP ${envio.status}; recusas: ${lista.join('; ') || 'nenhuma'}`;
}

function corresponde(campo: string | undefined, esperado: string | undefined): boolean {
  return !esperado || campo === esperado || Boolean(campo?.endsWith(`:${esperado}`));
}

function correspondeAoEsperado(
  erro: { field?: string; code?: string },
  expectativa: ExpectativaInscricao,
): boolean {
  return (
    corresponde(erro.field, expectativa.campoErroEsperado) &&
    corresponde(erro.code, expectativa.codigoErroEsperado)
  );
}

export function recusaEsperada(
  envio: ResultadoEnvioApi,
  expectativa: ExpectativaInscricao,
): boolean {
  if (!expectativa.campoErroEsperado && !expectativa.codigoErroEsperado) return false;
  const erros = envio.problema?.errors ?? [];
  if (erros.length === 0)
    return (
      !expectativa.campoErroEsperado && envio.problema?.code === expectativa.codigoErroEsperado
    );
  return erros.every((erro) => correspondeAoEsperado(erro, expectativa));
}
