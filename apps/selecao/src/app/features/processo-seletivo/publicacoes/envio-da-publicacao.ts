import type { HttpContext } from '@angular/common/http';
import type { Observable } from 'rxjs';
import type { ApiResult } from '@uniplus/shared-core/http';
import type {
  AtoDoProcessoDto,
  AtoPublicadoDto,
  DocumentosEAtosDoProcessoApi,
  ProdutoPrevistoDto,
} from '@uniplus/shared-data/selecao';
import type { FormularioDaPublicacao } from './formulario-da-publicacao';
import { pedidoDoAto, pedidoDoItem, type AnexoConfirmado, type DadosDoItem } from './pedido-do-ato';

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
}

export function montarEnvio(
  origem: OrigemDoEnvio,
  documentoPrincipalId: string,
): EnvioDaPublicacao {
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
  // A caixa só existe no resultado sem cálculo; nos demais pedidos o valor é sempre falso.
  const publicacaoSemCalculoConfirmada = origem.valores.publicacaoSemCalculoConfirmada;
  return { ...pedido, publicacaoSemCalculoConfirmada };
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
