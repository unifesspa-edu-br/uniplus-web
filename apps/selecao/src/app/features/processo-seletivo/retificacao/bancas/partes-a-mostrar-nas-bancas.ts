import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
type Fase = NonNullable<NonNullable<DocumentoDaConfiguracao['cronograma']>['fases']>[number];
type Etapa = NonNullable<DocumentoDaConfiguracao['etapas']>[number];
type ComChave = { readonly chave: string };
export function partesAMostrarNasBancas<T extends ComChave>(
  atuais: readonly T[],
  originais: readonly T[] | undefined,
  temBancaOuRecurso: (parte: T) => boolean,
): T[] {
  return atuais.filter((parte) => {
    const original = originais?.find((item) => item.chave === parte.chave);
    return temBancaOuRecurso(parte) || !original || temBancaOuRecurso(original);
  });
}
export const faseTemBancaOuRecurso = (fase: Fase) =>
  !!fase.bancasRequeridas?.length || !!fase.regraRecurso;
export const etapaTemBancaOuRecurso = (etapa: Etapa) =>
  !!etapa.bancas?.length || !!etapa.recursos?.length;
