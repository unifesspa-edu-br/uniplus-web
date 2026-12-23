import type { ItemDoReenvioRequest } from '@uniplus/shared-data/selecao';
import type { EnvioDeDocumentos } from '@uniplus/shared-inscricao/formulario';

import type { DadosDoReenvio } from './dados-do-reenvio';
import { type DocumentosDoReenvio, documentoDoItem } from './documentos-do-reenvio';
import type { ItemNaTela } from './pedidos-por-formulario';

/** O que o formulário aberto dá a cada item pedido para reenviar o documento ou o dado. */
export interface FormularioDoReenvio {
  readonly envio: EnvioDeDocumentos;
  readonly documentos: DocumentosDoReenvio;
  readonly dados: DadosDoReenvio;
  /** Falso enquanto um reenvio corre, espera confirmação ou ainda não teve o resultado relido. */
  readonly podeMudar: boolean;
  /** Os itens cujo arquivo anexado ficou sem reenvio e já não se pode reenviar. */
  readonly comArquivoSemReenvio: ReadonlySet<string>;
  /** Os itens cuja resposta mudada ficou sem reenvio e já não se pode reenviar. */
  readonly comRespostaSemReenvio: ReadonlySet<string>;
}

/** Um item que a API aceita de volta e que o formulário ainda mostra. */
export interface ItemReenviavel {
  readonly item: ItemNaTela;
  /** Como o item vai no corpo do reenvio. */
  readonly noCorpo: ItemDoReenvioRequest;
  readonly pronto: boolean;
  /** O formulário não deixaria a resposta seguir como está. */
  readonly comPendencia: boolean;
}

export function itensReenviaveis(
  itens: readonly ItemNaTela[],
  formulario: FormularioDoReenvio,
): readonly ItemReenviavel[] {
  return itens.flatMap(
    (item) => dadoReenviavel(item, formulario) ?? documentoReenviavel(item, formulario) ?? [],
  );
}

/** A API aceita o item de volta, mas o formulário não o mostra. */
export function saiuDoFormulario(item: ItemNaTela, formulario: FormularioDoReenvio): boolean {
  if (item.dadoAReenviar) return !formulario.dados.has(item.itemDoPedidoId);
  return documentoDoItem(item, formulario.documentos) === undefined;
}

function dadoReenviavel(item: ItemNaTela, { dados }: FormularioDoReenvio): ItemReenviavel | null {
  const { itemDoPedidoId } = item;
  const dado = dados.get(itemDoPedidoId);
  if (!dado) return null;
  const { pronto, incompleto, resposta, campo } = dado;
  const comPendencia = incompleto || (pronto && campo.comPendencia);
  return { item, noCorpo: { itemDoPedidoId, resposta }, pronto, comPendencia };
}

function documentoReenviavel(
  item: ItemNaTela,
  { documentos }: FormularioDoReenvio,
): ItemReenviavel | null {
  const documento = documentoDoItem(item, documentos);
  if (!documento) return null;
  const noCorpo = { itemDoPedidoId: item.itemDoPedidoId };
  return { item, noCorpo, pronto: documento.temArquivoNovo, comPendencia: false };
}
