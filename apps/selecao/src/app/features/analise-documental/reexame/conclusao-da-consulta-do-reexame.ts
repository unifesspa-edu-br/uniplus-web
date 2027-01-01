import {
  SituacaoDoDocumentoNoReexameCodigo,
  type ConclusaoDoDocumentoDto,
  type ItemDoReexameDto,
  type PedidoDeReexameDto,
  type ReexameAbertoDto,
} from '@uniplus/shared-data/selecao';

import type { ConclusaoDaConsulta } from '../../comum-das-bancas/envio-conferido';
import { textoGravado } from '../parecer/conclusao-do-parecer';

type ItemEnviado = NonNullable<PedidoDeReexameDto['itens']>[number];

function camposDaDecisao(decisao: ItemEnviado | ConclusaoDoDocumentoDto): string {
  return JSON.stringify([
    decisao.resultado,
    textoGravado(decisao.texto),
    (decisao.itensDoEdital ?? []).map(textoGravado),
    decisao.dataDeEmissao ?? null,
    decisao.dataDeVencimento ?? null,
  ]);
}

function decisaoIgual(enviado: ItemEnviado, item: ItemDoReexameDto): boolean {
  const decisao = item.conclusao;
  return (
    !!decisao &&
    (enviado.motivoId ?? null) === (decisao.motivo?.motivoDeDecisaoId ?? null) &&
    camposDaDecisao(enviado) === camposDaDecisao(decisao)
  );
}

function situacaoDoItem(enviado: ItemEnviado, reexame: ReexameAbertoDto): ConclusaoDaConsulta {
  const item = reexame.itens.find(({ itemId }) => itemId === enviado.itemId);
  if (!item) return 'diferente';
  if (item.conclusao) return decisaoIgual(enviado, item) ? 'registrado' : 'diferente';
  const { codigo } = item.situacaoDoReexame;
  return codigo === SituacaoDoDocumentoNoReexameCodigo.PENDENTE ||
    codigo === SituacaoDoDocumentoNoReexameCodigo.AGUARDANDO_VERIFICACAO
    ? 'nao-registrado'
    : 'diferente';
}

/** O que a consulta do reexame mostra sobre o envio: gravado, ainda não, ou diferente do enviado. */
export function conclusaoDaConsultaDoReexame(
  enviado: PedidoDeReexameDto,
  reexame: ReexameAbertoDto,
): ConclusaoDaConsulta {
  const itens = enviado.itens ?? [];
  const situacoes = itens.map((item) => situacaoDoItem(item, reexame));
  if (situacoes.length === 0) return 'diferente';
  if (situacoes.every((situacao) => situacao === 'registrado')) return 'registrado';
  if (situacoes.every((situacao) => situacao === 'nao-registrado')) return 'nao-registrado';
  return 'diferente';
}
