import type { TipoDocumentoDto } from '@uniplus/shared-data/configuracao';
import { fraseDaFalhaDoEnvio } from '@uniplus/shared-core/http';

const nomeDoTipo = (tipo: TipoDocumentoDto): string => `o tipo de documento ${tipo.codigo}`;

/** A recusa que só faz sentido com a confirmação aberta. */
export function anuncioDaConfirmacao(
  tipo: TipoDocumentoDto | null,
  motivo: string | null,
  recusa: string,
): string {
  if (tipo === null) return '';
  return motivo
    ? fraseDaFalhaDoEnvio(
        motivo,
        `Não foi possível ${recusa} ${nomeDoTipo(tipo)}`,
        nomeDoTipo(tipo),
      )
    : '';
}

export function mensagemDaRemocao(tipo: TipoDocumentoDto | null): string {
  return tipo
    ? `Deseja remover "${tipo.nome}" (${tipo.codigo})? O tipo é removido e mantido na ` +
        'trilha de auditoria. Editais já publicados que o referenciam não são afetados — os ' +
        'parâmetros foram congelados na configuração do edital.'
    : 'Deseja remover este tipo de documento?';
}

export function mensagemDoAceite(
  tipo: TipoDocumentoDto | null,
  recomendada: string | null | undefined,
): string {
  return tipo && recomendada
    ? `Aceitar a classificação "${recomendada}" para "${tipo.nome}" (${tipo.codigo})? ` +
        'O tipo fica aprovado com ela, sem nova solicitação, e a proteção de dados é avisada.'
    : 'Aceitar a classificação recomendada pela proteção de dados?';
}
