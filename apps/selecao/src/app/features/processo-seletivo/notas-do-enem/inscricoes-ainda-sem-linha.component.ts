import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  untracked,
} from '@angular/core';
import { PermissoesService } from '@uniplus/shared-auth/bootstrap';
import { SELECAO_BASE_PATH, inscricoesAindaSemLinhaRequest } from '@uniplus/shared-data/selecao';
import {
  acompanharLeitura,
  AlertComponent,
  DEFAULT_PAGE_SIZE_OPTIONS,
  EmptyStateComponent,
  FalhaDeLeituraComponent,
  IndicadorDaLeituraDirective,
  ListFooterComponent,
  SpinnerComponent,
} from '@uniplus/shared-ui/components';
import { PERMISSOES_DAS_NOTAS_DO_ENEM_DO_PROCESSO } from '../../../acesso/permissoes-das-telas';
import { colunasDaInscricao, linhaDaInscricao } from '../../inscricoes/campos-da-inscricao';
import { ListaDeInscricoesPorCursor } from '../../inscricoes/lista-de-inscricoes-por-cursor';
import { OfertasEscolhidasComponent } from '../../inscricoes/ofertas-escolhidas.component';
import { NotasDoEnemDoProcesso } from './notas-do-enem-do-processo.service';

@Component({
  selector: 'sel-inscricoes-ainda-sem-linha',
  standalone: true,
  imports: [
    AlertComponent,
    EmptyStateComponent,
    FalhaDeLeituraComponent,
    IndicadorDaLeituraDirective,
    ListFooterComponent,
    OfertasEscolhidasComponent,
    SpinnerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './inscricoes-ainda-sem-linha.component.html',
  styleUrl: '../../inscricoes/inscricoes-do-processo.component.css',
})
export class InscricoesAindaSemLinhaComponent {
  private readonly permissoes = inject(PermissoesService);
  private readonly notas = inject(NotasDoEnemDoProcesso);
  private readonly basePath = inject(SELECAO_BASE_PATH);
  private readonly permitida = computed(
    () =>
      this.permissoes.estado() === 'carregada' &&
      this.permissoes.temAlguma(...PERMISSOES_DAS_NOTAS_DO_ENEM_DO_PROCESSO),
  );
  private readonly escopo = computed(() => {
    const escolhido = this.notas.escolhidoDeRetorno();
    return this.permitida() && escolhido !== null
      ? `${escolhido.processoId}|${escolhido.etapaId}|${escolhido.edicao}`
      : null;
  });
  readonly lista = new ListaDeInscricoesPorCursor({
    escopo: this.escopo,
    pedido: (janela) => {
      const escolhido = this.notas.escolhidoDeRetorno();
      return escolhido === null
        ? undefined
        : inscricoesAindaSemLinhaRequest(this.basePath, escolhido, janela);
    },
  });
  protected readonly acesso = computed(() => {
    const estado = this.permissoes.estado();
    if (estado === 'pendente' || estado === 'carregando') return 'verificando';
    return this.permitida() && this.lista.situacao().estado !== 'acesso-negado'
      ? 'concedido'
      : 'negado';
  });
  protected readonly linhas = computed(() => this.lista.inscricoes().map(linhaDaInscricao));
  protected readonly colunas = computed(() => colunasDaInscricao(this.linhas()));
  protected readonly opcoesLimite = DEFAULT_PAGE_SIZE_OPTIONS;
  protected readonly leitura = acompanharLeitura({
    falha: computed(() => {
      const situacao = this.lista.situacao();
      if (situacao.estado === 'nao-encontrado') return 'A edição não está disponível.';
      return situacao.estado === 'falha' ? situacao.mensagem : null;
    }),
    pendente: this.lista.carregando,
    recarregar: () => this.lista.tentarNovamente(),
    destino: () => document.getElementById('inscricoes-sem-linha-titulo'),
    recusada: computed(() => this.lista.situacao().estado === 'acesso-negado'),
  });

  constructor() {
    effect(() => {
      if (!this.permitida()) untracked(() => this.lista.descartar());
    });
  }

  protected aoTrocarLimite(valor: number | null): void {
    if (valor !== null) this.lista.trocarLimite(valor);
  }
}
