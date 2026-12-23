import { Injectable } from '@angular/core';
import { EnvioDoComando } from '@uniplus/shared-core/http';
import type { EtapaDaImportacao } from '@uniplus/shared-data/selecao';

/**
 * O envio da confirmação de cada etapa. Fica fora do diálogo para que fechar e abrir de novo, com
 * o resultado ainda incerto, repita o pedido com a mesma chave.
 */
@Injectable({ providedIn: 'root' })
export class EnviosDaConfirmacao {
  private readonly envios = new Map<string, EnvioDoComando>();

  daEtapa({ processoSeletivoId, etapaId }: EtapaDaImportacao): EnvioDoComando {
    const id = `${processoSeletivoId}/${etapaId}`;
    const envio = this.envios.get(id) ?? new EnvioDoComando();
    this.envios.set(id, envio);
    return envio;
  }
}
