import type { FormularioDaConvocacaoResumoDto } from '@uniplus/shared-data/selecao';

/** O título que o edital deu ao formulário, ou um texto neutro quando ele não tem título. */
export function tituloDoFormulario({ titulo }: FormularioDaConvocacaoResumoDto): string {
  return titulo?.trim() || 'Formulário da convocação';
}
