import {
  type ItemDoPedidoDeReenvioDto,
  SituacaoDoItemDoPedidoCodigo as Codigo,
} from '@uniplus/shared-data/selecao';

import { instantePorExtenso } from '../situacao-do-envio';

type FraseDaSituacao = (item: ItemDoPedidoDeReenvioDto, fimDoPrazo: string) => string;

/** Com o envio impedido, a frase não manda enviar: o impedimento aparece no formulário do item. */
const FRASES_SEM_ENVIO: ReadonlyMap<Codigo, string> = new Map([
  [Codigo.ABERTO, 'Este item ainda precisa de correção.'],
  [
    Codigo.ALTERADO_NO_FORMULARIO,
    'Você já mudou este item e enviou o formulário depois do pedido.',
  ],
]);

const FRASES: ReadonlyMap<Codigo, FraseDaSituacao> = new Map<Codigo, FraseDaSituacao>([
  [Codigo.ABERTO, aberto],
  [
    Codigo.ALTERADO_NO_FORMULARIO,
    (_, fim) =>
      `Você já mudou este item e enviou o formulário depois do pedido. Se ainda precisar corrigir, envie de novo até ${fim}.`,
  ],
  [
    Codigo.EM_VERIFICACAO,
    (item) =>
      `${comData('Recebido', item.recebidoEm)} O arquivo está em verificação. Você não precisa fazer nada agora.`,
  ],
  [Codigo.REENVIADO, (item) => comData('Reenviado', item.recebidoEm)],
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
 * @param fimDoPrazo o fim do prazo do pedido, já por extenso.
 * @param impedido a API não aceita o envio do formulário agora.
 */
export function fraseDaSituacao(
  item: ItemDoPedidoDeReenvioDto,
  fimDoPrazo: string,
  impedido = false,
): string {
  const semEnvio = impedido ? FRASES_SEM_ENVIO.get(item.situacao.codigo) : undefined;
  if (semEnvio && !item.recusadoNaVerificacaoEm) return semEnvio;
  const escrever = FRASES.get(item.situacao.codigo);
  return escrever ? escrever(item, fimDoPrazo) : item.situacao.rotulo;
}

function aberto({ recusadoNaVerificacaoEm }: ItemDoPedidoDeReenvioDto, fim: string): string {
  if (!recusadoNaVerificacaoEm) {
    return `Corrija no formulário e envie o formulário de novo até ${fim}.`;
  }
  const recusa = instantePorExtenso(recusadoNaVerificacaoEm);
  return `O arquivo reenviado foi recusado na verificação de segurança em ${recusa}. Envie outro até ${fim}.`;
}

function prazoEncerrado(
  { recusadoNaVerificacaoEm }: ItemDoPedidoDeReenvioDto,
  fim: string,
): string {
  return recusadoNaVerificacaoEm
    ? 'O arquivo reenviado foi recusado na verificação de segurança, e o prazo já terminou. Vale o que você enviou antes.'
    : `O prazo terminou em ${fim}. Vale o que você enviou antes.`;
}

/** «Recebido em <data>.», ou só o verbo quando a API não informa a data. */
function comData(verbo: string, instante: string | undefined): string {
  return instante ? `${verbo} em ${instantePorExtenso(instante)}.` : `${verbo}.`;
}
