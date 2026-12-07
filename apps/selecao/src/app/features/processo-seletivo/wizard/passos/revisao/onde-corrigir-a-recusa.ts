import { campoDoAnexo } from '../../shared/anexos-do-edital/anexos-do-edital';

const ONDE_CORRIGIR: Readonly<Record<string, string>> = {
  documentoEditalId: 'Corrija no passo Identificação, no documento do edital.',
  'ato.tipoAtoCodigo': 'Corrija nesta tela, no campo Tipo de ato.',
  anexos: 'Corrija nesta tela, na lista de anexos do edital.',
  periodoInscricaoInicio: 'Corrija nesta tela, no campo de início do período de inscrição.',
  periodoInscricaoFim: 'Corrija nesta tela, no campo de fim do período de inscrição.',
};

const DO_ANEXO: Readonly<Record<string, string>> = {
  documentoId: 'o arquivo',
  nome: 'o nome de exibição',
};

/** O anexo que o campo aponta, pela posição na lista (a primeira é a 1). */
function ondeCorrigirOAnexo(campo: string): string | null {
  const partes = campoDoAnexo(campo);
  if (!partes || !['.documentoId', '.nome'].includes(partes.resto)) return null;
  const parte = DO_ANEXO[partes.resto.slice(1)];
  return `Corrija nesta tela, na lista de anexos do edital: ${parte} do anexo ${partes.posicao + 1}.`;
}

/** Onde a pessoa corrige a recusa de um campo do pedido de publicação; `null` quando o campo não é desses. */
export function ondeCorrigirARecusaDoPedido(campo: string): string | null {
  return ONDE_CORRIGIR[campo] ?? ondeCorrigirOAnexo(campo);
}
