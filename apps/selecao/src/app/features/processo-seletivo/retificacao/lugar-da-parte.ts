/**
 * Onde cada parte do documento é alterada na tela da retificação. `null` marca a
 * parte que não tem tela: a conferência a informa em vez de levar a pessoa a outro lugar.
 */
export const LUGARES_DAS_PARTES: Readonly<Record<string, string | null>> = {
  cronograma: 'retificacao-datas-titulo',
  etapas: 'retificacao-datas-titulo',
  motivosDeDecisao: 'retificacao-bancas-titulo',
  formularios: 'retificacao-formularios',
  documentosExigidos: 'alterar-documentos-exigidos',
  preenchimentoDasVagas: 'retificacao-preenchimento-titulo',
  ordemDeRemanejamento: 'retificacao-preenchimento-titulo',
  identificacao: 'retificacao-identificador',
  coleta: null,
  opcoesDeCurso: null,
  distribuicaoVagas: null,
  taxaDeInscricao: null,
  divulgacao: null,
  classificacao: null,
  atendimento: null,
  fada: null,
  importacao: null,
  provaPresencial: null,
  cadastroDeReserva: null,
  manifestacaoDeInteresse: null,
};

/**
 * O lugar da tela onde a parte é alterada, pelo ponteiro (RFC 6901) da diferença, com
 * busca exata na seção do documento. O preenchimento sem modalidades e a identificação
 * com identificador publicado ficam sem lugar, porque o lugar não existe na tela no momento.
 */
export function lugarDaParte(
  ponteiro: string,
  contexto: { readonly temModalidades: boolean; readonly identificadorPublicado: boolean },
): string | null {
  const secao = ponteiro.slice(1);
  const lugar = LUGARES_DAS_PARTES[secao] ?? null;
  if (secao === 'preenchimentoDasVagas' && !contexto.temModalidades) return null;
  if (secao === 'identificacao' && contexto.identificadorPublicado) return null;
  return lugar;
}
