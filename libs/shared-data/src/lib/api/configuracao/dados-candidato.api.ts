import { HttpClient, HttpContext, HttpHeaders } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiResult, withVendorMime } from '@uniplus/shared-core/http';
import type { AtoDaProtecaoDto } from './protecao-do-catalogo.api';
import type { components } from './schema';
import { CONFIGURACAO_BASE_PATH } from './tokens';

export type DadoCandidatoView = components['schemas']['DadoCandidatoView'];
export type DadoValorDominioViewItem = components['schemas']['DadoValorDominioViewItem'];
export type DadoDoCatalogoDto = components['schemas']['DadoDoCatalogoDto'];
export type DadoDeManutencaoDto = components['schemas']['DadoDeManutencaoDto'];
export type OperadorDoDado = components['schemas']['Operador'];
export type DadoCandidatoDto = components['schemas']['DadoCandidatoDto'];
export type DadoValorDominioDto = components['schemas']['DadoValorDominioDto'];
export type RegraPadraoDto = components['schemas']['RegraPadraoDto'];
export type CriarDadoCandidatoCommand = components['schemas']['CriarDadoCandidatoCommand'];
export type CriarDadoDerivadoCommand = components['schemas']['CriarDadoDerivadoCommand'];
export type CriarDadoAgregadoCommand = components['schemas']['CriarDadoAgregadoCommand'];
export type DescritivoDoDadoInput = components['schemas']['DescritivoDoDadoInput'];
export type DefinicaoDoDadoInput = components['schemas']['DefinicaoDoDadoInput'];
export type RegrasPadraoInput = components['schemas']['RegrasPadraoInput'];
export type ValorDominioInput = components['schemas']['ValorDominioInput'];
export type CorrecaoDeValorDominioInput = components['schemas']['CorrecaoDeValorDominioInput'];
export type OrdemDosValoresInput = components['schemas']['OrdemDosValoresInput'];

/**
 * Cliente do catálogo de dados do candidato — o vocabulário que formulários, exigências
 * documentais e critérios citam para falar do candidato.
 *
 * O catálogo é administrável (ADR-0136): o administrador cadastra dados declarados, derivados
 * por regra e agregados de grupo, mantém os valores de domínio e as regras padrão dos derivados.
 * Os dados de sistema — os que o código resolve, como modalidade e faixa etária — só têm nome,
 * descrição, componente de exibição e proteção de dados editáveis; a proteção passa pela aprovação da proteção de dados.
 *
 * A leitura pública (`listar`) devolve o catálogo inteiro, cada dado com os operadores que a
 * condição admite sobre ele; a administrativa (`obter`, e a listagem paginada da página) devolve
 * o dado completo, com proteção de dados, valores e regras padrão, no mesmo envelope.
 *
 * API thin (ADR-0013): tipos do `schema.ts` gerado; resposta envelopada em `ApiResult<T>`;
 * versionamento por vendor MIME; escritas com Idempotency-Key no `context` (ADR-0027).
 */
@Injectable({ providedIn: 'root' })
export class DadosCandidatoApi {
  private readonly http = inject(HttpClient);
  private readonly basePath = inject(CONFIGURACAO_BASE_PATH);

  /** GET `/api/configuracao/dados-candidato` — o catálogo inteiro. Conjunto fechado, sem paginação. */
  listar(): Observable<ApiResult<readonly DadoDoCatalogoDto[]>> {
    return this.http.get<ApiResult<readonly DadoDoCatalogoDto[]>>(
      `${this.basePath}/api/configuracao/dados-candidato`,
      { context: withVendorMime('dado-candidato', 1) },
    );
  }

  /** GET `/api/configuracao/admin/dados-candidato/{id}` — o dado completo. */
  obter(id: string): Observable<ApiResult<DadoDeManutencaoDto>> {
    return this.http.get<ApiResult<DadoDeManutencaoDto>>(this.admin(id), {
      context: withVendorMime('dado-candidato', 1),
    });
  }

  /** POST `/api/configuracao/admin/dados-candidato` — cria um dado declarado. */
  criar(command: CriarDadoCandidatoCommand, context: HttpContext): Observable<ApiResult<string>> {
    return this.http.post<ApiResult<string>>(this.admin(), command, {
      context,
      headers: ACEITA_JSON,
    });
  }

  /** POST `/api/configuracao/admin/dados-candidato/derivados` — cria um dado derivado por regra. */
  criarDerivado(
    command: CriarDadoDerivadoCommand,
    context: HttpContext,
  ): Observable<ApiResult<string>> {
    return this.http.post<ApiResult<string>>(this.admin('derivados'), command, {
      context,
      headers: ACEITA_JSON,
    });
  }

  /** POST `/api/configuracao/admin/dados-candidato/agregados` — cria um agregado sobre um campo de grupo. */
  criarAgregado(
    command: CriarDadoAgregadoCommand,
    context: HttpContext,
  ): Observable<ApiResult<string>> {
    return this.http.post<ApiResult<string>>(this.admin('agregados'), command, {
      context,
      headers: ACEITA_JSON,
    });
  }

  /** PUT `/api/configuracao/admin/dados-candidato/{id}` — altera nome, descrição e componente de exibição; a edição é integral, e o componente omitido é limpo. */
  atualizarDescritivo(
    id: string,
    input: DescritivoDoDadoInput,
    context: HttpContext,
  ): Observable<ApiResult<void>> {
    return this.http.put<ApiResult<void>>(this.admin(id), input, { context });
  }

  /** PUT `/api/configuracao/admin/dados-candidato/{id}/definicao` — corrige a definição do dado; no de sistema, só a proteção de dados. */
  alterarDefinicao(
    id: string,
    input: DefinicaoDoDadoInput,
    context: HttpContext,
  ): Observable<ApiResult<void>> {
    return this.http.put<ApiResult<void>>(this.admin(id, 'definicao'), input, { context });
  }

  /** DELETE `/api/configuracao/admin/dados-candidato/{id}` — desativa: vínculo novo deixa de aceitar o dado. */
  desativar(id: string): Observable<ApiResult<void>> {
    return this.http.delete<ApiResult<void>>(this.admin(id));
  }

  /** POST `/api/configuracao/admin/dados-candidato/{id}/aceite-da-recomendacao` — aprova o dado, inclusive o de sistema, com a classificação que a proteção de dados recomendou. */
  aceitarRecomendacao(id: string, context: HttpContext): Observable<ApiResult<void>> {
    return this.http.post<ApiResult<void>>(this.admin(id, 'aceite-da-recomendacao'), null, {
      context,
    });
  }

  /** GET `/api/configuracao/admin/dados-candidato/{id}/protecao/atos` — os atos da proteção de dados associada ao dado, em ordem cronológica. Exige a permissão de consultar dados. */
  atosDaProtecao(id: string): Observable<ApiResult<readonly AtoDaProtecaoDto[]>> {
    return this.http.get<ApiResult<readonly AtoDaProtecaoDto[]>>(
      this.admin(id, 'protecao', 'atos'),
      {
        context: withVendorMime('protecao-do-catalogo-ato', 1),
      },
    );
  }

  /** POST `/api/configuracao/admin/dados-candidato/{id}/ativacao` — reativa o dado. */
  ativar(id: string, context: HttpContext): Observable<ApiResult<void>> {
    return this.http.post<ApiResult<void>>(this.admin(id, 'ativacao'), null, { context });
  }

  /** PUT `/api/configuracao/admin/dados-candidato/{id}/regras-padrao` — substitui as regras padrão do derivado. */
  definirRegrasPadrao(
    id: string,
    input: RegrasPadraoInput,
    context: HttpContext,
  ): Observable<ApiResult<void>> {
    return this.http.put<ApiResult<void>>(this.admin(id, 'regras-padrao'), input, { context });
  }

  /** POST `/api/configuracao/admin/dados-candidato/{id}/valores` — acrescenta um valor de domínio. */
  acrescentarValor(
    id: string,
    input: ValorDominioInput,
    context: HttpContext,
  ): Observable<ApiResult<void>> {
    return this.http.post<ApiResult<void>>(this.admin(id, 'valores'), input, { context });
  }

  /** PUT `/api/configuracao/admin/dados-candidato/{id}/valores/{codigo}` — corrige a descrição e a orientação de um valor. */
  corrigirValor(
    id: string,
    codigo: string,
    input: CorrecaoDeValorDominioInput,
    context: HttpContext,
  ): Observable<ApiResult<void>> {
    return this.http.put<ApiResult<void>>(this.admin(id, 'valores', codigo), input, { context });
  }

  /** PUT `/api/configuracao/admin/dados-candidato/{id}/ordem-dos-valores` — define a ordem da lista completa de valores. */
  reordenarValores(
    id: string,
    input: OrdemDosValoresInput,
    context: HttpContext,
  ): Observable<ApiResult<void>> {
    return this.http.put<ApiResult<void>>(this.admin(id, 'ordem-dos-valores'), input, { context });
  }

  /** DELETE `/api/configuracao/admin/dados-candidato/{id}/valores/{codigo}` — desativa um valor de domínio. */
  desativarValor(id: string, codigo: string): Observable<ApiResult<void>> {
    return this.http.delete<ApiResult<void>>(this.admin(id, 'valores', codigo));
  }

  /** POST `/api/configuracao/admin/dados-candidato/{id}/valores/{codigo}/ativacao` — reativa um valor de domínio. */
  reativarValor(id: string, codigo: string, context: HttpContext): Observable<ApiResult<void>> {
    return this.http.post<ApiResult<void>>(this.admin(id, 'valores', codigo, 'ativacao'), null, {
      context,
    });
  }

  private admin(...segmentos: readonly string[]): string {
    return [
      `${this.basePath}/api/configuracao/admin/dados-candidato`,
      ...segmentos.map(encodeURIComponent),
    ].join('/');
  }
}

const ACEITA_JSON = new HttpHeaders({ Accept: 'application/json' });
