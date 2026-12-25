import { HttpParams, type HttpResourceRequest } from '@angular/common/http';
import {
  comRecusaDePermissaoTratadaNaChamada,
  janelaDaPagina,
  withVendorMime,
  type JanelaDaPagina,
} from '@uniplus/shared-core/http';
import type { FiltroDosCadastros, LocalDaBancaDeAvaliacao } from './cadastros-da-banca.contrato';
import { rotasDoProcesso } from './rotas-do-processo';

export function cadastrosDaBancaRequest(
  basePath: string,
  local: LocalDaBancaDeAvaliacao,
  filtro: FiltroDosCadastros,
  pagina: JanelaDaPagina,
): HttpResourceRequest {
  return {
    url: rotaDaBancaDeAvaliacao(basePath, local, 'avaliacoes'),
    params: janelaDaPagina(paramsDosCadastros(filtro), pagina).set('include_total', true),
    context: contextoDaLeitura('cadastro-da-banca'),
  };
}

export function resumoDosCadastrosDaBancaRequest(
  basePath: string,
  local: LocalDaBancaDeAvaliacao,
): HttpResourceRequest {
  return {
    url: rotaDaBancaDeAvaliacao(basePath, local, 'resumo-das-avaliacoes'),
    context: contextoDaLeitura('resumo-dos-cadastros-da-banca'),
  };
}

export function designacoesEmExercicioRequest(
  basePath: string,
  local: LocalDaBancaDeAvaliacao,
): HttpResourceRequest {
  return {
    url: rotaDaBancaDeAvaliacao(basePath, local, 'designacoes-em-exercicio'),
    context: contextoDaLeitura('designacao-em-exercicio-na-banca'),
  };
}

export function rotaDaBancaDeAvaliacao(
  basePath: string,
  local: LocalDaBancaDeAvaliacao,
  ...segmentos: readonly string[]
): string {
  const banca = ['fases', local.faseId, 'etapas', local.etapaId, 'bancas', local.bancaId];
  return rotasDoProcesso(basePath).doProcesso(local.processoId, ...banca, ...segmentos);
}

/** A recusa por falta de acesso é dita pela própria tela, sem levar a pessoa para outra página. */
export function contextoDaLeitura(recurso: string) {
  return withVendorMime(recurso, 1, comRecusaDePermissaoTratadaNaChamada());
}

function paramsDosCadastros(filtro: FiltroDosCadastros): HttpParams {
  const informados = Object.entries(filtro).filter(([, valor]) => valor !== null);
  return informados.reduce((params, [nome, valor]) => params.set(nome, valor), new HttpParams());
}
