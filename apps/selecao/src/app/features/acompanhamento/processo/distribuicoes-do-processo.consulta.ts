import { Injectable, computed, inject, linkedSignal, signal, type Signal } from '@angular/core';
import { PERMISSAO, PermissoesService, UserContextService } from '@uniplus/shared-auth/bootstrap';
import { ProblemI18nService, STATUS_HTTP, useApiResource } from '@uniplus/shared-core/http';
import {
  SELECAO_BASE_PATH,
  distribuicoesDoProcessoRequest,
  type DistribuicoesDoProcessoDto,
} from '@uniplus/shared-data/selecao';

export interface ProcessoDasDistribuicoes {
  readonly id: string;
  readonly situacao: { readonly codigo: string };
}

type DadosLidos = { readonly dados: DistribuicoesDoProcessoDto; readonly consultadoEm: string };
export type SituacaoDasDistribuicoes =
  | { readonly estado: 'aguardando' | 'permissoes-indisponiveis' | 'sem-acesso' | 'lendo' }
  | { readonly estado: 'recusado' | 'nao-encontrado' }
  | { readonly estado: 'falha'; readonly mensagem: string; readonly anterior: DadosLidos | null }
  | ({ readonly estado: 'lido' } & DadosLidos);

function dataFormatada(data: string): string {
  return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(
    new Date(data),
  );
}

@Injectable()
export class DistribuicoesDoProcessoConsulta {
  private readonly permissoes = inject(PermissoesService);
  private readonly usuario = inject(UserContextService);
  private readonly i18n = inject(ProblemI18nService);
  private readonly basePath = inject(SELECAO_BASE_PATH);
  private readonly entrada = signal<Signal<ProcessoDasDistribuicoes> | null>(null);
  private readonly processo = computed(() => this.entrada()?.() ?? null);
  private readonly acesso = computed(() => this.verificarAcesso());
  private readonly chave = computed(() => {
    const processo = this.processo();
    const usuario = this.usuario.user()?.id ?? null;
    return processo !== null && this.acesso() === 'permitido'
      ? JSON.stringify([processo.id, usuario])
      : null;
  });
  private readonly recurso = useApiResource<DistribuicoesDoProcessoDto>(() => {
    const chave = this.chave();
    const processo = this.processo();
    const usuario = this.usuario.user()?.id ?? null;
    return processo === null || chave !== JSON.stringify([processo.id, usuario])
      ? undefined
      : distribuicoesDoProcessoRequest(this.basePath, processo.id);
  });
  private readonly anterior = linkedSignal({
    source: () => ({
      chave: this.chave(),
      dados: this.recurso.data(),
      status: this.recurso.problem()?.status,
    }),
    computation: (fonte, anterior): DadosLidos | null => {
      if (fonte.chave === null || anterior === undefined || anterior.source.chave !== fonte.chave)
        return null;
      if (this.recusa(fonte.status)) return null;
      return fonte.dados === null
        ? anterior.value
        : { dados: fonte.dados, consultadoEm: dataFormatada(fonte.dados.consultadoEm) };
    },
  });
  readonly situacao = computed<SituacaoDasDistribuicoes>(() => this.situacaoAtual());

  definirProcesso(processo: Signal<ProcessoDasDistribuicoes>): void {
    this.entrada.set(processo);
  }

  atualizar(): boolean {
    return this.acesso() === 'permitido' && !this.recurso.isLoading() && this.recurso.reload();
  }

  tentarNovamente(): boolean {
    return this.situacao().estado === 'falha' && this.atualizar();
  }

  private verificarAcesso():
    | 'aguardando'
    | 'permissoes-indisponiveis'
    | 'sem-acesso'
    | 'permitido' {
    const estado = this.permissoes.estado();
    if (estado === 'indisponivel') return 'permissoes-indisponiveis';
    if (estado !== 'carregada' || this.processo() === null) return 'aguardando';
    const codigo =
      this.processo()?.situacao.codigo === 'RASCUNHO'
        ? PERMISSAO.selecao.processosConfigurar
        : PERMISSAO.selecao.processosAcompanhar;
    return this.permissoes.tem(codigo) ? 'permitido' : 'sem-acesso';
  }

  private recusa(status: number | undefined): boolean {
    return (
      status === STATUS_HTTP.NAO_AUTENTICADO ||
      status === STATUS_HTTP.SEM_PERMISSAO ||
      status === STATUS_HTTP.NAO_ENCONTRADO
    );
  }

  private situacaoAtual(): SituacaoDasDistribuicoes {
    const acesso = this.acesso();
    const anterior = this.anterior();
    if (acesso !== 'permitido') return { estado: acesso };
    if (this.recurso.isLoading()) return { estado: 'lendo' };
    return this.situacaoDaResposta(anterior);
  }

  private situacaoDaResposta(anterior: DadosLidos | null): SituacaoDasDistribuicoes {
    const problema = this.recurso.problem();
    if (problema?.status === STATUS_HTTP.NAO_ENCONTRADO) return { estado: 'nao-encontrado' };
    if (this.recusa(problema?.status)) return { estado: 'recusado' };
    if (problema !== null || this.recurso.error() !== undefined)
      return {
        estado: 'falha',
        mensagem: problema ? this.i18n.resolve(problema).title : this.i18n.semResposta().title,
        anterior,
      };
    return anterior === null ? { estado: 'lendo' } : { estado: 'lido', ...anterior };
  }
}
