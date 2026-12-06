import type { ArquivoEmEnvio } from '@uniplus/shared-ui/components';
import type { FaseDoEnvio } from '@uniplus/shared-core/http';

export function itemEmProgresso(
  item: ArquivoEmEnvio,
  fase: FaseDoEnvio,
  progresso: number,
): ArquivoEmEnvio {
  return {
    ...item,
    fase: fase === 'registrando' ? 'iniciando' : fase,
    progresso,
    podeRetirar: false,
    podeTentarDeNovo: false,
  };
}
