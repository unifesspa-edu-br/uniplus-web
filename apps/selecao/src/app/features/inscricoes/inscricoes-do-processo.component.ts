import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  untracked,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import {
  PermissoesService,
  UserContextService,
  idDaContaAutenticada,
} from '@uniplus/shared-auth/bootstrap';
import {
  SELECAO_BASE_PATH,
  inscricoesDoProcessoRequest,
  type InscricaoDoProcessoDto,
} from '@uniplus/shared-data/selecao';
import { varianteDaSituacaoDaInscricao } from '@uniplus/shared-inscricao/situacao-da-inscricao';
import {
  acompanharLeitura,
  AlertComponent,
  DEFAULT_PAGE_SIZE_OPTIONS,
  EmptyStateComponent,
  FalhaDeLeituraComponent,
  IconButtonComponent,
  IndicadorDaLeituraDirective,
  ListFooterComponent,
  SpinnerComponent,
  TagComponent,
} from '@uniplus/shared-ui/components';
import { DateBrPipe } from '@uniplus/shared-ui/pipes';

import { PERMISSOES_DAS_INSCRICOES_DO_PROCESSO } from '../../acesso/permissoes-das-telas';
import { OfertasEscolhidasComponent } from './ofertas-escolhidas.component';
import { ListaPorCursor } from '@uniplus/shared-core/http';
import { colunasDaInscricao, linhaDaInscricao } from './campos-da-inscricao';

/** Se a conta pode ver a lista: `verificando` enquanto as permissões carregam. */
type AcessoALista = 'verificando' | 'negado' | 'concedido';

/**
 * As inscrições enviadas do processo seletivo, para quem as opera, no conteúdo da aba Inscrições
 * do acompanhamento: o cabeçalho, a trilha e o retorno são da página que a contém.
 *
 * Só consulta com a permissão de consultar inscrições; a API ainda decide por processo e unidade, e
 * a recusa dela (403) é dita como acesso negado. Mostra só o que a API devolve em cada linha: a
 * visibilidade de cada campo é decisão dela, e a tela não a deduz de permissão. Campo omitido fica
 * vazio, sem marca; a coluna que nenhuma linha da página traz não aparece.
 */
@Component({
  selector: 'sel-inscricoes-do-processo',
  standalone: true,
  imports: [
    NgTemplateOutlet,
    AlertComponent,
    DateBrPipe,
    EmptyStateComponent,
    FalhaDeLeituraComponent,
    IconButtonComponent,
    IndicadorDaLeituraDirective,
    ListFooterComponent,
    OfertasEscolhidasComponent,
    SpinnerComponent,
    TagComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './inscricoes-do-processo.component.html',
  styleUrl: './inscricoes-do-processo.component.css',
})
export class InscricoesDoProcessoComponent {
  readonly processoId = input.required<string>();

  private readonly permissoes = inject(PermissoesService);
  /** A permissão de consultar abre a consulta; sem ela (ou sem a lista das permissões) nada é pedido. */
  private readonly permitida = computed(
    () =>
      this.permissoes.estado() === 'carregada' &&
      this.permissoes.temAlguma(...PERMISSOES_DAS_INSCRICOES_DO_PROCESSO),
  );

  private readonly usuario = inject(UserContextService);
  private readonly basePath = inject(SELECAO_BASE_PATH);
  private readonly escopo = computed(() => {
    const pessoa = idDaContaAutenticada(this.usuario);
    return this.permitida() && pessoa !== null ? `${pessoa}|${this.processoId()}` : null;
  });
  protected readonly lista = new ListaPorCursor<InscricaoDoProcessoDto>({
    escopo: this.escopo,
    pedido: (janela) => inscricoesDoProcessoRequest(this.basePath, this.processoId(), janela),
  });
  protected readonly opcoesLimite = DEFAULT_PAGE_SIZE_OPTIONS;

  protected readonly leitura = acompanharLeitura({
    falha: computed(() => {
      const situacao = this.lista.situacao();
      return situacao.estado === 'falha' ? situacao.mensagem : null;
    }),
    pendente: this.lista.carregando,
    recarregar: () => this.lista.tentarNovamente(),
    registro: this.processoId,
    destino: () => document.getElementById('insc-page-titulo'),
    recusada: computed(() => {
      const estado = this.lista.situacao().estado;
      return estado === 'nao-encontrado' || estado === 'acesso-negado';
    }),
  });

  protected readonly acesso = computed<AcessoALista>(() => {
    const estado = this.permissoes.estado();
    if (estado === 'pendente' || estado === 'carregando') return 'verificando';
    const recusada = this.lista.situacao().estado === 'acesso-negado';
    return this.permitida() && !recusada ? 'concedido' : 'negado';
  });

  protected readonly varianteDaSituacaoDaInscricao = varianteDaSituacaoDaInscricao;

  protected readonly linhas = computed(() => this.lista.itens().map(linhaDaInscricao));
  protected readonly colunas = computed(() => colunasDaInscricao(this.linhas()));

  constructor() {
    effect(() => {
      if (!this.permitida()) untracked(() => this.lista.descartar());
    });
  }

  protected aoTrocarLimite(valor: number | null): void {
    if (valor !== null) this.lista.trocarLimite(valor);
  }
}
