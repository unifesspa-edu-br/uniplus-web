import type { FalhaDaPublicacao } from '../falha-local-da-retificacao';
import { eCampoDeCiclo, problemaComCampoDeCiclo } from '../recusa-de-ciclo-novo';

export const ORIENTACAO_PARA_CORRIGIR_O_ARQUIVO = 'Corrija o arquivo e carregue de novo.';

/** O motivo, o ato, o período, os ciclos e os anexos são preenchidos na tela, e não no arquivo. */
export function temRecusaDoArquivo(problema: FalhaDaPublicacao): boolean {
  return (problemaComCampoDeCiclo(problema).errors ?? []).some(({ field }) => {
    if (field == null || eCampoDeCiclo(field)) return false;
    return field === '' || (field.startsWith('/') && !field.startsWith('/periodoInscricao'));
  });
}
