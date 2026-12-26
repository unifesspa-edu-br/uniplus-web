/*
 * O que a página ainda alcança na memória, e não só o que ela mostra: serviços, campos de
 * formulário, coleções e o valor que cada sinal guarda, sem pedir que ele seja recalculado. O DOM
 * fica de fora, porque o que está na tela se confere pelo texto.
 */

function ehExaminavel(valor: unknown): valor is object {
  if (valor === null || (typeof valor !== 'object' && typeof valor !== 'function')) return false;
  return !(valor instanceof Node) && valor !== globalThis;
}

/** O valor guardado em cada propriedade; a que só se obtém por um `get` fica de fora. */
function partesDe(valor: object): unknown[] {
  if (valor instanceof Map) return [...valor.keys(), ...valor.values()];
  if (valor instanceof Set) return [...valor];
  return Reflect.ownKeys(valor).map(
    (chave) => Object.getOwnPropertyDescriptor(valor, chave)?.value,
  );
}

function textosAlcancaveis(origem: object): string {
  const vistos = new Set<object>();
  const porVer: unknown[] = [origem];
  const textos: string[] = [];
  while (porVer.length > 0) {
    const valor = porVer.pop();
    if (typeof valor === 'string') textos.push(valor);
    if (!ehExaminavel(valor) || vistos.has(valor)) continue;
    vistos.add(valor);
    for (const parte of partesDe(valor)) porVer.push(parte);
  }
  return textos.join('\n');
}

/** Quais dos dados informados a página ainda guarda. */
export function dadosGuardados(pagina: object, dados: readonly string[]): string[] {
  const textos = textosAlcancaveis(pagina);
  return dados.filter((dado) => textos.includes(dado));
}
