import type { ConteudoDoFormulario, ItemDoFormulario } from '@uniplus/shared-inscricao/formulario';

/** O que falta escolher ou escrever num campo, dito com o lugar dele no formulário. */
export interface PendenciaDoConteudo {
  readonly fatoCodigo: string;
  readonly mensagem: string;
}

type Conteudo = ConteudoDoFormulario<number>;
type Item = ItemDoFormulario<number>;

function tituloDaPagina(conteudo: Conteudo, codigo: string | null): string | null {
  if (codigo === null) return null;
  const pagina = (conteudo.paginas ?? []).find((candidata) => candidata.codigo === codigo);
  return pagina?.apresentacao.titulo.trim() || codigo;
}

function lugarDoItem(conteudo: Conteudo, item: Item, posicao: number, grupo?: string): string {
  const pagina = tituloDaPagina(conteudo, item.paginaCodigo);
  if (grupo !== undefined) return `Item ${posicao} do grupo ${grupo}`;
  return pagina === null ? `Item ${posicao}` : `Item ${posicao} da página ${pagina}`;
}

function pendenciasDoItem(lugar: string, item: Item): readonly PendenciaDoConteudo[] {
  const { fatoCodigo } = item;
  const impedimento = item.regras.impedimento;
  const textos: string[] = [];
  if (item.apresentacao.tipoDeCampo === '') textos.push('escolha o tipo do campo');
  if (impedimento && (impedimento.quando === null || impedimento.quando.length === 0)) {
    textos.push('diga em que condição o impedimento vale');
  }
  if (impedimento && (impedimento.mensagem ?? '').trim() === '') {
    textos.push('escreva a mensagem do impedimento');
  }
  return textos.map((texto) => ({ fatoCodigo, mensagem: `${lugar}: ${texto}.` }));
}

/**
 * As escolhas e os textos obrigatórios que ainda faltam nos campos, cada um com o item e a página.
 * Sem eles o pedido não é montado: nenhum valor é inventado no lugar.
 */
export function pendenciasDoConteudo(conteudo: Conteudo): readonly PendenciaDoConteudo[] {
  const contagemPorPagina = new Map<string, number>();
  const doItem = (item: Item): readonly PendenciaDoConteudo[] => {
    const chave = item.paginaCodigo ?? '';
    const posicao = (contagemPorPagina.get(chave) ?? 0) + 1;
    contagemPorPagina.set(chave, posicao);
    return pendenciasDoItem(lugarDoItem(conteudo, item, posicao), item);
  };
  const dosGrupos = (conteudo.grupos ?? []).flatMap((grupo) =>
    grupo.subitens.flatMap((subitem, indice) =>
      pendenciasDoItem(lugarDoItem(conteudo, subitem, indice + 1, grupo.rotulo), subitem),
    ),
  );
  return [...(conteudo.itens ?? []).flatMap(doItem), ...dosGrupos];
}
