import type { HttpContext } from '@angular/common/http';
import type { Observable } from 'rxjs';
import type { ApiResult } from '@uniplus/shared-core/http';
import type {
  AtoDoProcessoDto,
  AtoPublicadoDto,
  DocumentosEAtosDoProcessoApi,
  ProdutoPrevistoDto,
} from '@uniplus/shared-data/selecao';
import type { AnexoConfirmado } from '@uniplus/shared-data/envio-de-documentos';
import { envioDaChamada } from './envio-da-chamada';
import type { FormularioDaPublicacao } from './formulario-da-publicacao';
import type { ModoDaChamada } from './modo-da-publicacao';
import { pedidoDoAto, pedidoDoItem, type DadosDoItem } from './pedido-do-ato';

export interface EnvioDaPublicacao {
  readonly pedido: object;
  readonly enviar: (contexto: HttpContext) => Observable<ApiResult<AtoPublicadoDto>>;
}

export interface OrigemDoEnvio {
  readonly api: DocumentosEAtosDoProcessoApi;
  readonly processoId: string;
  readonly item: ProdutoPrevistoDto | null;
  readonly politicaExiste: boolean;
  readonly valores: ReturnType<FormularioDaPublicacao['getRawValue']>;
  readonly escolheAtoCorrigido: boolean;
  readonly atoDaCorrecao: AtoDoProcessoDto | null;
  readonly anexos: readonly AnexoConfirmado[];
  /** Presente na publicação do resultado de uma chamada, que tem rota e corpo próprios. */
  readonly chamada?: ModoDaChamada | null;
  readonly documentoDoResultado?: {
    readonly id: string;
    readonly arquivos: readonly {
      readonly arquivoId: string;
      readonly assinadoId: string | null;
    }[];
  } | null;
}

export function montarEnvio(
  origem: OrigemDoEnvio,
  documentoPrincipalId: string,
): EnvioDaPublicacao {
  if (origem.chamada) return envioDaChamada(origem, origem.chamada, documentoPrincipalId);
  return origem.item === null
    ? envioDoAtoAvulso(origem, documentoPrincipalId)
    : envioDoItem(origem, origem.item, documentoPrincipalId);
}

function envioDoItem(
  origem: OrigemDoEnvio,
  item: ProdutoPrevistoDto,
  documentoPrincipalId: string,
): EnvioDaPublicacao {
  const pedido = pedidoDoItemDaOrigem(origem, documentoPrincipalId);
  return {
    pedido,
    enviar: (contexto) =>
      origem.api.publicarProdutoPrevisto(origem.processoId, item.id, pedido, contexto),
  };
}

function pedidoDoItemDaOrigem(origem: OrigemDoEnvio, documentoPrincipalId: string) {
  const pedido = pedidoDoItem(
    dadosDoPedido(origem),
    documentoPrincipalId,
    origem.anexos,
    origem.politicaExiste && origem.valores.politicaDeDivulgacaoConfirmada,
  );
  const documento = origem.documentoDoResultado;
  if (!documento || origem.atoDaCorrecao || origem.escolheAtoCorrigido) return pedido;
  return pedidoComDocumentoDoResultado(pedido, documento);
}

function pedidoComDocumentoDoResultado(
  pedido: ReturnType<typeof pedidoDoItem>,
  documento: NonNullable<OrigemDoEnvio['documentoDoResultado']>,
) {
  const pedidoSemAssinante = { ...pedido };
  delete pedidoSemAssinante.assinante;
  return {
    ...pedidoSemAssinante,
    documentoDoResultadoId: documento.id,
    arquivosAssinados: documento.arquivos.flatMap(({ arquivoId, assinadoId }) =>
      assinadoId ? [{ arquivoId, assinadoId }] : [],
    ),
  };
}

function envioDoAtoAvulso(origem: OrigemDoEnvio, documentoPrincipalId: string): EnvioDaPublicacao {
  const dados = { ...dadosDoPedido(origem), tipoAtoCodigo: origem.valores.tipoAtoCodigo };
  const pedido = pedidoDoAto(dados, documentoPrincipalId, origem.anexos);
  return {
    pedido,
    enviar: (contexto) => origem.api.publicarAtoAvulso(origem.processoId, pedido, contexto),
  };
}

function dadosDoPedido(origem: OrigemDoEnvio): DadosDoItem {
  const valores = origem.valores;
  const corrigidoEscolhido = origem.escolheAtoCorrigido ? valores.atoCorrigidoId : null;
  return {
    numero: valores.numero,
    dataDoAto: valores.dataDoAto,
    assinante: valores.assinante,
    atoCorrigidoId: origem.atoDaCorrecao?.id ?? corrigidoEscolhido,
    motivoDaCorrecao: valores.motivoDaCorrecao,
  };
}
