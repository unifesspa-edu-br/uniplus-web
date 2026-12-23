/** A tecla que só confirma a composição de um caractere pertence ao teclado, não ao controle. */
export function confirmaComposicao(evento: KeyboardEvent): boolean {
  return evento.isComposing || evento.keyCode === 229;
}
