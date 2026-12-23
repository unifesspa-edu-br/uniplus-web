import type { FormularioDaConvocacaoResumoDto } from '@uniplus/shared-data/selecao';

type ComTitulo = Pick<FormularioDaConvocacaoResumoDto, 'titulo'>;

/** O título que o edital deu ao formulário, ou um texto neutro quando ele não tem título. */
export function tituloDoFormulario({ titulo }: ComTitulo): string {
  return titulo?.trim() || 'Formulário da convocação';
}

/** Formulários de mesmo título, ou sem título, levam o número de ordem para não se confundirem. */
export function titulosQueDistinguem(formularios: readonly ComTitulo[]): readonly string[] {
  const titulos = formularios.map(tituloDoFormulario);
  return titulos.map((titulo, ordem) => {
    const repetido = titulos.indexOf(titulo) !== titulos.lastIndexOf(titulo);
    return repetido ? `${titulo} ${ordem + 1}` : titulo;
  });
}
