import type { RecusaDoComando } from '@uniplus/shared-core/http';

export function mensagemDaRecusa(recusa: RecusaDoComando | null, alternativa: string): string {
  if (recusa?.incerta) return 'Não foi possível confirmar o registro. Tente novamente.';
  return recusa?.problema?.detail || recusa?.problema?.title || alternativa;
}
