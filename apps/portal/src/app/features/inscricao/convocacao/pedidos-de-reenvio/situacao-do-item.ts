import {
  type ItemDoPedidoDeReenvioDto,
  SituacaoDoItemDoPedidoCodigo as Codigo,
} from '@uniplus/shared-data/selecao';

type FraseDaSituacao = (fimDoPrazo: string | null) => string;

/** As situações em que o item ainda se corrige. */
export const SE_PODE_CORRIGIR: ReadonlySet<Codigo> = new Set([
  Codigo.ABERTO,
  Codigo.ALTERADO_NO_FORMULARIO,
]);

/** Com o envio impedido, a frase não manda enviar: o impedimento aparece no formulário do item. */
const FRASES_SEM_ENVIO: ReadonlyMap<Codigo, string> = new Map([
  [Codigo.ABERTO, 'Este item ainda precisa de correção.'],
  [
    Codigo.ALTERADO_NO_FORMULARIO,
    'Você já mudou este item e enviou o formulário depois do pedido.',
  ],
]);

const FRASES: ReadonlyMap<Codigo, FraseDaSituacao> = new Map<Codigo, FraseDaSituacao>([
  [Codigo.ABERTO, (fim) => `Corrija no formulário e envie o formulário de novo até ${ate(fim)}.`],
  [
    Codigo.ALTERADO_NO_FORMULARIO,
    (fim) =>
      `Você já mudou este item e enviou o formulário depois do pedido. Se ainda precisar corrigir, envie de novo até ${ate(fim)}.`,
  ],
  [Codigo.PRAZO_ENCERRADO, prazoEncerrado],
  [
    Codigo.SUBSTITUIDO_POR_NOVO_PEDIDO,
    () => 'Um pedido mais novo substituiu este item. Veja o pedido mais recente.',
  ],
]);

/**
 * A frase da situação que a API informa. O prazo é o que ela diz: o relógio do aparelho não encerra
 * nada. A situação que a tela ainda não conhece aparece com o rótulo da API.
 *
 * @param fimDoPrazo o fim do prazo do pedido, já por extenso; nulo quando a API não o informa.
 * @param impedido a API não aceita o envio do formulário agora.
 */
export function fraseDaSituacao(
  item: ItemDoPedidoDeReenvioDto,
  fimDoPrazo: string | null,
  impedido = false,
): string {
  const semEnvio = impedido ? FRASES_SEM_ENVIO.get(item.situacao.codigo) : undefined;
  if (semEnvio) return semEnvio;
  const escrever = FRASES.get(item.situacao.codigo);
  return escrever ? escrever(fimDoPrazo) : item.situacao.rotulo;
}

function ate(fimDoPrazo: string | null): string {
  return fimDoPrazo ?? 'o fim do prazo';
}

function prazoEncerrado(fimDoPrazo: string | null): string {
  const quando = fimDoPrazo === null ? '' : ` em ${fimDoPrazo}`;
  return `O prazo terminou${quando}. Vale o que você enviou antes.`;
}
