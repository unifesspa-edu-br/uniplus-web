import { Injectable, computed, inject, signal } from '@angular/core';
import {
  ListaPorCursor,
  ProblemI18nService,
  textoDaFalhaDaLeitura,
  useApiResource,
} from '@uniplus/shared-core/http';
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
import { ehImpedimentoPorInscricao, ehRecusaDeAcesso } from '../../acesso/recusa-de-acesso';
import { BuscaNosCadastros } from './busca-nos-cadastros';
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
  atribuidaAMim: null,
};

export const CADASTROS_POR_PAGINA = 20;
export const OPCOES_DE_CADASTROS_POR_PAGINA = [CADASTROS_POR_PAGINA, 50, 100];

@Injectable()
export class EstadoDaAnalise {
  private readonly capacidades = inject(CapacidadesNaBancaDoProcesso);
  private readonly trabalho = inject(TRABALHO_DA_BANCA);
  private readonly basePath = inject(SELECAO_BASE_PATH);
  private readonly problemI18n = inject(ProblemI18nService);
  private readonly local = signal<LocalDaBancaDeAvaliacao | null>(null);
  private readonly acessoPelaDesignacao = signal<AcessoAAnalise>('verificando');
  private geracao = 0;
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
  readonly busca = new BuscaNosCadastros((termo) => {
    const local = this.localPermitido();
    return local ? { local, filtro: this.filtro(), termo } : undefined;
  });
  /** O que a tabela mostra: o resultado da busca ou a página da lista. */
  readonly cadastros = computed(() =>
    this.busca.ativa() ? this.busca.itens() : this.lista.itens(),
  );
  readonly carregando = computed(() =>
    this.busca.ativa() ? this.busca.carregando() : this.lista.carregando(),
  );
  /** O que está em tela foi lido de novo com sucesso, sem leitura em curso. */
  readonly relida = computed(() => {
    const lida = this.busca.ativa()
      ? this.busca.respondida()
      : this.lista.situacao().estado === 'lido';
    return !this.carregando() && lida;
  });
  private readonly leituraDoResumo = useApiResource<ResumoDosCadastrosDaBancaDto>(() => {
    const local = this.localPermitido();
    return local ? resumoDosCadastrosDaBancaRequest(this.basePath, local) : undefined;
  });
  readonly resumo = this.leituraDoResumo.data;
  readonly carregandoResumo = this.leituraDoResumo.isLoading;
  readonly falhaDoResumo = computed(() =>
    ehRecusaDeAcesso(this.leituraDoResumo.problem())
      ? null
      : textoDaFalhaDaLeitura(this.leituraDoResumo, this.problemI18n),
  );
  readonly linhas = computed(() => {
    const leitura = { resumo: this.resumo(), agora: new Date(), trabalho: this.trabalho };
    return this.cadastros().map((item) => linhaDoCadastro(item, leitura));
  });
  readonly acesso = computed<AcessoAAnalise>(() => {
    const problemas = [this.lista.problem(), this.busca.problem(), this.leituraDoResumo.problem()];
    const recusa = problemas.find(ehRecusaDeAcesso);
    if (!recusa) return this.acessoPelaDesignacao();
    return ehImpedimentoPorInscricao(recusa) ? 'inscrito' : 'sem-acesso';
  });

  constructor() {
    this.lista.limite.set(CADASTROS_POR_PAGINA);
  }

  iniciar(local: LocalDaBancaDeAvaliacao): void {
    this.filtro.set(SEM_FILTRO);
    this.busca.limpar();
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

  /** Relê o que está em tela e as regras da banca, abandonando o que ainda estiver em leitura. */
  atualizar(): void {
    this.lista.reler();
    this.busca.reler();
    this.leituraDoResumo.reler();
  }

  recarregarResumo(): boolean {
    return this.leituraDoResumo.reload();
  }

  private escopoDaLista(): string | null {
    const local = this.localPermitido();
    return local ? JSON.stringify([local, this.filtro()]) : null;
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
