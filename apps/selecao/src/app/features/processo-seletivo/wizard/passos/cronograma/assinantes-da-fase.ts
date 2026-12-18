/**
 * Os assinantes que a fase leva ao servidor: a lista lida, na mesma ordem. Fase sem ninguém não
 * leva o campo, porque ausente, nulo e vazio valem o mesmo para o servidor.
 *
 * Existe porque a gravação do cronograma substitui a fase inteira: quem monta a fase sem devolver
 * a lista lida apaga os assinantes a cada mudança de data.
 */
export function assinantesQueViajam(assinantes: readonly string[] | null | undefined): {
  readonly assinantes?: readonly string[];
} {
  return assinantes == null || assinantes.length === 0 ? {} : { assinantes: [...assinantes] };
}
