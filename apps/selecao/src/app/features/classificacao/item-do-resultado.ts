import type { ProdutoPrevistoDto } from '@uniplus/shared-data/selecao';
import { nomeDoProduto } from '../processo-seletivo/publicacoes/previstos-do-edital';

/** O item como a pessoa o reconhece no edital: o nome, o papel e o ciclo, quando houve outro antes. */
export function nomeDoItemDoResultado(item: ProdutoPrevistoDto): string {
  const nome = nomeDoProduto(item);
  const comPapel = item.papel ? `${nome} — ${item.papel.rotulo}` : nome;
  return item.ciclo > 1 ? `${comPapel} (ciclo ${item.ciclo})` : comPapel;
}
