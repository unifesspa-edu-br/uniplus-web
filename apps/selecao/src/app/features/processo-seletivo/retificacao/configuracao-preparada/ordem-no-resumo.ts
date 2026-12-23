import type { Comparacao } from './situacao-no-arquivo';

export const MUDANCA_DE_ORDEM = 'Mudança de ordem';

export interface OrdemQueMuda {
  readonly antes: readonly string[];
  readonly agora: readonly string[];
}

/**
 * Os nomes dos itens que continuam, nas duas ordens, quando elas diferem. Incluir e retirar não contam.
 * Cada lado traz os nomes que os itens têm nele.
 */
export function ordemQueMuda<T>(
  { antes, depois, chave }: Comparacao<T>,
  nome: (item: T) => string,
): OrdemQueMuda | undefined {
  const [anteriores, atuais] = [chavesUnicas(antes, chave), chavesUnicas(depois, chave)];
  const continuam = anteriores.filter((item) => atuais.includes(item));
  const naNovaOrdem = atuais.filter((item) => anteriores.includes(item));
  if (continuam.every((item, posicao) => item === naNovaOrdem[posicao])) return undefined;
  const comNome = (item: string, doLado: T) => ({ item, nome: nome(doLado) });
  const nomesDeAntes = continuam.map((item) => comNome(item, antes[anteriores.indexOf(item)]));
  const nomesDeAgora = naNovaOrdem.map((item) => comNome(item, depois[atuais.indexOf(item)]));
  const escrito = distinguirOsNomes([...nomesDeAntes, ...nomesDeAgora], anteriores);
  return { antes: nomesDeAntes.map(escrito), agora: nomesDeAgora.map(escrito) };
}

interface ItemComNome {
  readonly item: string;
  readonly nome: string;
}

/** O nome que serve a mais de um item, antes ou agora, leva a posição de antes. */
function distinguirOsNomes(todos: readonly ItemComNome[], publicados: readonly string[]) {
  return ({ item, nome }: ItemComNome): string => {
    const servePara = new Set(
      todos.filter((outro) => outro.nome === nome).map((outro) => outro.item),
    );
    if (servePara.size === 1) return nome;
    return `${nome} (posição ${publicados.indexOf(item) + 1} na versão publicada)`;
  };
}

/** A mesma chave repetida na lista leva o número da repetição. */
function chavesUnicas<T>(itens: readonly T[], chave: (item: T) => string): string[] {
  const chaves = itens.map(chave);
  return chaves.map((item, posicao) =>
    JSON.stringify([item, chaves.slice(0, posicao).filter((outra) => outra === item).length]),
  );
}

/** A linha que diz a ordem nova, ou nada quando os itens que continuam estão na mesma ordem. */
export function linhaDaOrdem<T>(
  itens: string,
  comparacao: Comparacao<T>,
  nome: (item: T) => string,
): string[] {
  const ordem = ordemQueMuda(comparacao, nome);
  if (!ordem) return [];
  return [
    `A ordem ${itens} muda: antes, ${emSequencia(ordem.antes)}; agora, ${emSequencia(ordem.agora)}`,
  ];
}

/** Com vírgula em algum nome, cada um leva a posição, para que se veja onde ele termina. */
function emSequencia(nomes: readonly string[]): string {
  return nomes.some((nome) => nome.includes(',')) ? porOrdem(nomes) : nomes.join(', ');
}

export function porOrdem(nomes: readonly string[]): string {
  return nomes.map((nome, posicao) => `${posicao + 1}º ${nome}`).join('; ');
}
