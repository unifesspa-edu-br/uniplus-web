import { Injectable, inject } from '@angular/core';
import { UserContextService, idDaContaAutenticada } from '@uniplus/shared-auth/bootstrap';
import { EnvioDoComando } from '@uniplus/shared-core/http';
import type { EtapaDaImportacao } from '@uniplus/shared-data/selecao';

/**
 * O envio da confirmação de cada conta em cada etapa. Fica fora do diálogo para que fechar e abrir
 * de novo, com o resultado ainda incerto, repita o pedido com a mesma chave; outra conta na mesma
 * aba não herda o pedido.
 */
@Injectable({ providedIn: 'root' })
export class EnviosDaConfirmacao {
  private readonly usuario = inject(UserContextService);
  private readonly envios = new Map<string, EnvioDoComando>();

  daEtapa({ processoSeletivoId, etapaId }: EtapaDaImportacao): EnvioDoComando {
    const id = `${idDaContaAutenticada(this.usuario)}/${processoSeletivoId}/${etapaId}`;
    const envio = this.envios.get(id) ?? new EnvioDoComando();
    this.envios.set(id, envio);
    return envio;
  }
}
