import type { HttpParams, HttpResourceRequest } from '@angular/common/http';
import {
  janelaDaPagina,
  paramsDosFiltros,
  withVendorMime,
  type JanelaDaPagina,
} from '@uniplus/shared-core/http';

import type { ItemDaClassificacao } from './calculos-da-classificacao.contrato';
import { rotaDosCalculos } from './calculos-da-classificacao.request';

/** Um curso num cálculo da classificação de um item. */
export interface CursoDoCalculo extends ItemDaClassificacao {
  readonly calculoId: string;
  readonly ofertaCursoOrigemId: string;
}

/** As pessoas de um curso num cálculo, com os filtros da consulta. */
export interface ConsultaDasPessoas extends CursoDoCalculo {
  /** Segue como veio do endereço: a API recusa a situação que não existe. */
  readonly situacao: string | null;
  readonly modalidade: string | null;
  readonly remanejadas: boolean;
}

/** GET paginado das pessoas; o total é pedido só na primeira página. */
export function pessoasDoCalculoRequest(
  basePath: string,
  consulta: ConsultaDasPessoas,
  pagina: JanelaDaPagina,
): HttpResourceRequest {
  const params = janelaDaPagina(filtros(consulta), pagina);
  return {
    url: rota(basePath, consulta),
    params: params.has('cursor') ? params : params.set('include_total', true),
    context: withVendorMime('pessoa-do-calculo-da-classificacao', 1),
  };
}

function filtros({ situacao, modalidade, remanejadas }: ConsultaDasPessoas): HttpParams {
  return paramsDosFiltros({
    situacao: situacao ?? undefined,
    modalidade: modalidade ?? undefined,
    remanejadas: remanejadas ? 'true' : undefined,
  });
}

/** A pessoa no curso, com as edições do ENEM que o cálculo comparou. */
export interface ConsultaDaPessoa extends CursoDoCalculo {
  readonly inscricaoId: string;
}

export function pessoaNoCalculoRequest(
  basePath: string,
  consulta: ConsultaDaPessoa,
): HttpResourceRequest {
  return {
    url: `${rota(basePath, consulta)}/${encodeURIComponent(consulta.inscricaoId)}`,
    context: withVendorMime('detalhe-da-pessoa-do-calculo-da-classificacao', 1),
  };
}

function rota(basePath: string, consulta: CursoDoCalculo): string {
  const curso = ['cursos', consulta.ofertaCursoOrigemId, 'pessoas'];
  return rotaDosCalculos(basePath, consulta, consulta.calculoId, ...curso);
}
