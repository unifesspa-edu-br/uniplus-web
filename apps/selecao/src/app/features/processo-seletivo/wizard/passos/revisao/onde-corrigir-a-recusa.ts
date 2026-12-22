import { campoDoAnexo } from '../../shared/anexos-do-edital/anexos-do-edital';

/** O que a tela diz de um campo do pedido de publicação. */
interface CampoDoPedido {
  /** O nome que abre a linha da recusa. */
  readonly lugar: string;
  readonly ondeCorrigir: string;
}

const CAMPOS_DO_PEDIDO: Readonly<Record<string, CampoDoPedido>> = {
  documentoEditalId: {
    lugar: 'Documento do edital',
    ondeCorrigir: 'Corrija no passo Identificação, no documento do edital.',
  },
  'ato.tipoAtoCodigo': {
    lugar: 'Tipo de ato',
    ondeCorrigir: 'Corrija nesta tela, no campo Tipo de ato.',
  },
  anexos: {
    lugar: 'Anexos do edital',
    ondeCorrigir: 'Corrija nesta tela, na lista de anexos do edital.',
  },
  periodoInscricaoInicio: {
    lugar: 'Início do período de inscrição',
    ondeCorrigir: 'Corrija nesta tela, no campo de início do período de inscrição.',
  },
  periodoInscricaoFim: {
    lugar: 'Fim do período de inscrição',
    ondeCorrigir: 'Corrija nesta tela, no campo de fim do período de inscrição.',
  },
};

const DO_ANEXO: Readonly<Record<string, { lugar: string; parte: string }>> = {
  documentoId: { lugar: 'Arquivo', parte: 'o arquivo' },
  nome: { lugar: 'Nome de exibição', parte: 'o nome de exibição' },
};

/** O anexo que o campo aponta, pela posição na lista (a primeira é a 1). */
function campoDoAnexoNoPedido(campo: string): CampoDoPedido | null {
  const partes = campoDoAnexo(campo);
  if (!partes || !['.documentoId', '.nome'].includes(partes.resto)) return null;
  const { lugar, parte } = DO_ANEXO[partes.resto.slice(1)];
  const numero = partes.posicao + 1;
  return {
    lugar: `Anexo ${numero} — ${lugar}`,
    ondeCorrigir: `Corrija nesta tela, na lista de anexos do edital: ${parte} do anexo ${numero}.`,
  };
}

function campoDoPedido(campo: string): CampoDoPedido | null {
  return CAMPOS_DO_PEDIDO[campo] ?? campoDoAnexoNoPedido(campo);
}

/** Onde a pessoa corrige a recusa de um campo do pedido de publicação; `null` quando o campo não é desses. */
export function ondeCorrigirARecusaDoPedido(campo: string): string | null {
  return campoDoPedido(campo)?.ondeCorrigir ?? null;
}

/** O nome na tela do campo do pedido de publicação; `undefined` quando o campo não é desses. */
export function lugarDoCampoDoPedido(campo: string): string | undefined {
  return campoDoPedido(campo)?.lugar;
}
