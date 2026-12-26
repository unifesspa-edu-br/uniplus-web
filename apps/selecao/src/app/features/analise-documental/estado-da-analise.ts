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
  type CadastroDaBancaDto,
  type FiltroDosCadastros,
  type ResumoDosCadastrosDaBancaDto,
} from '@uniplus/shared-data/selecao';

import { ehRecusaDeAcesso } from '../../acesso/recusa-de-acesso';
import { AcessoAAnalise } from './acesso-a-analise';
import { BuscaNosCadastros } from './busca-nos-cadastros';
import { linhaDoCadastro } from './linha-do-cadastro';
import { TRABALHO_DA_BANCA } from './trabalho-da-banca';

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
  private readonly acesso = inject(AcessoAAnalise);
  private readonly trabalho = inject(TRABALHO_DA_BANCA);
  private readonly basePath = inject(SELECAO_BASE_PATH);
  private readonly problemI18n = inject(ProblemI18nService);
  readonly filtro = signal<FiltroDosCadastros>(SEM_FILTRO);
  private readonly localPermitido = computed(() =>
    this.acesso.situacao() === 'permitido' ? this.acesso.local() : null,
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
  /** A recusa de acesso que a lista, a busca ou o resumo receberam. */
  readonly recusaDaLeitura = computed(() => {
    const problemas = [this.lista.problem(), this.busca.problem(), this.leituraDoResumo.problem()];
    return problemas.find(ehRecusaDeAcesso) ?? null;
  });

  constructor() {
    this.lista.limite.set(CADASTROS_POR_PAGINA);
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
}
