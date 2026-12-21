import { destinoDaRecusa } from '@uniplus/shared-inscricao/formulario';
import type { CorpoEnviado } from '../../../shared/gravacao/resultado-da-gravacao';

export function resolverDestinosDoFormulario(corpo: CorpoEnviado | undefined) {
  const destinos = new Map<string, ReturnType<typeof destinoDaRecusa>>();
  return (campo: string) => {
    const destino = destinos.get(campo) ?? destinoDaRecusa(campo, corpo ?? {});
    destinos.set(campo, destino);
    return destino;
  };
}
