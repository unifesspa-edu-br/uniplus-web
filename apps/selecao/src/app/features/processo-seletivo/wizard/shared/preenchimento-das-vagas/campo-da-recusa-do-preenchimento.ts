export type CampoDoPreenchimento =
  | 'ocupacao'
  | 'ordem'
  | { linha: 'ordem'; indice: number }
  | 'quadro'
  | 'regra-do-quadro'
  | { linha: 'quadro'; indice: number }
  | 'momento'
  | 'geral';

export function campoDaRecusa(field: string): CampoDoPreenchimento {
  if (/^regraDeOcupacao(?:\.|$)/.test(field)) return 'ocupacao';
  if (/^regraDoQuadroDeRemanejamento(?:\.|$)/.test(field)) return 'regra-do-quadro';
  if (/^regraDoMomentoDoRemanejamento(?:\.|$)/.test(field)) return 'momento';
  const linha = /^(ordemDeOcupacao|quadroDeRemanejamento)\[(\d+)\](?:\.|$)/.exec(field);
  if (linha)
    return { linha: linha[1] === 'ordemDeOcupacao' ? 'ordem' : 'quadro', indice: Number(linha[2]) };
  if (field === 'ordemDeOcupacao') return 'ordem';
  if (field === 'quadroDeRemanejamento') return 'quadro';
  return 'geral';
}
