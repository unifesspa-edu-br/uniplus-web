/**
 * O que a pessoa pode mudar no formulário. Cada item é nomeado como nas recusas da API: o dado,
 * `grupo.ocorrência.dado` ou o campo da exigência documental (`campoDaExigencia`).
 */
export class PermissaoDeEdicao {
  constructor(
    private readonly pedidos: ReadonlySet<string>,
    /** Por que o que não foi pedido só se lê; nulo quando tudo se edita. */
    readonly motivo: string | null,
  ) {}

  motivoDaLeitura(item: string): string | null {
    return this.foiPedido(item) ? null : this.motivo;
  }

  foiPedido(item: string): boolean {
    return this.pedidos.has(item);
  }

  /** Se algum dado de alguma ocorrência do grupo foi pedido. */
  temPedidoNoGrupo(grupo: string): boolean {
    return [...this.pedidos].some((item) => item.startsWith(`${grupo}.`));
  }
}
