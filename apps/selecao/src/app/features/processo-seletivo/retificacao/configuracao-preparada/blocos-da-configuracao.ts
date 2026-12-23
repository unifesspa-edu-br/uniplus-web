import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { PARTES } from './partes-deixadas-de-fora';

const BLOCOS: readonly [keyof DocumentoDaConfiguracao, string][] = [
  ...PARTES,
  ['cronograma', 'Cronograma'],
  ['etapas', 'Etapas'],
  ['formularios', 'Formulários'],
  ['documentosExigidos', 'Documentos exigidos'],
  ['motivosDeDecisao', 'Motivos de decisão'],
];

/** Os nomes dos blocos de `documento` que faltam em `outro`, sem os que só a API preenche. */
export function blocosAusentes(
  documento: DocumentoDaConfiguracao,
  outro: DocumentoDaConfiguracao,
): string[] {
  return BLOCOS.flatMap(([campo, nome]) =>
    documento[campo] != null && outro[campo] == null ? [nome] : [],
  );
}
