import { HttpClient, HttpParams, HttpResourceRequest } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import {
  ApiResult,
  JanelaDaPagina,
  janelaDaPagina,
  withVendorMime,
} from '@uniplus/shared-core/http';
import type { components } from './schema';
import { SELECAO_BASE_PATH } from './tokens';

export type LeiauteDoInepDto = components['schemas']['LeiauteDoInepDto'];
export type GeracaoDeEnvioDto = components['schemas']['GeracaoDeEnvioDto'];
export type ParteDoEnvioDto = components['schemas']['ParteDoEnvioDto'];
export type RecebimentoDaParteDto = components['schemas']['RecebimentoDaParteDto'];
export type OfertaEscolhidaDto = components['schemas']['OfertaEscolhidaDto'];
export type AusenteDoLoteDto = components['schemas']['AusenteDoLoteDto'];
export type OcorrenciaDoLoteDto = components['schemas']['OcorrenciaDoLoteDto'];
export type LoteDeNotasDoEnemDto = components['schemas']['LoteDeNotasDoEnemDto'];
export type ImportacaoDeNotasDto = components['schemas']['ImportacaoDeNotasDto'];
export type RecebimentoDoRetornoDto = components['schemas']['RecebimentoDoRetornoDto'];

export interface EscopoDaEdicaoDoEnem {
  readonly processoId: string;
  readonly etapaId: string;
  readonly edicao: string;
}

export function inscricoesAindaSemLinhaRequest(
  basePath: string,
  escopo: EscopoDaEdicaoDoEnem,
  janela: JanelaDaPagina,
): HttpResourceRequest {
  const params = janelaDaPagina(new HttpParams(), janela);
  return {
    url: `${rota(basePath, escopo.processoId, escopo.etapaId, escopo.edicao)}/inscricoes-ainda-sem-linha`,
    params: params.has('cursor') ? params : params.set('include_total', true),
    context: withVendorMime('inscricao-ainda-sem-linha-do-enem', 1),
  };
}

/**
 * O arquivo de retorno do INEP, o leiaute em que o operador diz que ele foi escrito e a parte do
 * envio a que ele responde.
 */
export interface RetornoDoInep {
  readonly arquivo: File;
  readonly leiaute: LeiauteEscolhido;
  readonly parte: Pick<RecebimentoDoRetornoDto, 'envioId' | 'numeroDaParte'>;
}

/** O leiaute escolhido no catálogo: o par que a API usa para identificá-lo. */
export interface LeiauteEscolhido {
  readonly leiauteCodigo: string;
  readonly leiauteVersao: string;
}

export type TipoDeLeiaute = 'ENVIO' | 'RETORNO';

/**
 * Cliente do envio de CPFs ao INEP e da importação das notas do ENEM, por etapa e edição do
 * processo seletivo.
 */
@Injectable({ providedIn: 'root' })
export class NotasDoEnemApi {
  private readonly http = inject(HttpClient);
  private readonly basePath = inject(SELECAO_BASE_PATH);

  /** GET `/api/selecao/leiautes-de-arquivo-do-inep` — o catálogo de leiautes ativos do tipo. */
  listarLeiautes(tipo: TipoDeLeiaute): Observable<ApiResult<readonly LeiauteDoInepDto[]>> {
    return this.http.get<ApiResult<readonly LeiauteDoInepDto[]>>(
      `${this.basePath}/api/selecao/leiautes-de-arquivo-do-inep`,
      {
        params: new HttpParams().set('tipo', tipo),
        context: withVendorMime('leiaute-de-arquivo-do-inep', 1),
      },
    );
  }

  /**
   * POST `…/envios-ao-inep` — gera o arquivo de envio e devolve o texto dele, um CPF por linha.
   *
   * A resposta é texto: com `observe: 'body'` o `HttpClient` rejeitaria o envelope que o
   * interceptor coloca no lugar do corpo, e com `blob` o `problem+json` de uma recusa chegaria
   * ilegível. Sem `Idempotency-Key`, de propósito: a chave guardaria a resposta, que é a lista de
   * CPFs, e cada geração é um ato registrado.
   */
  gerarEnvio(
    processoSeletivoId: string,
    etapaId: string,
    edicao: string,
    leiaute: LeiauteEscolhido,
  ): Observable<ApiResult<string>> {
    return this.http
      .post(`${rota(this.basePath, processoSeletivoId, etapaId, edicao)}/envios-ao-inep`, leiaute, {
        responseType: 'text',
        observe: 'response',
      })
      .pipe(map((resposta) => resposta.body as unknown as ApiResult<string>));
  }

  /** GET `…/envios-ao-inep` — as gerações de envio da edição, da mais recente para a mais antiga. */
  listarEnvios(
    processoSeletivoId: string,
    etapaId: string,
    edicao: string,
  ): Observable<ApiResult<readonly GeracaoDeEnvioDto[]>> {
    return this.http.get<ApiResult<readonly GeracaoDeEnvioDto[]>>(
      `${rota(this.basePath, processoSeletivoId, etapaId, edicao)}/envios-ao-inep`,
      { context: withVendorMime('envio-ao-inep', 1) },
    );
  }

  /**
   * POST `…/lotes-de-notas` — importa o arquivo de retorno do INEP. Devolve a importação:
   * 201 quando é nova, 200 quando o arquivo já foi importado antes.
   *
   * O `Content-Type` multipart é definido pelo navegador, com o boundary. Sem `Idempotency-Key`:
   * reenviar o mesmo arquivo já é idempotente pelo hash dele.
   */
  importarNotas(
    processoSeletivoId: string,
    etapaId: string,
    edicao: string,
    retorno: RetornoDoInep,
  ): Observable<ApiResult<ImportacaoDeNotasDto>> {
    return this.http.post<ApiResult<ImportacaoDeNotasDto>>(
      `${rota(this.basePath, processoSeletivoId, etapaId, edicao)}/lotes-de-notas`,
      formularioDoRetorno(retorno),
      { context: withVendorMime('lote-de-notas-do-enem', 1) },
    );
  }

  /** GET `…/lotes-de-notas` — os lotes da edição, sem as ocorrências. */
  listarLotes(
    processoSeletivoId: string,
    etapaId: string,
    edicao: string,
  ): Observable<ApiResult<readonly LoteDeNotasDoEnemDto[]>> {
    return this.http.get<ApiResult<readonly LoteDeNotasDoEnemDto[]>>(
      `${rota(this.basePath, processoSeletivoId, etapaId, edicao)}/lotes-de-notas`,
      { context: withVendorMime('lote-de-notas-do-enem', 1) },
    );
  }

  /** GET `…/lotes-de-notas/{loteId}` — um lote com as ocorrências. */
  obterLote(
    processoSeletivoId: string,
    etapaId: string,
    edicao: string,
    loteId: string,
  ): Observable<ApiResult<LoteDeNotasDoEnemDto>> {
    return this.http.get<ApiResult<LoteDeNotasDoEnemDto>>(
      `${rota(this.basePath, processoSeletivoId, etapaId, edicao)}/lotes-de-notas/${encodeURIComponent(loteId)}`,
      { context: withVendorMime('lote-de-notas-do-enem', 1) },
    );
  }
}

function rota(basePath: string, processoId: string, etapaId: string, edicao: string): string {
  return (
    `${basePath}/api/selecao/processos-seletivos/${encodeURIComponent(processoId)}` +
    `/etapas/${encodeURIComponent(etapaId)}/edicoes-do-enem/${encodeURIComponent(edicao)}`
  );
}

function formularioDoRetorno({ arquivo, leiaute, parte }: RetornoDoInep): FormData {
  const formulario = new FormData();
  formulario.append('arquivo', arquivo, arquivo.name);
  formulario.append('leiauteCodigo', leiaute.leiauteCodigo);
  formulario.append('leiauteVersao', leiaute.leiauteVersao);
  formulario.append('envioId', parte.envioId);
  formulario.append('numeroDaParte', String(parte.numeroDaParte));
  return formulario;
}
