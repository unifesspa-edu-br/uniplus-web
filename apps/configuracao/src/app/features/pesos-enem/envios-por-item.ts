import { EnvioPendente } from '../../shared/escrita';

/**
 * Um envio pendente por item de um envio em lote. Os pedidos do lote correm ao mesmo tempo, e cada
 * `EnvioPendente` acompanha um pedido em curso por vez.
 */
export class EnviosPorItem<V> {
  private readonly envios = new Map<string, EnvioPendente<V>>();

  doItem(item: string): EnvioPendente<V> {
    const existente = this.envios.get(item);
    if (existente !== undefined) return existente;
    const envio = new EnvioPendente<V>();
    envio.abrir(item);
    this.envios.set(item, envio);
    return envio;
  }

  /** O envio sem desfecho de algum destes itens, se houver. */
  pendenteEntre(itens: readonly string[]): EnvioPendente<V> | undefined {
    return itens.map((item) => this.doItem(item)).find((envio) => envio.aguardandoReenvio());
  }
}
