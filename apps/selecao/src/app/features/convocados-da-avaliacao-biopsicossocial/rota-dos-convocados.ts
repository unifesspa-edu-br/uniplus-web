/** O caminho da lista dos convocados para a avaliação biopsicossocial, para `routerLink`. */
export function rotaDosConvocados(processoId: string): readonly string[] {
  return ['/processo-seletivo', processoId, 'convocados-da-avaliacao-biopsicossocial'];
}
