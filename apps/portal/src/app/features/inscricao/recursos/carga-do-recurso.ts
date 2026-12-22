import { type Observable, forkJoin, map, of, switchMap } from 'rxjs';
import {
  type ApiFailure,
  type ApiResult,
  MENSAGEM_SEM_RESPOSTA,
  ehRecusaDefinitiva,
  motivoDaRecusa,
} from '@uniplus/shared-core/http';
import type {
  FormularioApresentadoDoProcessoDto,
  IdentificacaoDoRecurso,
  RecursoDaInscricaoDto,
  RecursosDaInscricaoApi,
} from '@uniplus/shared-data/selecao';

import type { RecursoGravado, SituacaoLida } from './situacao-do-recurso';

/** Por que a leitura não deu certo. A falha definitiva não muda repetindo a leitura. */
export interface FalhaDaLeitura {
  readonly mensagem: string;
  readonly definitiva: boolean;
}

export type DesfechoDaLeitura<T> =
  | { readonly ok: true; readonly dado: T }
  | { readonly ok: false; readonly falha: FalhaDaLeitura };

/** A situação do recurso e o formulário, nulo quando a pessoa só pode consultar. */
export interface CargaDoRecurso extends SituacaoLida {
  readonly formulario: FormularioApresentadoDoProcessoDto | null;
}

export const FALHA_SEM_RESPOSTA: FalhaDaLeitura = {
  mensagem: MENSAGEM_SEM_RESPOSTA,
  definitiva: false,
};

const PRAZO_NAO_ENCONTRADO: FalhaDaLeitura = {
  mensagem:
    'Não encontramos este prazo de recurso. Confira o endereço ou volte à lista de recursos da sua inscrição.',
  definitiva: true,
};

function lido<T>(dado: T): DesfechoDaLeitura<T> {
  return { ok: true, dado };
}

function naoLido({ problem }: ApiFailure): DesfechoDaLeitura<never> {
  const definitiva = ehRecusaDefinitiva(problem);
  return { ok: false, falha: { mensagem: motivoDaRecusa(problem), definitiva } };
}

/** O desfecho de uma leitura cuja resposta serve como veio. */
export function desfechoDe<T>(resultado: ApiResult<T>): DesfechoDaLeitura<T> {
  return resultado.ok ? lido(resultado.data) : naoLido(resultado);
}

function lerNaLista(
  api: RecursosDaInscricaoApi,
  { processoSeletivoId, prazoDeRecursoId }: IdentificacaoDoRecurso,
): Observable<DesfechoDaLeitura<RecursoDaInscricaoDto>> {
  return api.listar(processoSeletivoId).pipe(
    map((lista) => {
      if (!lista.ok) return naoLido(lista);
      const naLista = lista.data.find((r) => r.prazoDeRecursoId === prazoDeRecursoId);
      return naLista ? lido(naLista) : { ok: false, falha: PRAZO_NAO_ENCONTRADO };
    }),
  );
}

/** Sem o ETag a alteração não seria aceita: a resposta que vem sem ele conta como leitura que falhou. */
function lerGravado(
  api: RecursosDaInscricaoApi,
  identificacao: IdentificacaoDoRecurso,
): Observable<DesfechoDaLeitura<RecursoGravado>> {
  return api.obter(identificacao).pipe(
    map((resultado) => {
      if (!resultado.ok) return naoLido(resultado);
      const eTag = resultado.headers.get('ETag');
      return eTag
        ? lido({ recurso: resultado.data, eTag })
        : { ok: false, falha: FALHA_SEM_RESPOSTA };
    }),
  );
}

function lerFormulario(
  api: RecursosDaInscricaoApi,
  identificacao: IdentificacaoDoRecurso,
): Observable<DesfechoDaLeitura<FormularioApresentadoDoProcessoDto>> {
  return api
    .obterFormulario(identificacao)
    .pipe(map((r) => (r.ok ? lido(r.data.formulario) : naoLido(r))));
}

/** O recurso como a API o tem agora: o que a pessoa pode fazer no prazo e a última versão enviada. */
export function lerSituacaoGravada(
  api: RecursosDaInscricaoApi,
  identificacao: IdentificacaoDoRecurso,
): Observable<DesfechoDaLeitura<SituacaoLida>> {
  return lerNaLista(api, identificacao).pipe(
    switchMap((naLista) =>
      naLista.ok ? completarSituacao(api, identificacao, naLista.dado) : of(naLista),
    ),
  );
}

/** Só há o que ler quando a lista diz que há recurso: sem ele, a leitura dele responde 404. */
function completarSituacao(
  api: RecursosDaInscricaoApi,
  identificacao: IdentificacaoDoRecurso,
  naLista: RecursoDaInscricaoDto,
): Observable<DesfechoDaLeitura<SituacaoLida>> {
  if (naLista.recurso === null) return of(lido({ naLista, gravado: null }));
  return lerGravado(api, identificacao).pipe(
    map((gravado) => (gravado.ok ? lido({ naLista, gravado: gravado.dado }) : gravado)),
  );
}

/** Tudo o que a página precisa ao abrir. O formulário só é pedido a quem pode apresentar ou alterar. */
export function lerCargaDoRecurso(
  api: RecursosDaInscricaoApi,
  identificacao: IdentificacaoDoRecurso,
): Observable<DesfechoDaLeitura<CargaDoRecurso>> {
  return lerNaLista(api, identificacao).pipe(
    switchMap((naLista) =>
      naLista.ok ? completarCarga(api, identificacao, naLista.dado) : of(naLista),
    ),
  );
}

function completarCarga(
  api: RecursosDaInscricaoApi,
  identificacao: IdentificacaoDoRecurso,
  naLista: RecursoDaInscricaoDto,
): Observable<DesfechoDaLeitura<CargaDoRecurso>> {
  const { podeApresentar, podeAlterar } = naLista;
  if (!podeApresentar && !podeAlterar)
    return of(lido({ naLista, gravado: null, formulario: null }));
  return forkJoin([
    podeAlterar ? lerGravado(api, identificacao) : of(lido(null)),
    lerFormulario(api, identificacao),
  ]).pipe(map(([gravado, formulario]) => cargaParaEscrever(naLista, gravado, formulario)));
}

function cargaParaEscrever(
  naLista: RecursoDaInscricaoDto,
  gravado: DesfechoDaLeitura<RecursoGravado | null>,
  formulario: DesfechoDaLeitura<FormularioApresentadoDoProcessoDto>,
): DesfechoDaLeitura<CargaDoRecurso> {
  if (!gravado.ok) return gravado;
  return formulario.ok
    ? lido({ naLista, gravado: gravado.dado, formulario: formulario.dado })
    : formulario;
}
