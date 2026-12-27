import type { ReciboDoRecursoDto } from '@uniplus/shared-data/selecao';
import { dataDoEnvioPorExtenso } from './situacao-do-recurso';

export function textoDoEnvioRecebido(recibo: ReciboDoRecursoDto): string {
  return `Versão ${recibo.versao}, recebida em ${dataDoEnvioPorExtenso(recibo.apresentadaEm)}. Código de verificação: ${recibo.codigoDeVerificacao}.`;
}
