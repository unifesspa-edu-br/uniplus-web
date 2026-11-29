import { PROCESSO_PUBLICADO_COMPLETO } from '../fixtures/processo-publicado-completo';

/**
 * O formulário de inscrição posto na fase indicada; o recurso mantém sua própria fase. O servidor só aceita o documento
 * exigido de uma fase que já tem formulário; sem ele, o cronograma adia os documentos e a revisão
 * bloqueia a publicação.
 */
export function formulariosNaFase(faseId: string) {
  return PROCESSO_PUBLICADO_COMPLETO.formularios.map((formulario) => ({
    ...formulario,
    faseId: formulario.codigo === 'RECURSO_HOMOLOGACAO' ? formulario.faseId : faseId,
  }));
}
