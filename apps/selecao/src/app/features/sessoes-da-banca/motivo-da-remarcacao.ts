import type { RecusaDoComando } from '@uniplus/shared-core/http';

import { recusaDaAgenda } from './recusas-da-agenda';

function recusaDoMotivo(recusa: RecusaDoComando | null): string | undefined {
  const problema = recusa?.problema;
  if (!problema) return undefined;
  const codigo = 'uniplus.selecao.sessao_da_banca.motivo_da_remarcacao_invalido';
  const campo = recusaDaAgenda(recusa).campos['motivoDaRemarcacao'];
  const causa = problema.errors?.find((erro) => erro.code === codigo);
  if (campo || causa) return campo ?? causa?.message;
  if (problema.code === codigo) return problema.detail ?? problema.title;
  return undefined;
}

export function erroDoMotivo(
  recusa: RecusaDoComando | null,
  valor: string,
  conferir: boolean,
  exigido: boolean,
): string | undefined {
  const recusaDoServidor = recusaDoMotivo(recusa);
  if (recusaDoServidor) return recusaDoServidor;
  if (!conferir || !exigido) return undefined;
  if (!valor.trim()) return 'Informe o motivo da remarcação.';
  if (valor.length > 500) return 'O motivo deve ter até 500 caracteres.';
  return undefined;
}
