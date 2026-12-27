import type {
  CadastroAbertoDto,
  DadoDeclaradoDto,
  SecaoDeDadosDeclaradosDto,
  ItemPedidoDto,
} from '@uniplus/shared-data/selecao';

import { documentosDoCadastro } from './documento-do-cadastro';
import type { PontoEnviado } from './ponto-enviado';

/** A pessoa da família a que os dados pertencem. */
export interface OcorrenciaDosDados {
  readonly id: string;
  readonly titulo: string;
}

export function ocorrenciasDoGrupo(grupo: SecaoDeDadosDeclaradosDto['grupos'][number]) {
  return grupo.ocorrencias.map(({ itens, ...pessoa }) => ({ itens, pessoa }));
}

export function pontoDoDado(
  dado: DadoDeclaradoDto,
  ocorrencia: OcorrenciaDosDados | null,
  formularioCodigo: string,
): PontoEnviado {
  return {
    titulo: ocorrencia ? `${dado.rotulo}, ${ocorrencia.titulo}` : dado.rotulo,
    formularioCodigo,
    dadoCodigo: dado.dadoCodigo,
    ocorrenciaId: ocorrencia?.id,
    pedidos: dado.pedidosDeReenvio ?? [],
  };
}

/** Os documentos e os dados declarados; os calculados não se pedem de novo. */
export function pontosDoCadastro(cadastro: CadastroAbertoDto): readonly PontoEnviado[] {
  const dados = (cadastro.dadosDeclarados ?? []).flatMap(({ itens, grupos, formularioCodigo }) => [
    ...itens.map((dado) => pontoDoDado(dado, null, formularioCodigo)),
    ...grupos
      .flatMap(ocorrenciasDoGrupo)
      .flatMap((ocorrencia) =>
        ocorrencia.itens.map((dado) => pontoDoDado(dado, ocorrencia.pessoa, formularioCodigo)),
      ),
  ]);
  return [...documentosDoCadastro(cadastro), ...dados];
}

/** O item como o pedido o identifica; nulo quando a leitura não traz o identificador. */
export function itemDoPonto({
  exigenciaId,
  dadoCodigo,
  ocorrenciaId,
}: PontoEnviado): ItemPedidoDto | null {
  return exigenciaId || dadoCodigo ? itemDoPedido({ exigenciaId, dadoCodigo, ocorrenciaId }) : null;
}

export function itemDoPedido({
  exigenciaId,
  dadoCodigo,
  ocorrenciaId,
}: ItemPedidoDto): ItemPedidoDto {
  const pessoa = ocorrenciaId ? { ocorrenciaId } : {};
  return exigenciaId ? { exigenciaId, ...pessoa } : { dadoCodigo: dadoCodigo ?? '', ...pessoa };
}

export function chaveDoItem({ exigenciaId, dadoCodigo, ocorrenciaId }: ItemPedidoDto): string {
  const identificador = exigenciaId ?? dadoCodigo ?? '';
  const item = exigenciaId ? `exigencia:${identificador}` : `dado:${identificador}`;
  return `${item}:${ocorrenciaId ?? ''}`;
}
