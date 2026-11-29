/**
 * O código escolhido num campo de lista, ou `null` quando nada foi escolhido. Quem monta o pedido
 * usa a ausência para não enviar: o campo é obrigatório e a tela já o recusa antes do envio.
 */
export function codigoEscolhido<T extends string>(valor: T | '' | null | undefined): T | null {
  return valor === '' || valor === null || valor === undefined ? null : valor;
}
