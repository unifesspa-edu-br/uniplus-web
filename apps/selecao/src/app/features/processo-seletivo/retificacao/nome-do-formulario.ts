export function nomeDoFormulario(titulo: string | undefined): string {
  return titulo?.trim() || 'Formulário sem título informado';
}
