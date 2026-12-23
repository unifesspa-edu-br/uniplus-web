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
  return BLOCOS.flatMap(([campo, nome]) => {
    if (campo === 'ordemDeRemanejamento' && ordemPassaAoPreenchimento(documento, outro)) return [];
    return documento[campo] != null && outro[campo] == null ? [nome] : [];
  });
}

/** O preenchimento das vagas já traz o quadro de remanejamento, e a API não aceita os dois juntos. */
export function ordemPassaAoPreenchimento(
  documento: DocumentoDaConfiguracao,
  outro: DocumentoDaConfiguracao,
): boolean {
  return (
    documento.ordemDeRemanejamento != null &&
    outro.ordemDeRemanejamento == null &&
    outro.preenchimentoDasVagas != null
  );
}
