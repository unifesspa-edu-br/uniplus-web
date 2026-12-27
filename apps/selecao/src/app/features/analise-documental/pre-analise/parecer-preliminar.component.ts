import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import type { ParecerPreliminarDoRascunhoDto } from '@uniplus/shared-data/selecao';
import {
  ConfirmDialogComponent,
  IndisponivelPeloMotivoDirective,
  SelectComponent,
  TextareaComponent,
  levarOFocoARecusa,
} from '@uniplus/shared-ui/components';

import { GravacaoDoRascunho } from '../cadastro/gravacao-do-rascunho';
import { LeituraDoCadastro } from '../cadastro/leitura-do-cadastro';
import { podeDescartarAlteracao } from '../cadastro/mudancas-por-gravar';
import { CHAVE_DO_PARECER } from '../cadastro/partes-do-rascunho';
import { opcoesDosMotivos } from '../../comum-das-bancas/opcoes-dos-motivos';
import { AtosDaPreAnalise } from './atos-da-pre-analise';
import { acompanharEdicao } from './edicao-da-pre-analise';
import {
  EscritoNoRascunhoComponent,
  motivoPorExtenso,
  type EscritoNoRascunho,
} from './escrito-no-rascunho.component';
import { GravadoDepoisComponent } from './gravado-depois.component';
import { LIMITE_DO_PARECER, ParecerPreliminarEmPreparo } from './parecer-preliminar-em-preparo';
import { PedidoDeReenvioEmPreparo } from './pedido-de-reenvio-em-preparo';

/** O parecer que a banca pode escrever à pessoa candidata. Só o botão de gravar o cria. */
@Component({
  selector: 'sel-parecer-preliminar',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    ConfirmDialogComponent,
    EscritoNoRascunhoComponent,
    GravadoDepoisComponent,
    IndisponivelPeloMotivoDirective,
    SelectComponent,
    TextareaComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './parecer-preliminar.component.html',
  styles: `
    .parecer__acoes {
      display: flex;
      flex-wrap: wrap;
      gap: var(--space-2);
    }
  `,
})
export class ParecerPreliminarComponent {
  private readonly leitura = inject(LeituraDoCadastro);
  private readonly gravacao = inject(GravacaoDoRascunho);
  private readonly atos = inject(AtosDaPreAnalise);
  private readonly injector = inject(Injector);
  private readonly area = viewChild.required<ElementRef<HTMLElement>>('area');
  protected readonly preenchimento = inject(ParecerPreliminarEmPreparo).preenchimento;
  protected readonly idDoMotivoGeral = inject(PedidoDeReenvioEmPreparo).idDoMotivoGeral;
  protected readonly editavel = acompanharEdicao();
  protected readonly idDaSecao = 'sel-parecer-preliminar';
  protected readonly idDaAjuda = 'sel-parecer-preliminar-ajuda';
  protected readonly idDoMotivo = 'sel-parecer-preliminar-motivo';
  protected readonly confirmando = signal(false);
  protected readonly aviso = signal('');
  private readonly conferido = signal(false);
  private readonly motivos = computed(() => this.leitura.cadastro()?.preAnalise?.motivos ?? []);
  protected readonly opcoes = computed(() => opcoesDosMotivos(this.motivos()));
  private readonly parecer = computed(() => this.gravacao.parecer.emTela()[CHAVE_DO_PARECER]);
  private readonly gravado = computed(() => this.gravacao.parecer.gravado()[CHAVE_DO_PARECER]);
  private readonly situacao = computed(() => this.gravacao.parecer.situacoes()[CHAVE_DO_PARECER]);
  protected readonly rascunho = computed(() => {
    const parecer = this.parecer();
    const situacao = this.situacaoExibida();
    if (!parecer && !situacao) return null;
    const gravado = this.porExtenso(this.gravado());
    return { escrito: this.porExtenso(parecer), gravado, situacao };
  });
  private readonly recusaDoMotivo = computed(() => {
    const parecer = this.parecer();
    if (!parecer || !this.preenchimento.corresponde(parecer)) return '';
    return this.gravacao.motivoDoParecerRecusado() ?? this.atos.erroDoMotivoDoParecer(parecer);
  });
  protected readonly erroNaConclusao = computed(() => {
    const erro = this.atos.erroDoParecer(this.parecer());
    return this.formularioVisivel() ? erro.replace(this.recusaDoMotivo(), '').trim() : erro;
  });
  protected readonly formularioVisivel = computed(
    () => this.preenchimento.aberto() && this.editavel(),
  );
  protected readonly falhou = computed(() => this.situacao()?.situacao === 'falha');
  protected readonly gravadoDepois = computed(() => {
    const mudou = this.formularioVisivel() && this.preenchimento.gravadoMudou(this.gravado());
    return mudou && !this.falhou() ? { gravado: this.porExtenso(this.gravado()) } : null;
  });
  protected readonly gravando = computed(
    () => this.preenchimento.confirmado() !== null && !!this.situacao() && !this.falhou(),
  );
  protected readonly podeAlterar = computed(() => !!this.parecer() && this.motivos().length > 0);
  protected readonly podeDescartar = computed(() => podeDescartarAlteracao(this.situacao()));
  protected readonly podeRetirar = computed(() => !!this.parecer() && !this.podeDescartar());
  protected readonly contador = computed(
    () => `${this.preenchimento.caracteres()} de ${LIMITE_DO_PARECER} caracteres`,
  );

  constructor() {
    effect(() => {
      if (this.consta()) untracked(() => this.concluir());
    });
    effect(() => {
      if (this.falhou()) untracked(() => this.aviso.set(''));
    });
  }

  protected erroDoMotivo(): string {
    const falta =
      this.conferido() && this.preenchimento.campos.controls.motivoId.hasError('required');
    return falta ? 'Escolha o motivo do parecer preliminar.' : this.recusaDoMotivo();
  }

  private situacaoExibida() {
    const situacao = this.situacao();
    if (!situacao || situacao.situacao !== 'falha' || !this.formularioVisivel()) return situacao;
    return { ...situacao, motivo: situacao.motivo.replace(this.recusaDoMotivo(), '').trim() };
  }

  protected erroDoTexto(): string {
    const excede = this.preenchimento.campos.controls.texto.hasError('maxlength');
    return excede ? `Use no máximo ${LIMITE_DO_PARECER} caracteres.` : '';
  }

  protected abrir(): void {
    if (this.motivos().length === 0) return;
    this.aviso.set('');
    this.preenchimento.abrir(this.motivos(), this.parecer(), this.gravado());
    this.focar(() => document.getElementById(this.idDoMotivo));
  }

  protected gravar(): void {
    if (this.gravando()) return;
    this.conferido.set(true);
    const parecer = this.preenchimento.confirmar();
    if (!parecer) {
      levarOFocoARecusa(this.injector, this.idDaSecao);
      return;
    }
    this.aviso.set('Gravando o parecer preliminar.');
    this.gravacao.escreverParecer(parecer);
  }

  /** O que já foi passado à gravação continua nela: descarta-se só o que está no formulário. */
  protected fechar(): void {
    this.encerrarOFormulario();
    this.aviso.set('');
  }

  protected retirar(): void {
    this.gravacao.escreverParecer(null);
    this.focar(() => this.area().nativeElement);
  }

  protected descartar(): void {
    this.gravacao.descartarAlteracaoDoParecer();
    this.focar(() => this.area().nativeElement);
  }

  private readonly consta = computed(() => {
    return this.preenchimento.constaGravado(this.gravado(), this.situacao());
  });

  private concluir(): void {
    this.encerrarOFormulario();
    this.aviso.set('Parecer preliminar gravado.');
  }

  /** O foco só muda de lugar se estava no formulário, que sai da tela. */
  private encerrarOFormulario(): void {
    const area = this.area().nativeElement;
    this.conferido.set(false);
    this.preenchimento.fechar();
    if (area.contains(document.activeElement)) this.focar(() => area);
  }

  private focar(destino: () => HTMLElement | null): void {
    afterNextRender(() => destino()?.focus(), { injector: this.injector });
  }

  private porExtenso(
    parecer: ParecerPreliminarDoRascunhoDto | undefined,
  ): EscritoNoRascunho | null {
    if (!parecer) return null;
    const motivo = motivoPorExtenso(this.gravacao.rotulos().motivos, parecer.motivoId);
    return { motivo, texto: parecer.texto ?? undefined };
  }
}
