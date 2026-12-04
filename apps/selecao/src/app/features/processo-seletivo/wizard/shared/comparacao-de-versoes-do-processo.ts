type Campos = Readonly<Record<string, unknown>>;

/**
 * Indica se há diferença no conteúdo, sem considerar a ordem dos campos.
 *
 * A projeção da leitura e a do formulário montam os mesmos objetos em ordens
 * diferentes; comparar a serialização daria "diferente" para dado igual. O efeito seria
 * reconstruir os controles a cada tecla, tirando o foco do campo em que se está digitando: um
 * sintoma que não se parece nem um pouco com a causa.
 *
 * Campo `undefined` vale como campo ausente; `null` é um valor e não vale como ausente. A ordem
 * dos itens de uma lista importa. Referências iguais encerram a comparação sem descer.
 */
export function versoesDiferentes(versaoAnterior: unknown, versaoEditada: unknown): boolean {
  if (Object.is(versaoAnterior, versaoEditada)) return false;
  if (Array.isArray(versaoAnterior) || Array.isArray(versaoEditada)) {
    return listasDiferentes(versaoAnterior, versaoEditada);
  }
  if (ehObjeto(versaoAnterior) && ehObjeto(versaoEditada))
    return camposDiferentes(versaoAnterior, versaoEditada);
  return true;
}

function ehObjeto(valor: unknown): valor is Campos {
  return valor !== null && typeof valor === 'object';
}

function listasDiferentes(umLado: unknown, outroLado: unknown): boolean {
  if (!Array.isArray(umLado) || !Array.isArray(outroLado)) return true;
  if (umLado.length !== outroLado.length) return true;
  for (let posicao = 0; posicao < umLado.length; posicao++) {
    if (versoesDiferentes(umLado[posicao], outroLado[posicao])) return true;
  }
  return false;
}

function camposPreenchidos(objeto: Campos): string[] {
  return Object.keys(objeto).filter((chave) => objeto[chave] !== undefined);
}

function camposDiferentes(umLado: Campos, outroLado: Campos): boolean {
  const chaves = camposPreenchidos(umLado);
  return (
    chaves.length !== camposPreenchidos(outroLado).length ||
    chaves.some((chave) => versoesDiferentes(umLado[chave], outroLado[chave]))
  );
}
