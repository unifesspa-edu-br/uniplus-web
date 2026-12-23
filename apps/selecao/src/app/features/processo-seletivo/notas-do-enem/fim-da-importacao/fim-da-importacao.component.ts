import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import type { EtapaDaImportacao } from '@uniplus/shared-data/selecao';
import {
  AlertComponent,
  FalhaDeLeituraComponent,
  IndicadorDaLeituraDirective,
  IndisponivelPeloMotivoDirective,
  SpinnerComponent,
} from '@uniplus/shared-ui/components';
import { DateBrPipe } from '@uniplus/shared-ui/pipes';
import { ConfirmacaoECalculoComponent } from './confirmacao-e-calculo.component';
import { ConfirmarFimDaImportacaoDialogComponent } from './confirmar-fim-da-importacao-dialog.component';
import { ImpedimentosEAvisosComponent } from './impedimentos-e-avisos.component';
import { LeituraDaImportacao } from './leitura-da-importacao';
import { ResumoDaImportacaoComponent } from './resumo-da-importacao.component';
import { TEXTOS } from './textos-do-fim-da-importacao';

let semente = 0;

/**
 * O fim da importação das notas do ENEM: o resumo de todas as edições, o que impede confirmar, a
 * última confirmação e o cálculo da classificação que ela inicia.
 */
@Component({
  selector: 'sel-fim-da-importacao',
  standalone: true,
  imports: [
    AlertComponent,
    ConfirmacaoECalculoComponent,
    ConfirmarFimDaImportacaoDialogComponent,
    DateBrPipe,
    FalhaDeLeituraComponent,
    ImpedimentosEAvisosComponent,
    IndicadorDaLeituraDirective,
    IndisponivelPeloMotivoDirective,
    ResumoDaImportacaoComponent,
    SpinnerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './fim-da-importacao.component.html',
  styleUrl: './fim-da-importacao.css',
})
export class FimDaImportacaoComponent {
  readonly etapa = input.required<EtapaDaImportacao>();
  private readonly titulo = viewChild<ElementRef<HTMLElement>>('titulo');
  protected readonly TEXTOS = TEXTOS;
  protected readonly leitura = new LeituraDaImportacao(
    this.etapa,
    () => this.titulo()?.nativeElement,
  );

  private readonly injector = inject(Injector);
  private readonly botao = viewChild<ElementRef<HTMLButtonElement>>('confirmar');
  protected readonly confirmando = signal(false);
  private readonly idBase = `sel-fim-da-importacao-${++semente}`;
  protected readonly idDaFalha = `${this.idBase}-falha`;
  protected readonly idDoAndamento = `${this.idBase}-andamento`;
  protected readonly idDoMotivo = `${this.idBase}-motivo`;

  /** O botão existe para quem pode confirmar e enquanto não há confirmação que valha. */
  protected readonly ofereceConfirmar = computed(() => {
    const situacao = this.leitura.situacao();
    return situacao?.contaPodeConfirmar === true && situacao.confirmacao?.vale !== true;
  });

  /** `id` do texto que diz por que não dá para confirmar agora; nulo quando dá. */
  protected readonly motivoDaIndisponibilidade = computed(() => {
    const pendencia = this.leitura.pendencia();
    if (pendencia !== null) return pendencia === 'falhou' ? this.idDaFalha : this.idDoAndamento;
    return this.leitura.situacao()?.impedimentos.length ? this.idDoMotivo : null;
  });

  constructor() {
    effect(() => {
      if (this.leitura.situacao() === null) untracked(() => this.descartarConfirmacao());
    });
  }

  protected atualizar(): void {
    if (!this.leitura.lendo()) this.leitura.atualizar();
  }

  protected abrirConfirmacao(): void {
    if (this.motivoDaIndisponibilidade() === null) this.confirmando.set(true);
  }

  /** O foco volta sozinho ao botão; se ele saiu da tela, vai para o título da seção. */
  protected aoFecharConfirmacao(aberto: boolean): void {
    this.confirmando.set(aberto);
    if (aberto) return;
    afterNextRender(
      () => {
        if (this.botao() === undefined) this.focarTitulo();
      },
      { injector: this.injector },
    );
  }

  /** Sem a situação, o diálogo sai da tela sem avisar que fechou, e não pode reabrir sozinho. */
  private descartarConfirmacao(): void {
    if (!this.confirmando()) return;
    this.confirmando.set(false);
    this.focarTitulo();
  }

  /** Confirmada, o botão vai sair da tela com a releitura. */
  protected focarTitulo(): void {
    afterNextRender(() => this.titulo()?.nativeElement.focus(), { injector: this.injector });
  }
}
