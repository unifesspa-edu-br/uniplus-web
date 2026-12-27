import { type Observable, forkJoin, map, of, switchMap } from 'rxjs';
import {
  type ApiFailure,
  type ApiResult,
  MENSAGEM_SEM_RESPOSTA,
  ehRecusaDefinitiva,
  motivoDaRecusa,
} from '@uniplus/shared-core/http';
import type {
  FormularioDoRecursoDto,
  IdentificacaoDoRecurso,
  RecursoDaInscricaoDto,
  RecursosDaInscricaoApi,
} from '@uniplus/shared-data/selecao';
import type { RecursoGravado, SituacaoLida } from './situacao-do-recurso';
import { modoDoRecurso } from './situacao-do-recurso';

export interface FalhaDaLeitura {
  readonly mensagem: string;
  readonly definitiva: boolean;
}
export type DesfechoDaLeitura<T> =
  | { readonly ok: true; readonly dado: T }
  | { readonly ok: false; readonly falha: FalhaDaLeitura };
export interface CargaDoRecurso extends SituacaoLida {
  readonly formulario: FormularioDoRecursoDto | null;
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
  return {
    ok: false,
    falha: { mensagem: motivoDaRecusa(problem), definitiva: ehRecusaDefinitiva(problem) },
  };
}

export function desfechoDe<T>(resultado: ApiResult<T>): DesfechoDaLeitura<T> {
  return resultado.ok ? lido(resultado.data) : naoLido(resultado);
}

function lerNaLista(
  api: RecursosDaInscricaoApi,
  identificacao: IdentificacaoDoRecurso,
): Observable<DesfechoDaLeitura<RecursoDaInscricaoDto>> {
  return api.listar(identificacao.processoSeletivoId).pipe(
    map((lista) => {
      if (!lista.ok) return naoLido(lista);
      const prazo = lista.data.find(
        (item) => item.prazoDeRecursoId === identificacao.prazoDeRecursoId,
      );
      return prazo ? lido(prazo) : { ok: false, falha: PRAZO_NAO_ENCONTRADO };
    }),
  );
}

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

export function lerSituacaoGravada(
  api: RecursosDaInscricaoApi,
  identificacao: IdentificacaoDoRecurso,
): Observable<DesfechoDaLeitura<SituacaoLida>> {
  return lerNaLista(api, identificacao).pipe(
    switchMap((lista) => {
      if (!lista.ok) return of(lista);
      return completarSituacao(api, identificacao, lista.dado);
    }),
  );
}

export function relerCargaDoRecurso(
  api: RecursosDaInscricaoApi,
  identificacao: IdentificacaoDoRecurso,
) {
  return lerSituacaoGravada(api, identificacao).pipe(
    switchMap((situacao) => {
      if (!situacao.ok || modoDoRecurso(situacao.dado) === 'soLeitura')
        return of({ situacao, formulario: null });
      return api
        .obterFormulario(identificacao)
        .pipe(map((formulario) => ({ situacao, formulario })));
    }),
  );
}

function completarSituacao(
  api: RecursosDaInscricaoApi,
  identificacao: IdentificacaoDoRecurso,
  naLista: RecursoDaInscricaoDto,
): Observable<DesfechoDaLeitura<SituacaoLida>> {
  if (!naLista.recurso) return of(lido({ naLista, gravado: null }));
  return lerGravado(api, identificacao).pipe(
    map((gravado) => (gravado.ok ? lido({ naLista, gravado: gravado.dado }) : gravado)),
  );
}

export function lerCargaDoRecurso(
  api: RecursosDaInscricaoApi,
  identificacao: IdentificacaoDoRecurso,
): Observable<DesfechoDaLeitura<CargaDoRecurso>> {
  return lerNaLista(api, identificacao).pipe(
    switchMap((lista) => (lista.ok ? completarCarga(api, identificacao, lista.dado) : of(lista))),
  );
}

function completarCarga(
  api: RecursosDaInscricaoApi,
  identificacao: IdentificacaoDoRecurso,
  naLista: RecursoDaInscricaoDto,
): Observable<DesfechoDaLeitura<CargaDoRecurso>> {
  if (!naLista.podeApresentar && !naLista.podeAlterar)
    return of(lido({ naLista, gravado: null, formulario: null }));
  const gravado = naLista.podeAlterar ? lerGravado(api, identificacao) : of(lido(null));
  const formulario = api
    .obterFormulario(identificacao)
    .pipe(map((r) => (r.ok ? lido(r.data) : naoLido(r))));
  return forkJoin([gravado, formulario]).pipe(map(([g, f]) => juntarCarga(naLista, g, f)));
}

function juntarCarga(
  naLista: RecursoDaInscricaoDto,
  gravado: DesfechoDaLeitura<RecursoGravado | null>,
  formulario: DesfechoDaLeitura<FormularioDoRecursoDto>,
): DesfechoDaLeitura<CargaDoRecurso> {
  if (!gravado.ok) return gravado;
  return formulario.ok
    ? lido({ naLista, gravado: gravado.dado, formulario: formulario.dado })
    : formulario;
}
