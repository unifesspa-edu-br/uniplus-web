import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  Injector,
  computed,
  effect,
  inject,
  input,
  model,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { toSignal } from '@angular/core/rxjs-interop';
import type { ProblemDetails } from '@uniplus/shared-core/http';
import type { LocalDaDecisao } from '@uniplus/shared-data/selecao';
import {
  acompanharLeitura,
  AlertComponent,
  DialogComponent,
  IndisponivelPeloMotivoDirective,
  FalhaDeLeituraComponent,
  SelectComponent,
  ehRecusaDoCampo,
  erroDoCampo,
  levarOFocoARecusa,
  RecusaNoDialogoComponent,
  recusaVista,
} from '@uniplus/shared-ui/components';
import { bloqueioComMotivo } from '../processo-seletivo/wizard/shared/bloqueio-com-motivo';
import { MotivoDaIndisponibilidadeComponent } from '../processo-seletivo/wizard/shared/motivo-da-indisponibilidade/motivo-da-indisponibilidade.component';
import { AtoDoParecer } from './ato-do-parecer';
import { identificacaoSemNumero } from './identificacao-sem-numero';
import { motivosDoDialogo } from './motivos-do-dialogo';
import { MotivosDoParecer } from './motivos-do-parecer';
import { ParecerEmConjunto, type EscopoDoParecer } from './parecer-em-conjunto';
import { identificadoresDasRazoes, TEXTO_CARREGANDO_DOS_MOTIVOS } from './razoes-do-parecer';
import { razoesDoBotaoEmConjunto, razoesDoCampoEmConjunto } from './razoes-do-parecer-em-conjunto';
import {
  mudouConfiguracao,
  TEXTO_DA_RESPOSTA_INCERTA_DO_PARECER,
  TEXTO_DO_RESULTADO_JA_PUBLICADO,
} from './recusas-do-ato';

const CAMPO_DO_MOTIVO = 'motivoId';
let semente = 0;

@Component({
  selector: 'sel-parecer-em-conjunto-dialog',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    AlertComponent,
    DialogComponent,
    IndisponivelPeloMotivoDirective,
    FalhaDeLeituraComponent,
    SelectComponent,
    RecusaNoDialogoComponent,
    MotivoDaIndisponibilidadeComponent,
  ],
  providers: [MotivosDoParecer],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './parecer-em-conjunto-dialog.component.html',
})
export class ParecerEmConjuntoDialogComponent {
  readonly local = input.required<LocalDaDecisao>();
  readonly escopo = input.required<EscopoDoParecer>();
  readonly descricaoDoEscopo = input.required<string>();
  readonly quantidade = input.required<number>();
  /** O identificador do texto que diz por que os campos do ato ainda não permitem confirmar. */
  readonly impedimento = input<string | null>(null);
  readonly aberto = model(false);
  readonly decidido = output<number>();
  readonly mudouAConfiguracao = output<void>();
  readonly resultadoFoiPublicado = output<void>();
  /** A API recusou o pedido: a tela do ato decide se precisa ler os dados de novo. */
  readonly recusado = output<ProblemDetails>();
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);
  private notificadas = 0;
  private readonly ato: AtoDoParecer = inject(AtoDoParecer);
  protected readonly textos = this.ato.textos.emConjunto;
  protected readonly textoDoResultadoPublicado = TEXTO_DO_RESULTADO_JA_PUBLICADO;
  protected readonly catalogo = motivosDoDialogo();
  protected readonly leitura = acompanharLeitura({
    falha: this.catalogo.erro,
    pendente: this.catalogo.carregando,
    recarregar: () => this.catalogo.recarregar(),
    destino: () => document.getElementById(this.idDoCorpo),
  });
  protected readonly servico = inject(ParecerEmConjunto);
  protected readonly idDoCorpo = `sel-deferir-conjunto-${++semente}`;
  protected readonly identificacaoSemNumero = identificacaoSemNumero;
  protected readonly textoIncerto = TEXTO_DA_RESPOSTA_INCERTA_DO_PARECER;
  protected readonly motivo = new FormControl('', {
    nonNullable: true,
    validators: [Validators.required],
  });
  protected readonly quantidadeAtual = signal<number | null>(null);
  protected readonly repetindo = signal(false);
  protected readonly contagem = computed(() => this.quantidadeAtual() ?? this.quantidade());
  private readonly envioAtual = signal<{ descricao: string; quantidade: number } | null>(null);
  private readonly envioExibido = computed(() =>
    this.servico.incerta() || ['lendo', 'enviando', 'interrompido'].includes(this.servico.etapa())
      ? this.envioAtual()
      : null,
  );
  protected readonly contagemExibida = computed(
    () => this.envioExibido()?.quantidade ?? this.contagem(),
  );
  protected readonly descricaoExibida = computed(
    () => this.envioExibido()?.descricao ?? this.descricaoDoEscopo(),
  );
  protected readonly ocupado = computed(() => ['lendo', 'enviando'].includes(this.servico.etapa()));
  private readonly confirmacaoBloqueada = computed(
    () =>
      this.ocupado() ||
      (this.servico.etapa() === 'interrompido' && !this.recusaDoCampo()) ||
      this.contagem() === 0,
  );
  protected readonly recusa = computed(() =>
    recusaVista(this.servico.recusa(), this.ato.recusas.campoDoCodigo, this.ato.recusas.tabela),
  );
  protected readonly recusaDoCampo = computed(() =>
    ehRecusaDoCampo(
      this.servico.recusa(),
      this.ato.recusas.campoDoCodigo,
      this.ato.recusas.tabela,
      [CAMPO_DO_MOTIVO, ...(this.ato.camposDoDialogo?.() ?? [])],
    ),
  );
  protected readonly opcoes = computed(() =>
    this.catalogo.disponiveis().map((m) => ({ value: m.id, label: m.descricao })),
  );
  protected readonly confirmacao = computed(() =>
    this.textos.confirmacao(
      this.recusaDoCampo() ? this.servico.total() - this.servico.feitas() : this.contagemExibida(),
    ),
  );
  protected readonly identificadores = {
    ...identificadoresDasRazoes(this.idDoCorpo),
    progresso: `${this.idDoCorpo}-progresso`,
    falha: `${this.idDoCorpo}-falha`,
    escolhaOMotivo: `${this.idDoCorpo}-escolha-o-motivo`,
    interrompido: `${this.idDoCorpo}-interrompido`,
    resultadoPublicado: `${this.idDoCorpo}-resultado-publicado`,
  };
  protected readonly textoCarregandoOsMotivos = TEXTO_CARREGANDO_DOS_MOTIVOS;
  protected readonly semMotivoCadastrado = computed(
    () => !this.catalogo.carregando() && !this.catalogo.erro() && this.opcoes().length === 0,
  );
  private readonly valorDoMotivo = toSignal(this.motivo.valueChanges, {
    initialValue: this.motivo.value,
  });
  private readonly estadoDasRazoes = {
    ocupado: this.ocupado,
    incerta: this.servico.incerta,
    interrompidoSemIncerteza: () =>
      this.servico.etapa() === 'interrompido' && !this.servico.incerta() && !this.recusaDoCampo(),
    carregando: this.catalogo.carregando,
    falhaNaLeitura: () => !!this.catalogo.erro() && this.opcoes().length === 0,
    semMotivo: this.semMotivoCadastrado,
    motivoVazio: () =>
      (this.servico.etapa() !== 'interrompido' || this.recusaDoCampo()) &&
      !this.servico.incerta() &&
      this.contagem() > 0 &&
      !this.valorDoMotivo(),
  };
  private readonly dialogo = viewChild(DialogComponent);
  private readonly idDaOperacao = (): string | null => this.dialogo()?.idDaOperacao ?? null;
  protected readonly bloqueioDoBotao = bloqueioComMotivo([
    ...razoesDoBotaoEmConjunto(this.estadoDasRazoes, this.identificadores, this.idDaOperacao),
    {
      ativa: this.servico.resultadoPublicado,
      valor: () => this.identificadores.resultadoPublicado,
    },
    { ativa: () => this.impedimento() !== null, valor: () => this.impedimento() },
  ]);
  protected readonly bloqueioDoCampo = bloqueioComMotivo(
    razoesDoCampoEmConjunto(this.estadoDasRazoes, this.identificadores, this.idDaOperacao),
  );

  constructor() {
    effect(() => {
      if (this.aberto()) untracked(() => this.iniciar());
      else untracked(() => this.aoFechar());
    });
  }

  protected erroDeMotivo(): string {
    return erroDoCampo(this.recusa(), CAMPO_DO_MOTIVO, '');
  }

  protected async confirmar(): Promise<void> {
    if (this.confirmacaoBloqueada() || this.bloqueioDoBotao.bloqueado()) return;
    if (this.recusaDoCampo()) {
      // O envio corrigido leva só as que faltam; o diálogo passa a descrevê-lo.
      this.envioAtual.set({
        descricao: this.descricaoDoEscopo(),
        quantidade: this.servico.total() - this.servico.feitas(),
      });
      await this.servico.continuar(this.motivo.value);
    } else {
      await this.enviar();
    }
    this.terminar();
  }

  private async enviar(): Promise<void> {
    const escopo = this.escopo();
    const quantidade = this.quantidadeAtual();
    this.servico.recomecar();
    this.envioAtual.set({ descricao: this.descricaoDoEscopo(), quantidade: this.contagem() });
    await this.servico.executar(
      this.local(),
      this.motivo.value,
      escopo.tipo === 'filtro' && quantidade !== null ? { ...escopo, quantidade } : escopo,
    );
  }

  protected async repetir(): Promise<void> {
    if (this.ocupado()) return;
    this.repetindo.set(true);
    try {
      await this.servico.repetir();
    } finally {
      this.repetindo.set(false);
    }
    this.terminar();
  }

  protected fechar(): void {
    if (!this.ocupado()) this.aberto.set(false);
  }

  private terminar(): void {
    if (this.destroyRef.destroyed) return;
    if (this.servico.etapa() === 'interrompido') this.avisarRecusa();
    if (this.servico.etapa() === 'concluido') {
      this.aberto.set(false);
    } else if (this.servico.etapa() === 'contagem-mudou') {
      this.quantidadeAtual.set(this.servico.novaQuantidade());
    } else if (this.servico.recusa()) levarOFocoARecusa(this.injector, this.idDoCorpo);
  }

  private avisarRecusa(): void {
    const recusa = this.servico.recusa();
    if (mudouConfiguracao(recusa)) {
      this.notificarDecididas();
      this.mudouAConfiguracao.emit();
    } else if (recusa?.problema && !recusa.incerta) this.recusado.emit(recusa.problema);
  }

  private iniciar(): void {
    if (this.servico.incerta()) return;
    this.notificadas = 0;
    this.servico.recomecar();
    this.envioAtual.set(null);
    this.quantidadeAtual.set(null);
    this.motivo.reset();
    this.catalogo.carregar();
  }

  private aoFechar(): void {
    this.notificarDecididas();
    if (this.servico.resultadoPublicado()) this.resultadoFoiPublicado.emit();
    this.servico.recomecar();
  }

  private notificarDecididas(): void {
    const feitas = this.servico.feitas();
    if (feitas > this.notificadas) {
      this.notificadas = feitas;
      this.decidido.emit(feitas);
    }
  }
}
