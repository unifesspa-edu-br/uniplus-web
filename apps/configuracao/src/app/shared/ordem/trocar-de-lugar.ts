/** A nova ordem de um elemento trocado com o vizinho, e o botão que recebe o foco depois. */
export interface TrocaDeLugar {
  readonly codigos: readonly string[];
  readonly focoEm: 'subir' | 'descer';
}

/**
 * Troca o elemento de lugar com o vizinho e devolve a lista completa dos identificadores, na ordem
 * nova. Chegando à ponta, o botão que moveu fica desabilitado: o foco vai para o oposto, que continua
 * valendo.
 */
export function trocarDeLugar(
  codigos: readonly string[],
  codigo: string,
  sentido: -1 | 1,
): TrocaDeLugar | null {
  const de = codigos.indexOf(codigo);
  const para = de + sentido;
  if (de < 0 || para < 0 || para >= codigos.length) return null;
  const trocados = [...codigos];
  [trocados[de], trocados[para]] = [trocados[para], trocados[de]];
  const naPonta = para === 0 || para === codigos.length - 1;
  const subindo = sentido === -1;
  return { codigos: trocados, focoEm: subindo !== naPonta ? 'subir' : 'descer' };
}
