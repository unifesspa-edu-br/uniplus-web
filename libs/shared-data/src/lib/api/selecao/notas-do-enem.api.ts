import { HttpClient, HttpContext, HttpParams, HttpResourceRequest } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import {
  ApiResult,
  JanelaDaPagina,
  RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA,
  comTotalNaPrimeiraPagina,
  janelaDaPagina,
  withVendorMime,
} from '@uniplus/shared-core/http';
import { IDEMPOTENCY_KEY_TOKEN } from '@uniplus/shared-core/idempotency';
import type { components } from './schema';
import { SELECAO_BASE_PATH } from './tokens';

export type EdicaoDoEnemDto = components['schemas']['EdicaoDoEnemDto'];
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

export type ConflitoDoRetornoDoInepDto = components['schemas']['ConflitoDoRetornoDoInepDto'];
export type LinhaDoConflitoDto = components['schemas']['LinhaDoConflitoDto'];
export type NotaDoConflitoDto = components['schemas']['NotaDoConflitoDto'];
export type CursoDoConflitoDto = components['schemas']['CursoDoConflitoDto'];
export type ValorDaLinhaDoConflitoDto = components['schemas']['ValorDaLinhaDoConflitoDto'];
export type DecisaoVigenteDoConflitoDto = components['schemas']['DecisaoVigenteDoConflitoDto'];
export type DecidirConflitoDoRetornoDoInepRequest =
  components['schemas']['DecidirConflitoDoRetornoDoInepRequest'];

export interface AlvoDaDecisao {
  readonly ocorrenciaId: string;
  readonly ofertaCursoId: string;
}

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
    params: comTotalNaPrimeiraPagina(params),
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

  /** GET `…/edicoes-do-enem` — as edições disponíveis para a banca. */
  listarEdicoes(
    processoSeletivoId: string,
    etapaId: string,
  ): Observable<ApiResult<readonly EdicaoDoEnemDto[]>> {
    return this.http.get<ApiResult<readonly EdicaoDoEnemDto[]>>(
      rotaDasEdicoes(this.basePath, processoSeletivoId, etapaId),
      { context: withVendorMime('edicao-do-enem', 1) },
    );
  }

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
   * POST `…/envios-ao-inep` — gera o envio e devolve o registro dele, dividido em partes: só as
   * contagens, sem o texto dos CPFs, que cada parte entrega em `baixarParteDoEnvio`.
   *
   * A `Idempotency-Key` vem do `chave` de quem chama: repetir a mesma chave com o mesmo corpo
   * devolve o envio já gerado, em vez de registrar outro.
   */
  gerarEnvio(
    escopo: EscopoDaEdicaoDoEnem,
    leiaute: LeiauteEscolhido,
    chave: HttpContext,
  ): Observable<ApiResult<GeracaoDeEnvioDto>> {
    return this.http.post<ApiResult<GeracaoDeEnvioDto>>(
      `${rotaDoEscopo(this.basePath, escopo)}/envios-ao-inep`,
      leiaute,
      { context: contextoComChave(chave, 'envio-ao-inep', 1) },
    );
  }

  /**
   * GET `…/envios-ao-inep/{envioId}/partes/{numero}/arquivo` — o texto de uma parte do envio, um
   * CPF por linha.
   *
   * A resposta é texto: com `observe: 'body'` o `HttpClient` rejeitaria o resultado montado que o
   * interceptor coloca no lugar do corpo, e com `blob` o `problem+json` de uma recusa chegaria
   * ilegível. Baixar não altera nada: repetir o pedido devolve o mesmo texto.
   */
  baixarParteDoEnvio(
    escopo: EscopoDaEdicaoDoEnem,
    envioId: string,
    numero: number,
  ): Observable<ApiResult<string>> {
    const rotaDaParte = `envios-ao-inep/${encodeURIComponent(envioId)}/partes/${numero}/arquivo`;
    return this.http
      .get(`${rotaDoEscopo(this.basePath, escopo)}/${rotaDaParte}`, {
        context: withVendorMime('envio-ao-inep', 1),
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
   * reenviar o mesmo arquivo já é idempotente pelo hash dele. O avanço do arquivo é informado para
   * a conexão lenta não passar do prazo sem sinal do servidor.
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
      { context: withVendorMime('lote-de-notas-do-enem', 1), reportProgress: true },
    );
  }

  listarConflitos(
    escopo: EscopoDaEdicaoDoEnem,
  ): Observable<ApiResult<readonly ConflitoDoRetornoDoInepDto[]>> {
    return this.http.get<ApiResult<readonly ConflitoDoRetornoDoInepDto[]>>(
      `${rotaDoEscopo(this.basePath, escopo)}/conflitos`,
      { context: withVendorMime('conflito-do-retorno-do-inep', 1) },
    );
  }

  decidirConflito(
    escopo: EscopoDaEdicaoDoEnem,
    alvo: AlvoDaDecisao,
    corpo: DecidirConflitoDoRetornoDoInepRequest,
    chave: HttpContext,
  ): Observable<ApiResult<DecisaoVigenteDoConflitoDto>> {
    const ocorrencia = encodeURIComponent(alvo.ocorrenciaId);
    const curso = encodeURIComponent(alvo.ofertaCursoId);
    return this.http.post<ApiResult<DecisaoVigenteDoConflitoDto>>(
      `${rotaDoEscopo(this.basePath, escopo)}/conflitos/${ocorrencia}/cursos/${curso}/decisoes`,
      corpo,
      { context: contextoDaDecisao(chave) },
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

function rotaDasEdicoes(basePath: string, processoId: string, etapaId: string): string {
  return (
    `${basePath}/api/selecao/processos-seletivos/${encodeURIComponent(processoId)}` +
    `/etapas/${encodeURIComponent(etapaId)}/edicoes-do-enem`
  );
}

function rota(basePath: string, processoId: string, etapaId: string, edicao: string): string {
  return `${rotaDasEdicoes(basePath, processoId, etapaId)}/${encodeURIComponent(edicao)}`;
}

function rotaDoEscopo(basePath: string, escopo: EscopoDaEdicaoDoEnem): string {
  return rota(basePath, escopo.processoId, escopo.etapaId, escopo.edicao);
}

function contextoComChave(chave: HttpContext, recurso: string, versao: number): HttpContext {
  return withVendorMime(recurso, versao).set(
    IDEMPOTENCY_KEY_TOKEN,
    chave.get(IDEMPOTENCY_KEY_TOKEN),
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

function contextoDaDecisao(chave: HttpContext): HttpContext {
  return contextoComChave(chave, 'decisao-do-conflito-do-retorno-do-inep', 1).set(
    RECUSA_DE_PERMISSAO_TRATADA_NA_CHAMADA,
    true,
  );
}
