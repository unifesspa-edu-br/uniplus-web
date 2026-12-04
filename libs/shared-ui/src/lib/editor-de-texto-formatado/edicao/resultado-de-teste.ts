import type { EstadoDeEdicao } from './aplicar-comando';
import { ehRecusa, type Recusa } from './motivo-da-recusa';

export function aplicado(resultado: EstadoDeEdicao | Recusa): EstadoDeEdicao {
  if (ehRecusa(resultado)) throw new Error(`Comando recusado: ${resultado.recusa}`);
  return resultado;
}
