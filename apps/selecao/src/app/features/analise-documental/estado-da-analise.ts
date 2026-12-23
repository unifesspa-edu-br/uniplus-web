import { Injectable, computed, inject, signal } from '@angular/core';
import { ProblemI18nService, useApiResource, type ProblemDetails } from '@uniplus/shared-core/http';
import {
  SELECAO_BASE_PATH,
  cadastrosDaBancaRequest,
  resumoDosCadastrosDaBancaRequest,
  type BancaDeAvaliacaoDto,
  type CadastroDaBancaDto,
  type FiltroDosCadastros,
  type LocalDaBancaDeAvaliacao,
  type ResumoDosCadastrosDaBancaDto,
} from '@uniplus/shared-data/selecao';

import { bancaDeAvaliacao } from '../../acesso/capacidades-na-banca';
import { CapacidadesNaBancaDoProcesso } from '../../acesso/capacidades-na-banca.service';
import { ListaPorCursor } from '../../lista-por-cursor/lista-por-cursor';
import { linhaDoCadastro } from './linha-do-cadastro';
import { TRABALHO_DA_BANCA } from './trabalho-da-banca';

/** `sem-acesso` cobre a banca inexistente e a sem acesso: a API responde o mesmo às duas. */
export type AcessoAAnalise =
  | 'verificando'
  | 'permitido'
  | 'sem-acesso'
  | 'inscrito'
  | 'indisponivel';

export const SEM_FILTRO: FiltroDosCadastros = {
  situacao: null,
  modalidade: null,
  chamadaId: null,
};
const CODIGO_DE_INSCRITO = 'uniplus.auth.impedido_por_inscricao_no_processo';

function ehRecusaDeAcesso(problema: ProblemDetails | null): problema is ProblemDetails {
  return problema?.status === 403 || problema?.status === 404;
}

@Injectable()
export class EstadoDaAnalise {
  private readonly capacidades = inject(CapacidadesNaBancaDoProcesso);
  private readonly trabalho = inject(TRABALHO_DA_BANCA);
  private readonly basePath = inject(SELECAO_BASE_PATH);
  private readonly problemI18n = inject(ProblemI18nService);
  private readonly local = signal<LocalDaBancaDeAvaliacao | null>(null);
  private readonly acessoPelaDesignacao = signal<AcessoAAnalise>('verificando');
  private geracao = 0;
  private readonly releiturasDoResumo = signal(0);
  readonly banca = signal<BancaDeAvaliacaoDto | null>(null);
  readonly filtro = signal<FiltroDosCadastros>(SEM_FILTRO);
  private readonly localPermitido = computed(() =>
    this.acessoPelaDesignacao() === 'permitido' ? this.local() : null,
  );
  readonly lista = new ListaPorCursor<CadastroDaBancaDto>({
    escopo: computed(() => this.escopoDaLista()),
    pedido: (pagina) => {
      const local = this.localPermitido();
      return local
        ? cadastrosDaBancaRequest(this.basePath, local, this.filtro(), pagina)
        : undefined;
    },
  });
  private readonly leituraDoResumo = useApiResource<ResumoDosCadastrosDaBancaDto>(() => {
    this.releiturasDoResumo();
    const local = this.localPermitido();
    return local ? resumoDosCadastrosDaBancaRequest(this.basePath, local) : undefined;
  });
  readonly resumo = this.leituraDoResumo.data;
  readonly carregandoResumo = this.leituraDoResumo.isLoading;
  readonly falhaDoResumo = computed(() => this.mensagemDaFalhaDoResumo());
  readonly linhas = computed(() => {
    const leitura = { resumo: this.resumo(), agora: new Date(), trabalho: this.trabalho };
    return this.lista.itens().map((item, indice) => linhaDoCadastro(item, indice + 1, leitura));
  });
  readonly acesso = computed<AcessoAAnalise>(() => {
    const recusa = [this.lista.problem(), this.leituraDoResumo.problem()].find(ehRecusaDeAcesso);
    if (!recusa) return this.acessoPelaDesignacao();
    return recusa.code === CODIGO_DE_INSCRITO ? 'inscrito' : 'sem-acesso';
  });

  iniciar(local: LocalDaBancaDeAvaliacao): void {
    this.filtro.set(SEM_FILTRO);
    this.local.set(local);
    void this.lerDesignacao(local);
  }

  tentarDeNovo(): void {
    const local = this.local();
    if (local) void this.lerDesignacao(local);
  }

  filtrar(mudanca: Partial<FiltroDosCadastros>): void {
    this.filtro.update((atual) => ({ ...atual, ...mudanca }));
  }

  /** Relê a página em tela e as regras da banca, abandonando o que ainda estiver em leitura. */
  atualizar(): void {
    this.lista.reler();
    if (!this.leituraDoResumo.reload()) {
      this.releiturasDoResumo.update((quantidade) => quantidade + 1);
    }
  }

  recarregarResumo(): boolean {
    return this.leituraDoResumo.reload();
  }

  private escopoDaLista(): string | null {
    const local = this.localPermitido();
    return local ? JSON.stringify([local, this.filtro()]) : null;
  }

  private mensagemDaFalhaDoResumo(): string | null {
    const problema = this.leituraDoResumo.problem();
    if (problema) {
      return ehRecusaDeAcesso(problema) ? null : this.problemI18n.resolve(problema).title;
    }
    return this.leituraDoResumo.error() ? this.problemI18n.semResposta().title : null;
  }

  private async lerDesignacao(local: LocalDaBancaDeAvaliacao): Promise<void> {
    const geracao = ++this.geracao;
    this.acessoPelaDesignacao.set('verificando');
    this.banca.set(null);
    const leitura = await this.capacidades.ler(local.processoId, true);
    if (geracao !== this.geracao) return;
    if (leitura.estado !== 'lida') {
      const semResposta = leitura.estado === 'indisponivel';
      this.acessoPelaDesignacao.set(semResposta ? 'indisponivel' : 'sem-acesso');
      return;
    }
    this.admitir(bancaDeAvaliacao(leitura.capacidades, local));
  }

  /** A banca da rota só vale se for do trabalho desta tela. */
  private admitir(daRota: BancaDeAvaliacaoDto | null): void {
    const banca = daRota && this.trabalho.atende(daRota) ? daRota : null;
    this.banca.set(banca);
    this.acessoPelaDesignacao.set(banca ? 'permitido' : 'sem-acesso');
  }
}
