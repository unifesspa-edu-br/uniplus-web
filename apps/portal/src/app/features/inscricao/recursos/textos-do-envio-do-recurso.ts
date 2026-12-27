import type { ReciboDoRecursoDto } from '@uniplus/shared-data/selecao';
import { instanteEmBelem } from '../instante-em-belem';

export function textoDoEnvioRecebido(recibo: ReciboDoRecursoDto): string {
  return `Versão ${recibo.versao}, recebida em ${instanteEmBelem(recibo.apresentadaEm)}. Código de verificação: ${recibo.codigoDeVerificacao}.`;
}
