import { NOME_DO_PASSO_DA_FORMULA } from '../../processo-seletivo.data';
import type { PendenciaDoCriterioGravado } from '../desempate/conferencia-do-desempate-gravado';

export function avisoDoCriterioSemArea(
  { posicao, fora, todas }: PendenciaDoCriterioGravado,
  resolucao: string,
): string {
  // Retirar todas as áreas deixaria o critério vazio, que o próprio Desempate recusa.
  const correcao = todas
    ? 'troque a regra do critério ou remova-o no passo Desempate e grave o passo'
    : 'retire a área no passo Desempate e grave o passo';
  return `Pelo cadastro de Peso por Área lido, o critério de desempate ${posicao} gravado cita ${fora.join(', ')}, que a resolução ${resolucao} não tem em todos os grupos, e a gravação deve ser recusada: ${correcao}, ou escolha outra resolução no passo ${NOME_DO_PASSO_DA_FORMULA}. Se o cadastro mudou, atualize a lista.`;
}
