import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
} from '@angular/core';
import { ListaPorCursor } from '@uniplus/shared-core/http';
import { PERMISSAO, PermissoesService } from '@uniplus/shared-auth/bootstrap';
import {
  INGRESSO_BASE_PATH,
  convocacoesDaChamadaRequest,
  type ConvocacaoDaChamadaDto,
  type FaseDeChamadas,
} from '@uniplus/shared-data/ingresso';
import {
  PagerComponent,
  EstadoDaLeituraComponent,
  IndisponivelPeloMotivoDirective,
} from '@uniplus/shared-ui/components';
import { acompanharListaNaTela } from './lista-na-tela';
import { vinculoNaoSeAplica } from './vinculo-nao-se-aplica';
import { VerificacaoDosVinculos } from './verificacao-dos-vinculos';

/** Convocados de uma chamada publicada, para quem pode consultá-los. */
@Component({
  selector: 'ing-convocados-da-chamada',
  standalone: true,
  imports: [EstadoDaLeituraComponent, PagerComponent, IndisponivelPeloMotivoDirective],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './convocados-da-chamada.component.html',
})
export class ConvocadosDaChamadaComponent {
  readonly chamada = input.required<FaseDeChamadas & { readonly chamadaId: string }>();
  readonly envioEncerrado = input(false);

  private readonly basePath = inject(INGRESSO_BASE_PATH);
  private readonly elemento = inject<ElementRef<HTMLElement>>(ElementRef);

  protected readonly podeVer = inject(PermissoesService).temAlguma(
    PERMISSAO.ingresso.convocacoesConsultar,
  );
  protected readonly lista = new ListaPorCursor<ConvocacaoDaChamadaDto>({
    escopo: computed(() => (this.podeVer ? this.chamada().chamadaId : null)),
    pedido: (pagina) => convocacoesDaChamadaRequest(this.chamada(), this.basePath, pagina),
  });
  protected readonly tela = acompanharListaNaTela(
    this.lista,
    () => this.elemento.nativeElement.querySelector('h2'),
    computed(() => {
      const chamada = this.chamada();
      return `${chamada.processoSeletivoId}|${chamada.faseId}|${chamada.chamadaId}`;
    }),
  );
  private readonly pediuAtualizacao = linkedSignal({
    source: this.chamada,
    computation: () => false,
  });
  protected readonly falhaNaAtualizacao = computed(
    () =>
      this.pediuAtualizacao() &&
      !this.lista.carregando() &&
      this.lista.situacao().estado !== 'lido',
  );
  protected readonly verificacao = new VerificacaoDosVinculos(this.chamada, () => {
    this.pediuAtualizacao.set(true);
    this.lista.reler();
  });
  protected readonly listaJaLida = linkedSignal({
    source: () => ({ chamada: this.chamada().chamadaId, resposta: this.lista.resposta() }),
    computation: (atual, anterior) =>
      atual.resposta?.ok === true || (atual.chamada === anterior?.source.chamada && anterior.value),
  });
  protected readonly naoSeAplica = linkedSignal({
    source: () => ({ chamada: this.chamada().chamadaId, itens: this.lista.itens() }),
    computation: (atual, anterior) =>
      vinculoNaoSeAplica(atual.itens) ||
      (atual.chamada === anterior?.source.chamada && anterior.value),
  });
  protected readonly ofereceVerificacao = computed(() => {
    const situacao = this.tela.leitura.situacao();
    const recusada = situacao === 'nao-encontrada' || situacao === 'acesso-negado';
    return this.listaJaLida() && !recusada && !this.naoSeAplica();
  });
  protected readonly mostraVinculos = computed(
    () => !this.naoSeAplica() && this.lista.itens().some((item) => item.vinculoAtivo != null),
  );

  constructor() {
    this.manterFocoAoRetirarAcao();
    effect(() => {
      if (
        this.pediuAtualizacao() &&
        !this.lista.carregando() &&
        this.lista.situacao().estado === 'lido'
      ) {
        this.pediuAtualizacao.set(false);
      }
    });
  }

  /** O botão que sai da tela leva o foco consigo: ele passa ao título da seção. */
  private manterFocoAoRetirarAcao(): void {
    effect(() => {
      if (this.ofereceVerificacao() && !this.envioEncerrado()) return;
      const secao = this.elemento.nativeElement;
      const botao = secao.querySelector('#ing-verificar-vinculos');
      if (botao && botao === document.activeElement) secao.querySelector('h2')?.focus();
    });
  }
}
