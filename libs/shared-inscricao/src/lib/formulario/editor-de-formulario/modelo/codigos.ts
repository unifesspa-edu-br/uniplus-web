export function nomeDoDado(nomes: ReadonlyMap<string, string>, dado: string): string {
  return nomes.get(dado) ?? dado;
}

const ORIENTACAO_CITA =
  'Antes de remover, altere a regra que cita esse dado (condição ou restrição).';

export function recusaPorCitacaoDoCampoNoGrupo(nome: string, quem: string): string {
  return `Não é possível remover “${nome}”: ${quem} cita esse campo. ${ORIENTACAO_CITA}`;
}

export function recusaPorCalculadoCitadoNoGrupo(
  nome: string,
  quem: string,
  calculado: string,
): string {
  return `Não é possível remover “${nome}”: ${quem} cita “${calculado}”, calculado a partir desse campo. ${ORIENTACAO_CITA}`;
}

export function recusaPorCalculadoEmUso({
  acao,
  verbo,
  quem,
  calculado,
  origem,
}: {
  acao: string;
  verbo: string;
  quem: string;
  calculado: string;
  origem: string;
}): string {
  return `Não é possível ${acao}: ${quem} usa “${calculado}”, que é calculado a partir ${origem}. Antes de ${verbo}, altere a regra que usa esse dado (condição ou restrição).`;
}
