import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { UserContextService, idDaContaAutenticada } from '@uniplus/shared-auth/bootstrap';
import { ListaPorCursor } from '@uniplus/shared-core/http';
import {
  SELECAO_BASE_PATH,
  pessoasDoResultadoPreliminarRequest,
  type ChamadaDoResultado,
  type PessoaDoResultadoPreliminar,
} from '@uniplus/shared-data/selecao';
import {
  AlertComponent,
  DEFAULT_PAGE_SIZE_OPTIONS,
  EmptyStateComponent,
  FalhaDeLeituraComponent,
  ListFooterComponent,
  acompanharLeitura,
} from '@uniplus/shared-ui/components';

import { anuncioDaLista } from '../../classificacao/anuncio-da-lista';
import {
  linhaDaPessoa,
  temAnalises,
  temNumeroDeInscricao,
  temParticipacao,
} from './linhas-das-pessoas';
import { TabelaDasPessoasDoResultadoComponent } from './tabela-das-pessoas.component';

const PESSOAS = { um: 'pessoa', varios: 'pessoas' };

/** As pessoas convocadas na chamada, na ordem do número de inscrição, página a página. */
@Component({
  selector: 'sel-pessoas-do-resultado',
  standalone: true,
  imports: [
    AlertComponent,
    EmptyStateComponent,
    FalhaDeLeituraComponent,
    ListFooterComponent,
    TabelaDasPessoasDoResultadoComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './pessoas-do-resultado.component.html',
  styleUrl: './secao-da-conferencia.css',
})
export class PessoasDoResultadoComponent {
  readonly chamada = input.required<ChamadaDoResultado>();
  /** A conferência está sendo relida: até ela autorizar, nada se pede desta lista. */
  readonly suspensa = input.required<boolean>();

  private readonly basePath = inject(SELECAO_BASE_PATH);
  private readonly usuario = inject(UserContextService);

  /** A conta entra no escopo para as linhas de uma não aparecerem para outra. */
  private readonly escopo = computed(() => {
    const conta = idDaContaAutenticada(this.usuario);
    if (conta === null) return null;
    const { processoId, faseId, chamadaId, produtoId } = this.chamada();
    return [conta, processoId, faseId, chamadaId, produtoId].join('|');
  });
  protected readonly lista = new ListaPorCursor<PessoaDoResultadoPreliminar>({
    escopo: this.escopo,
    pedido: (pagina) => pessoasDoResultadoPreliminarRequest(this.basePath, this.chamada(), pagina),
  });

  /** A API deixou de reconhecer o resultado ou o acesso: as linhas já lidas saem da tela. */
  protected readonly semAcesso = computed(() => {
    const { estado } = this.lista.situacao();
    return estado === 'nao-encontrado' || estado === 'acesso-negado';
  });
  protected readonly comNumero = computed(() => temNumeroDeInscricao(this.lista.itens()));
  protected readonly comParticipacao = computed(() => temParticipacao(this.lista.itens()));
  protected readonly comAnalises = computed(() => temAnalises(this.lista.itens()));
  protected readonly linhas = computed(() => this.lista.itens().map(linhaDaPessoa));
  protected readonly anuncio = computed(() => anuncioDaLista(this.lista, PESSOAS));
  protected readonly leitura = acompanharLeitura({
    falha: computed(() => {
      const situacao = this.lista.situacao();
      return situacao.estado === 'falha' ? situacao.mensagem : null;
    }),
    pendente: this.lista.carregando,
    recarregar: () => this.lista.tentarNovamente(),
    registro: computed(() => {
      const chamada = this.chamada();
      return `${chamada.processoId}|${chamada.faseId}|${chamada.chamadaId}|${chamada.produtoId}`;
    }),
    destino: () => document.getElementById('pessoas-titulo'),
    recusada: this.semAcesso,
  });
  protected readonly opcoesLimite = DEFAULT_PAGE_SIZE_OPTIONS;
  /** O `id` do texto, já na tela, que diz por que a paginação está indisponível. */
  protected readonly motivoDaPaginacaoIndisponivel = computed(() => {
    if (this.suspensa()) return 'conferencia-em-andamento';
    return this.lista.carregando() ? 'pessoas-anuncio' : null;
  });

  /** Volta à primeira página e lê de novo. */
  recomecar(): void {
    // Descartar impede que as linhas de um acesso recusado voltem enquanto a nova leitura corre; na
    // primeira página ele não pede de novo, e quem pede é o recomeço.
    if (this.semAcesso()) this.lista.descartar();
    this.lista.recomecar();
  }

  protected voltarAoInicio(): void {
    this.recomecar();
    document.getElementById('pessoas-titulo')?.focus();
  }

  protected aoTrocarLimite(valor: number | null): void {
    if (valor !== null) this.lista.trocarLimite(valor);
  }
}
