import { HttpResourceRequest } from '@angular/common/http';
import { computed, inject, linkedSignal, signal, type Signal } from '@angular/core';
import { PERMISSAO, PermissoesService, UserContextService } from '@uniplus/shared-auth/bootstrap';
import { ProblemI18nService, STATUS_HTTP, useApiResource } from '@uniplus/shared-core/http';
import { SELECAO_BASE_PATH } from '@uniplus/shared-data/selecao';

export interface ProcessoDaConsulta {
  readonly id: string;
  readonly situacao: { readonly codigo: string };
}

export interface DadosLidos<TDados> {
  readonly dados: TDados;
  readonly consultadoEm: string;
}

export type SituacaoDaConsulta<TDados> =
  | { readonly estado: 'aguardando' | 'permissoes-indisponiveis' | 'sem-acesso' | 'lendo' }
  | { readonly estado: 'recusado' | 'nao-encontrado' }
  | {
      readonly estado: 'falha';
      readonly mensagem: string;
      readonly anterior: DadosLidos<TDados> | null;
    }
  | ({ readonly estado: 'lido' } & DadosLidos<TDados>);

function dataFormatada(data: string): string {
  return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(
    new Date(data),
  );
}

/**
 * A leitura de um dado do processo que a aba Acompanhamento mostra com instante da consulta e
 * atualização manual. Decide, pela situação do processo, a permissão exigida (configurar em
 * rascunho, acompanhar fora dele), descarta o que veio de outro processo ou de outra pessoa e
 * guarda a última leitura boa quando uma atualização falha. Cada tipo de dado só informa o pedido.
 */
export abstract class ConsultaDeLeituraDoProcesso<
  TDados extends { readonly consultadoEm: string },
> {
  private readonly permissoes = inject(PermissoesService);
  private readonly usuario = inject(UserContextService);
  private readonly i18n = inject(ProblemI18nService);
  private readonly basePath = inject(SELECAO_BASE_PATH);
  private readonly entrada = signal<Signal<ProcessoDaConsulta> | null>(null);
  private readonly processo = computed(() => this.entrada()?.() ?? null);
  private readonly acesso = computed(() => this.verificarAcesso());
  private readonly chave = computed(() => {
    const processo = this.processo();
    const usuario = this.usuario.user()?.id ?? null;
    return processo !== null && this.acesso() === 'permitido'
      ? JSON.stringify([processo.id, usuario])
      : null;
  });
  private readonly recurso = useApiResource<TDados>(() => {
    const chave = this.chave();
    const processo = this.processo();
    const usuario = this.usuario.user()?.id ?? null;
    return processo === null || chave !== JSON.stringify([processo.id, usuario])
      ? undefined
      : this.pedido(this.basePath, processo.id);
  });
  private readonly anterior = linkedSignal({
    source: () => ({
      chave: this.chave(),
      dados: this.recurso.data(),
      status: this.recurso.problem()?.status,
    }),
    computation: (fonte, anterior): DadosLidos<TDados> | null => {
      if (fonte.chave === null || anterior === undefined || anterior.source.chave !== fonte.chave)
        return null;
      if (this.recusa(fonte.status)) return null;
      return fonte.dados === null
        ? anterior.value
        : { dados: fonte.dados, consultadoEm: dataFormatada(fonte.dados.consultadoEm) };
    },
  });
  readonly situacao = computed<SituacaoDaConsulta<TDados>>(() => this.situacaoAtual());
  readonly emEspera = computed(() => {
    const estado = this.situacao().estado;
    return estado === 'lendo' || estado === 'aguardando';
  });

  protected abstract pedido(basePath: string, id: string): HttpResourceRequest;

  definirProcesso(processo: Signal<ProcessoDaConsulta>): void {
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

  private situacaoAtual(): SituacaoDaConsulta<TDados> {
    const acesso = this.acesso();
    const anterior = this.anterior();
    if (acesso !== 'permitido') return { estado: acesso };
    if (this.recurso.isLoading()) return { estado: 'lendo' };
    return this.situacaoDaResposta(anterior);
  }

  private situacaoDaResposta(anterior: DadosLidos<TDados> | null): SituacaoDaConsulta<TDados> {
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
