/**
 * O valor que o pedido exige, sem nulo e sem texto vazio no lugar do código. A tela confere o que
 * falta antes de montar o pedido e diz à pessoa o que preencher; chegar aqui sem o valor é erro de
 * programação, e o pedido não segue com um valor inventado.
 */
export function valorExigido<T>(valor: T | null, oQue: string): T {
  if (valor === null) {
    throw new Error(`O pedido só é montado depois de preencher ${oQue}.`);
  }
  return valor;
}

/** O código escolhido; `''` é o que a tela guarda enquanto a pessoa não escolhe. */
export function codigoEscolhido<T extends string>(codigo: T | '', oQue: string): T {
  return valorExigido(codigo === '' ? null : codigo, oQue);
}
