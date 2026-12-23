import { type ItemNaTela, nomeComAPessoa } from './pedidos-por-formulario';

type TipoDeItem = 'documentos' | 'dados' | 'ambos';

const O_QUE_FALTA: Readonly<Record<TipoDeItem, string>> = {
  documentos: 'Para reenviar, anexe um arquivo novo em pelo menos um item.',
  dados: 'Para reenviar, mude a resposta de pelo menos um item.',
  ambos: 'Para reenviar, anexe um arquivo novo ou mude a resposta de pelo menos um item.',
};
const FICAM_ABERTOS: Readonly<Record<TipoDeItem, string>> = {
  documentos: 'Sem arquivo novo, continuam abertos:',
  dados: 'Sem resposta nova, continuam abertos:',
  ambos: 'Sem arquivo novo ou resposta nova, continuam abertos:',
};
const AO_SAIR: Readonly<Record<TipoDeItem, string>> = {
  documentos:
    'Há arquivo anexado que ainda não foi reenviado. Ele só vale se você reenviar o pedido dentro do prazo.',
  dados: 'Há resposta que você mudou e ainda não reenviou. Se sair agora, você perde a mudança.',
  ambos:
    'Há arquivo anexado e resposta que você mudou e ainda não reenviou. Se sair agora, você perde a mudança da resposta, e o arquivo só vale se você reenviar o pedido dentro do prazo.',
};

/** Por que o botão espera, quando nenhum destes itens está pronto. */
export function oQueFaltaParaReenviar(itens: readonly ItemNaTela[]): string {
  return O_QUE_FALTA[tipoDosItens(itens)];
}

/** Os itens que o reenvio de agora deixaria de fora. */
export function fraseDosQueFicamAbertos(itens: readonly ItemNaTela[]): string {
  const nomes = itens.map(({ nome, pessoa }) => nomeComAPessoa(nome, pessoa));
  return `${FICAM_ABERTOS[tipoDosItens(itens)]} ${nomes.join('; ')}.`;
}

export function avisoAoSair(naoReenviado: {
  readonly arquivo: boolean;
  readonly resposta: boolean;
}): string {
  return AO_SAIR[tipoDe(naoReenviado.arquivo, naoReenviado.resposta)];
}

function tipoDosItens(itens: readonly ItemNaTela[]): TipoDeItem {
  return tipoDe(
    itens.some((item) => item.documentoAReenviar !== null),
    itens.some((item) => item.dadoAReenviar !== null),
  );
}

function tipoDe(temDocumento: boolean, temDado: boolean): TipoDeItem {
  if (temDocumento && temDado) return 'ambos';
  return temDado ? 'dados' : 'documentos';
}
