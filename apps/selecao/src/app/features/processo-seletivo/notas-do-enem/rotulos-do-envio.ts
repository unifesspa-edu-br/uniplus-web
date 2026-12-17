import type { GeracaoDeEnvioDto, ParteDoEnvioDto } from '@uniplus/shared-data/selecao';
import { formatarDataBr } from '@uniplus/shared-utils';

import { formatarTotal } from './resultado-do-lote';
import { retornoDaParte } from './situacao-do-envio';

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
