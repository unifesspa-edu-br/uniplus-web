import type { ProdutoPrevistoDto } from '@uniplus/shared-data/selecao';
import { nomeDoProduto } from '../processo-seletivo/publicacoes/previstos-do-edital';

/** Só depois de publicar o item de novo é que se diz de qual publicação se trata. */
export function publicacaoDoItem(ciclo: number): string | null {
  return ciclo > 1 ? `${ciclo}ª publicação do item` : null;
}

/** O papel fica de fora quando o nome do item já o diz. */
function comPapel(nome: string, papel: string | undefined): string {
  const repete =
    papel && nome.toLocaleLowerCase('pt-BR').includes(papel.toLocaleLowerCase('pt-BR'));
  return papel && !repete ? `${nome} — ${papel}` : nome;
}

/** O item como a pessoa o reconhece no edital: o nome, o papel e a publicação, quando houve outra. */
export function nomeDoItemDoResultado(item: ProdutoPrevistoDto): string {
  const nome = comPapel(nomeDoProduto(item), item.papel?.rotulo);
  const publicacao = publicacaoDoItem(item.ciclo);
  return publicacao ? `${nome} (${publicacao})` : nome;
}
