import {
  type CausaGeral,
  type ProblemDetails,
  type RecusaDoProblema,
  ehFalhaDoCliente,
  paginaDoErro,
  paginaDoProblema,
  recusasDoProblema,
} from '@uniplus/shared-core/http';
import {
  campoEm,
  chaveDaExigencia,
  chaveDoCampoDeDocumento,
  chaveDoLugar,
  ehCampoDeDocumento,
} from '@uniplus/shared-inscricao/formulario';
import type { RecusaDoCampo } from '@uniplus/shared-ui/components';

import type { ItemNaTela } from './pedidos-por-formulario';

/** As recusas de um reenvio pelo lugar em que a tela as mostra. */
export interface RecusasDoReenvio {
  /** As que não apontam um item, como o prazo encerrado. */
  readonly doPedido: readonly RecusaDoCampo[];
  readonly dosItens: ReadonlyMap<string, readonly RecusaDoCampo[]>;
}

const PREFIXO_DO_ITEM = 'itens.';
const TEXTOS: ReadonlyMap<string, string> = new Map([
  [
    'uniplus.selecao.pedido_de_reenvio.item_ja_atendido',
    'Este pedido já foi atendido. O novo envio já foi recebido.',
  ],
]);

/**
 * Separa as recusas entre as de cada item enviado e as do pedido inteiro, sem perder nenhuma: a que
 * aponta algo que não foi enviado fica no pedido.
 *
 * @param titulo o texto do problema, para a recusa que não detalha as causas.
 */
export function recusasDoReenvio(
  problema: ProblemDetails,
  titulo: string,
  enviados: readonly ItemNaTela[],
): RecusasDoReenvio {
  const { deCampo, gerais } = recusasDoProblema(problema);
  if (deCampo.length + gerais.length === 0) {
    return { doPedido: [doProblema(problema, titulo)], dosItens: new Map() };
  }
  const semItem = deCampo.filter((r) => !enviados.some((item) => aponta(r, item)));
  return {
    doPedido: [...gerais.map((causa) => daCausaGeral(problema, causa)), ...semItem.map(naTela)],
    dosItens: porItem(deCampo, enviados),
  };
}

function porItem(
  recusas: readonly RecusaDoProblema[],
  enviados: readonly ItemNaTela[],
): RecusasDoReenvio['dosItens'] {
  const itens = enviados.map((item) => ({
    id: item.itemDoPedidoId,
    dele: recusas.filter((recusa) => aponta(recusa, item)).map(naTela),
  }));
  return new Map(itens.filter(({ dele }) => dele.length > 0).map(({ id, dele }) => [id, dele]));
}

function doProblema(problema: ProblemDetails, mensagem: string): RecusaDoCampo {
  if (ehFalhaDoCliente(problema)) return { codigo: '', mensagem, pagina: null };
  return { codigo: problema.code, mensagem, pagina: paginaDoProblema(problema) };
}

function daCausaGeral(problema: ProblemDetails, { code, message }: CausaGeral): RecusaDoCampo {
  return { codigo: code, mensagem: message, pagina: paginaDoErro(problema, code) };
}

function naTela({ codigo, mensagem, pagina }: RecusaDoProblema): RecusaDoCampo {
  return { codigo, mensagem: TEXTOS.get(codigo) ?? mensagem, pagina };
}

/** A recusa nomeia o item do pedido ou, como no envio do formulário, o documento ou o dado dele. */
function aponta(
  { campo }: RecusaDoProblema,
  { itemDoPedidoId, documentoAReenviar, dadoAReenviar }: ItemNaTela,
): boolean {
  if (ehCampoDeDocumento(campo)) {
    return (
      documentoAReenviar !== null &&
      chaveDaExigencia(documentoAReenviar) === chaveDoCampoDeDocumento(campo)
    );
  }
  if (campoEm(campo, `${PREFIXO_DO_ITEM}${itemDoPedidoId}`)) return true;
  return dadoAReenviar !== null && campoEm(campo, chaveDoLugar(dadoAReenviar));
}
