import { SentidoDoMotivoCodigo, TipoMotivoDeDecisaoCodigo } from '@uniplus/shared-data/selecao';

export type RegraDaSubclassificacao = 'obrigatoria' | 'facultativa' | 'nao-admitida';

/**
 * A isenção da taxa exige o fundamento; a análise documental admite a subclassificação só no motivo
 * desfavorável. A tela repete a regra para mostrar o campo; quem recusa é a API.
 */
export function regraDaSubclassificacao(
  tipo: string,
  sentido: string | null,
): RegraDaSubclassificacao {
  if (tipo === TipoMotivoDeDecisaoCodigo.ISENCAO_DA_TAXA) return 'obrigatoria';
  const daAnalise = tipo === TipoMotivoDeDecisaoCodigo.ANALISE_DOCUMENTAL;
  return daAnalise && sentido === SentidoDoMotivoCodigo.DESFAVORAVEL
    ? 'facultativa'
    : 'nao-admitida';
}

/** O que o leitor de tela ouve quando a opção facultativa aparece ou sai do formulário. */
export function avisoDaMudancaDaRegra(
  anterior: RegraDaSubclassificacao,
  atual: RegraDaSubclassificacao,
  marcada: boolean,
): string {
  if (atual === 'facultativa') return 'Apareceu a opção de subclassificação do motivo.';
  if (anterior !== 'facultativa') return '';
  return marcada
    ? 'A opção de subclassificação saiu do formulário e a marcação foi desfeita.'
    : 'A opção de subclassificação saiu do formulário.';
}
