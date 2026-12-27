import { HttpParams, type HttpResourceRequest } from '@angular/common/http';
import { janelaDaPagina, type JanelaDaPagina } from '@uniplus/shared-core/http';
import type { FormaDeEntregaDoArquivo } from './cadastro-aberto.contrato';
import { contextoDaLeitura } from './cadastros-da-banca.request';
import type { LocalDoJulgamentoDeRecurso } from './julgamento-do-recurso.contrato';
import { rotasDoProcesso } from './rotas-do-processo';

export function rotaDosJulgamentosDeRecurso(
  basePath: string,
  local: LocalDoJulgamentoDeRecurso,
  ...segmentos: readonly string[]
): string {
  return rotasDoProcesso(basePath).doProcesso(
    local.processoId,
    'fases',
    local.faseId,
    'bancas',
    local.bancaId,
    'julgamentos-de-recurso',
    ...segmentos,
  );
}

export function julgamentosDeRecursoRequest(
  basePath: string,
  local: LocalDoJulgamentoDeRecurso,
  situacao: string | null,
  pagina: JanelaDaPagina,
): HttpResourceRequest {
  const filtro = situacao === null ? new HttpParams() : new HttpParams().set('situacao', situacao);
  return {
    url: rotaDosJulgamentosDeRecurso(basePath, local),
    params: janelaDaPagina(filtro, pagina).set('include_total', true),
    context: contextoDaLeitura('julgamento-de-recurso-da-banca'),
  };
}

export function julgamentoDeRecursoRequest(
  basePath: string,
  local: LocalDoJulgamentoDeRecurso,
  julgamentoId: string,
): HttpResourceRequest {
  return {
    url: rotaDosJulgamentosDeRecurso(basePath, local, julgamentoId),
    context: contextoDaLeitura('julgamento-de-recurso-para-a-banca'),
  };
}

export function conteudoDoRecursoRequest(
  basePath: string,
  local: LocalDoJulgamentoDeRecurso,
  julgamentoId: string,
): HttpResourceRequest {
  return {
    url: rotaDosJulgamentosDeRecurso(basePath, local, julgamentoId, 'conteudo'),
    context: contextoDaLeitura('conteudo-do-recurso-para-a-banca'),
  };
}

export function pessoasQuePodemReceberORecursoRequest(
  basePath: string,
  local: LocalDoJulgamentoDeRecurso,
  julgamentoId: string,
): HttpResourceRequest {
  return {
    url: rotaDosJulgamentosDeRecurso(basePath, local, julgamentoId, 'pessoas-que-podem-receber'),
    context: contextoDaLeitura('pessoa-que-pode-receber-o-recurso'),
  };
}

export interface PedidoDeAcessoAoArquivoDoRecurso {
  readonly julgamentoId: string;
  readonly arquivoId: string;
  readonly forma: FormaDeEntregaDoArquivo;
}

export function acessoAoArquivoDoRecursoRequest(
  basePath: string,
  local: LocalDoJulgamentoDeRecurso,
  pedido: PedidoDeAcessoAoArquivoDoRecurso,
): HttpResourceRequest {
  const segmentos = [pedido.julgamentoId, 'arquivos', pedido.arquivoId, 'acesso'];
  return {
    url: rotaDosJulgamentosDeRecurso(basePath, local, ...segmentos),
    params: new HttpParams().set('forma', pedido.forma),
    context: contextoDaLeitura('acesso-arquivo-do-recurso-da-banca'),
  };
}
