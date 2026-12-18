import type { GeracaoDeEnvioDto, ParteDoEnvioDto } from '@uniplus/shared-data/selecao';
import { formatarDataBr } from '@uniplus/shared-utils';

import { formatarTotal } from './resultado-do-lote';
import { edicaoCompleta, fraseDasPartesPendentes, retornoDaParte } from './situacao-do-envio';

function quantosCpfs(total: number): string {
  return `${formatarTotal(total)} ${total === 1 ? 'CPF' : 'CPFs'}`;
}

function situacaoDoRetorno(parte: ParteDoEnvioDto): string {
  const recebidoEm = retornoDaParte(parte);
  return recebidoEm === null
    ? 'retorno pendente'
    : `recebido em ${formatarDataBr(recebidoEm, 'short')}`;
}

/** A opção da parte no campo: "Parte 2 de 3, 1.000 CPFs, retorno pendente". */
export function rotuloDaParte(parte: ParteDoEnvioDto, totalDePartes: number): string {
  const cpfs = quantosCpfs(parte.totalDeCpfs);
  return `Parte ${parte.numero} de ${totalDePartes}, ${cpfs}, ${situacaoDoRetorno(parte)}`;
}

/** O que a tela diz do envio em que o retorno vai ser importado. */
export function fraseDoUltimoEnvio(envio: GeracaoDeEnvioDto): string {
  const geradoEm = formatarDataBr(envio.geradoEm, 'datetime');
  const partes = `${envio.totalDePartes} ${envio.totalDePartes === 1 ? 'parte' : 'partes'}`;
  return `Último envio, gerado em ${geradoEm}: ${quantosCpfs(envio.totalDeCpfs)} em ${partes}`;
}

/** Quantas partes do envio já tiveram o retorno recebido: "1 de 3". */
export function partesRecebidasDoEnvio(envio: GeracaoDeEnvioDto): string {
  return `${envio.partesRecebidas} de ${envio.totalDePartes}`;
}

/** A situação da edição, dada pelo último envio: "Retorno completo" ou o que falta receber. */
export function situacaoDaEdicao(envio: GeracaoDeEnvioDto): string {
  if (edicaoCompleta(envio)) return 'Retorno completo';
  const pendentes = fraseDasPartesPendentes(envio);
  return pendentes === null ? 'Retorno incompleto' : `Retorno incompleto: ${pendentes}`;
}

/** A situação de um envio no histórico: o último vale pela edição; os anteriores foram superados. */
export function situacaoDoEnvio(
  envio: GeracaoDeEnvioDto,
  ultimo: GeracaoDeEnvioDto | null,
): string {
  if (envio.id !== ultimo?.id) return 'Substituído por envio mais recente';
  return edicaoCompleta(envio) ? 'Retorno completo' : 'Retorno incompleto';
}
