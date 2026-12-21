import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  input,
  linkedSignal,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import type {
  ConflitoDoRetornoDoInepDto,
  EscopoDaEdicaoDoEnem,
} from '@uniplus/shared-data/selecao';
import {
  EscolhaComExplicacaoComponent,
  TextareaComponent,
  ValorEmConsultaComponent,
} from '@uniplus/shared-ui/components';
import { DateBrPipe } from '@uniplus/shared-ui/pipes';
import { AlertaDeRecusaComponent } from './alerta-de-recusa.component';
import { linhasEscolhiveis, nomeDoCurso, type CursoDoConflito } from './conflito-do-retorno';
import { DecisaoDoConflito, type ResultadoDaDecisao } from './decisao-do-conflito';
import { fraseDoMotivo, linhaPreMarcada, opcoesDaEscolha } from './escolha-do-conflito';
import type { RecusaExplicada } from './recusas-do-enem';

@Component({
  selector: 'sel-decisao-do-curso',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    EscolhaComExplicacaoComponent,
    TextareaComponent,
    ValorEmConsultaComponent,
    DateBrPipe,
    AlertaDeRecusaComponent,
  ],
  providers: [DecisaoDoConflito],
  templateUrl: './decisao-do-curso.component.html',
  styleUrl: './decisao-do-curso.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DecisaoDoCursoComponent {
  readonly conflito = input.required<ConflitoDoRetornoDoInepDto>();
  readonly curso = input.required<CursoDoConflito>();
  readonly escopo = input.required<EscopoDaEdicaoDoEnem>();
  readonly podeResolver = input.required<boolean>();
  readonly prefixoDoId = input.required<string>();
  private readonly chaveDoCurso = computed(() =>
    JSON.stringify([
      this.conflito().ocorrenciaId,
      this.curso().oferta.id,
      this.curso().decisaoVigente?.numeroDaLinha,
      this.curso().linhaIndicada,
    ]),
  );
  protected readonly escolha = linkedSignal({
    source: this.chaveDoCurso,
    computation: () => linhaPreMarcada(untracked(this.curso))?.toString() ?? '',
  });
  protected readonly opcoes = computed(() =>
    opcoesDaEscolha(this.curso()).map((opcao) => ({
      codigo: String(opcao.valor),
      rotulo: opcao.rotulo,
      descricao: opcao.descricao ?? undefined,
    })),
  );
  protected readonly justificativa = new FormControl('', { nonNullable: true });
  protected readonly erroEscolha = signal(false);
  protected readonly erroJustificativa = signal(false);
  protected readonly enviando = signal(false);
  protected readonly recusa = signal<RecusaExplicada | null>(null);
  protected readonly registrada = signal<{
    ocorrenciaId: string;
    numeroDaLinha: number;
    conflitoNaTela: ConflitoDoRetornoDoInepDto;
  } | null>(null);
  protected readonly registroNaTela = computed(() => {
    const registro = this.registrada();
    return registro?.ocorrenciaId === this.conflito().ocorrenciaId ? registro : null;
  });
  protected readonly desatualizada = computed(
    () => this.registroNaTela()?.conflitoNaTela === this.conflito(),
  );
  protected readonly nomeDoCurso = nomeDoCurso;
  protected readonly fraseDoMotivo = fraseDoMotivo;
  protected readonly linhasEscolhiveis = linhasEscolhiveis;
  private readonly registro = inject(DecisaoDoConflito);
  private readonly injector = inject(Injector);
  private readonly escolhaCampo = viewChild(EscolhaComExplicacaoComponent);
  private readonly alerta = viewChild(AlertaDeRecusaComponent);
  private readonly tituloVigente = viewChild<ElementRef<HTMLElement>>('tituloVigente');
  private readonly status = viewChild<ElementRef<HTMLElement>>('status');
  private readonly formulario = viewChild<ElementRef<HTMLElement>>('formulario');

  protected escolher(valor: string): void {
    this.escolha.set(valor);
    this.erroEscolha.set(false);
    this.recusa.set(null);
  }
  protected alterouJustificativa(): void {
    this.recusa.set(null);
    this.erroJustificativa.set(false);
  }
  protected async confirmar(): Promise<void> {
    if (this.enviando() || !this.validar()) return;
    this.enviando.set(true);
    try {
      await this.registrar();
    } finally {
      this.enviando.set(false);
    }
  }
  private async registrar(): Promise<void> {
    const ocorrenciaId = this.conflito().ocorrenciaId;
    const ofertaId = this.curso().oferta.id;
    const texto = this.justificativa.value;
    const resultado = await this.registro.registrar({
      escopo: this.escopo(),
      alvo: { ocorrenciaId, ofertaCursoId: ofertaId },
      numeroDaLinha: Number(this.escolha()),
      justificativa: texto.trim(),
      aoAceitar: (numeroDaLinha) => this.aceitar(ocorrenciaId, ofertaId, numeroDaLinha),
    });
    if (ocorrenciaId === this.conflito().ocorrenciaId && ofertaId === this.curso().oferta.id) {
      this.aplicar(resultado, texto);
    }
  }
  private aceitar(ocorrenciaId: string, ofertaId: string, numeroDaLinha: number): void {
    if (ocorrenciaId === this.conflito().ocorrenciaId && ofertaId === this.curso().oferta.id) {
      this.registrada.set({ ocorrenciaId, numeroDaLinha, conflitoNaTela: this.conflito() });
    }
  }
  private validar(): boolean {
    if (!this.escolha()) {
      this.erroEscolha.set(true);
      afterNextRender(() => this.escolhaCampo()?.focar(), { injector: this.injector });
      return false;
    }
    const texto = this.justificativa.value;
    if (texto.trim() && texto.length <= 500) return true;
    this.erroJustificativa.set(true);
    afterNextRender(() => this.formulario()?.nativeElement.querySelector('textarea')?.focus(), {
      injector: this.injector,
    });
    return false;
  }
  private aplicar(resultado: ResultadoDaDecisao, texto: string): void {
    if (resultado.estado === 'ignorada') return;
    if (resultado.estado === 'recusada') {
      this.recusa.set(resultado.recusa);
      afterNextRender(() => this.alerta()?.focar(), { injector: this.injector });
      return;
    }
    if (this.justificativa.value === texto) this.justificativa.reset();
    this.recusa.set(null);
    afterNextRender(() => (this.tituloVigente() ?? this.status())?.nativeElement.focus(), {
      injector: this.injector,
    });
  }
}
