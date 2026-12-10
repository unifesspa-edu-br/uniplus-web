import { identificadorSeguro, identificarRecusa } from './respostas-publicacao';
import type { ExpectativaInscricao } from '../config/tipos';
import type { ErroEnvio, ResultadoEnvioApi } from './cliente-selecao-api';

export function descreverEnvio(envio: ResultadoEnvioApi): string {
  const erros = envio.problema?.errors ?? [];
  const lista = erros.map((erro) => {
    const { campo, codigo } = identificarRecusa(erro);
    return `campo ${campo}, código ${codigo}`;
  });
  if (lista.length === 0 && envio.problema?.code)
    lista.push(`código ${identificadorSeguro(envio.problema.code)}`);
  return `HTTP ${envio.status}; recusas: ${lista.join('; ') || 'nenhuma'}`;
}

function corresponde(campo: string | undefined, esperado: string | undefined): boolean {
  return !esperado || campo === esperado || Boolean(campo?.endsWith(`:${esperado}`));
}

function correspondeAoEsperado(erro: ErroEnvio, expectativa: ExpectativaInscricao): boolean {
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
