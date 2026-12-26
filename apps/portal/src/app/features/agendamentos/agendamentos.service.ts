import { Injectable, inject } from '@angular/core';
import { STATUS_HTTP, ehRecusaDefinitiva, type ApiResult } from '@uniplus/shared-core/http';
import {
  InscricoesApi,
  SituacaoInscricaoCodigo,
  type MinhaInscricaoDto,
  type SessaoDaInscricaoDto,
} from '@uniplus/shared-data/selecao';
import { catchError, forkJoin, map, of, switchMap, tap, timeout, type Observable } from 'rxjs';

import { sessaoNaAgenda, type SessaoNaAgenda } from './sessao-na-agenda';

const INSCRICAO_NAO_ENCONTRADA = 'uniplus.selecao.inscricao.nao_encontrada';
/** Sem resposta neste prazo, a consulta vale como falha, e a tela deixa de esperar por ela. */
export const PRAZO_DA_CONSULTA_EM_MS = 30_000;

export interface AgendaDaPessoa {
  readonly sessoes: readonly SessaoNaAgenda[];
  /** Nomes dos processos cujas sessões não puderam ser consultadas. */
  readonly processosSemResposta: readonly string[];
  /** A API recusou a lista de inscrições: o que foi lido antes sai da tela. */
  readonly recusada?: boolean;
}

interface LeituraDoProcesso {
  readonly sessoes: readonly SessaoNaAgenda[];
  readonly processoSemResposta: string | null;
}

/** As sessões das bancas em todos os processos em que a pessoa tem inscrição enviada. */
@Injectable()
export class AgendamentosService {
  private readonly api = inject(InscricoesApi);
  /**
   * O que cada processo já respondeu: uma falha passageira posterior não tira da tela o que foi
   * lido. A recusa definitiva tira.
   */
  private readonly jaLidas = new Map<string, readonly SessaoNaAgenda[]>();

  /** `null` quando as inscrições não puderam ser listadas: nada se pode afirmar das sessões. */
  consultar(): Observable<AgendaDaPessoa | null> {
    return this.api.minhas().pipe(
      timeout(PRAZO_DA_CONSULTA_EM_MS),
      switchMap((resultado) => this.agendaDaResposta(resultado)),
      catchError(() => of(null)),
    );
  }

  private agendaDaResposta(
    resultado: ApiResult<readonly MinhaInscricaoDto[]>,
  ): Observable<AgendaDaPessoa | null> {
    if (resultado.ok) return this.agendaDas(resultado.data);
    if (!ehRecusaDefinitiva(resultado.problem)) return of(null);
    this.jaLidas.clear();
    return of({ ...agendaDe([]), recusada: true });
  }

  private esquecerOsQueSairam(enviadas: readonly MinhaInscricaoDto[]): void {
    const vigentes = new Set(enviadas.map(({ processoSeletivoId }) => processoSeletivoId));
    for (const id of this.jaLidas.keys()) if (!vigentes.has(id)) this.jaLidas.delete(id);
  }

  private agendaDas(inscricoes: readonly MinhaInscricaoDto[]): Observable<AgendaDaPessoa> {
    const enviadas = inscricoes.filter(
      ({ situacao }) => situacao.codigo === SituacaoInscricaoCodigo.ENVIADA,
    );
    this.esquecerOsQueSairam(enviadas);
    // `forkJoin` de lista vazia termina sem emitir nada.
    if (enviadas.length === 0) return of(agendaDe([]));
    return forkJoin(enviadas.map((inscricao) => this.lerProcesso(inscricao))).pipe(map(agendaDe));
  }

  private lerProcesso(inscricao: MinhaInscricaoDto): Observable<LeituraDoProcesso> {
    const id = inscricao.processoSeletivoId;
    const processo = inscricao.nomeDoProcesso ?? 'Processo seletivo';
    return this.api.sessoesDaBanca(id).pipe(
      timeout(PRAZO_DA_CONSULTA_EM_MS),
      tap((resultado) => this.esquecerSeRecusado(id, resultado)),
      map((resultado) => sessoesNaAgenda(sessoesRecebidas(resultado), processo, id)),
      catchError(() => of(undefined)),
      map((sessoes) => this.leituraDe(id, processo, sessoes)),
    );
  }

  private esquecerSeRecusado(processoId: string, resultado: ApiResult<unknown>): void {
    if (!resultado.ok && ehRecusaDefinitiva(resultado.problem)) this.jaLidas.delete(processoId);
  }

  private leituraDe(
    processoId: string,
    processo: string,
    sessoes: readonly SessaoNaAgenda[] | undefined,
  ): LeituraDoProcesso {
    if (sessoes === undefined) {
      const antigas = this.jaLidas.get(processoId) ?? [];
      const naoConfirmadas = antigas.map((sessao) => ({ ...sessao, naoConfirmada: true }));
      return { sessoes: naoConfirmadas, processoSemResposta: processo };
    }
    this.jaLidas.set(processoId, sessoes);
    return { sessoes, processoSemResposta: null };
  }
}

/** `undefined` quando o processo não respondeu; sem inscrição ativa nele, não há sessão. */
function sessoesRecebidas(
  resultado: ApiResult<readonly SessaoDaInscricaoDto[]>,
): readonly SessaoDaInscricaoDto[] | undefined {
  if (resultado.ok) return resultado.data;
  const semInscricao =
    resultado.status === STATUS_HTTP.NAO_ENCONTRADO &&
    resultado.problem.code === INSCRICAO_NAO_ENCONTRADA;
  return semInscricao ? [] : undefined;
}

/** A API não identifica a sessão: vale a etapa, numerada se repetir, que não muda com o horário. */
function sessoesNaAgenda(
  recebidas: readonly SessaoDaInscricaoDto[] | undefined,
  processo: string,
  processoId: string,
): readonly SessaoNaAgenda[] | undefined {
  const vezes = new Map<string, number>();
  return recebidas?.map((sessao) => {
    const vez = (vezes.get(sessao.nomeDaEtapa) ?? 0) + 1;
    vezes.set(sessao.nomeDaEtapa, vez);
    return sessaoNaAgenda(sessao, processo, `${processoId}:${sessao.nomeDaEtapa}:${vez}`);
  });
}

function agendaDe(leituras: readonly LeituraDoProcesso[]): AgendaDaPessoa {
  return {
    sessoes: leituras.flatMap(({ sessoes }) => sessoes).sort(porInicioEProcesso),
    processosSemResposta: leituras.flatMap(({ processoSemResposta }) => processoSemResposta ?? []),
  };
}

function porInicioEProcesso(primeira: SessaoNaAgenda, segunda: SessaoNaAgenda): number {
  return (
    Date.parse(primeira.inicio) - Date.parse(segunda.inicio) ||
    primeira.processo.localeCompare(segunda.processo, 'pt-BR')
  );
}
