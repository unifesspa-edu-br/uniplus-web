import type { ReferenciaAoSuporte } from '@uniplus/shared-core/http';

import type { ValidacaoDoPasso } from '../../../processo-seletivo.models';
import { respostaFoiDescartada } from '../../../shared/gravacao/gravacao-no-passo';

function textoDaReferencia(referencia: ReferenciaAoSuporte): string {
  if (referencia.origem === 'tela') return `Código do erro: ${referencia.codigo}.`;
  return [
    referencia.codigoDoErro && `Código do erro: ${referencia.codigoDoErro}.`,
    referencia.identificadorDoPedido &&
      `Identificador do pedido: ${referencia.identificadorDoPedido}.`,
  ]
    .filter(Boolean)
    .join(' ');
}

function mensagensDasRecusas(
  identificador: ValidacaoDoPasso,
  municipio: ValidacaoDoPasso,
): string[] {
  const mensagens = [...(identificador.messages ?? []), ...(municipio.messages ?? [])];
  const referencia = municipio.referenciaAoSuporte;
  if (referencia && identificador.referenciaAoSuporte)
    mensagens.push(
      `Referência ao suporte da recusa do município: ${textoDaReferencia(referencia)}`,
    );
  return mensagens;
}

/** Reúne as recusas sem perder a referência de nenhum dos pedidos. */
export function reunirResultados(
  identificador: ValidacaoDoPasso,
  municipio: ValidacaoDoPasso,
): ValidacaoDoPasso {
  if (respostaFoiDescartada(municipio) || identificador.valid) return municipio;
  if (municipio.valid) return identificador;
  return {
    ...identificador,
    messages: mensagensDasRecusas(identificador, municipio),
    referenciaAoSuporte: identificador.referenciaAoSuporte ?? municipio.referenciaAoSuporte,
  };
}
