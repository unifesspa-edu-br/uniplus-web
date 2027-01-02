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
  model,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  DocumentosEAtosDoProcessoApi,
  type ConferenciaDoResultadoPreliminar,
} from '@uniplus/shared-data/selecao';
import { AlertComponent, ConfirmDialogComponent } from '@uniplus/shared-ui/components';
import { formatarDataBr, idsDeDescricao } from '@uniplus/shared-utils';
import { filter, firstValueFrom } from 'rxjs';
import { lerDatasPrevistas, modoComDatas, type LeituraDasDatas } from './datas-previstas';
import { itemDo, type ModoDaPublicacao } from './modo-da-publicacao';
import { textosDaPublicacao } from './publicacao-da-chamada';

@Component({
  selector: 'sel-confirmacao-de-publicacao-antecipada',
  standalone: true,
  imports: [ReactiveFormsModule, AlertComponent, ConfirmDialogComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './confirmacao-de-publicacao-antecipada.component.html',
})
export class ConfirmacaoDePublicacaoAntecipadaComponent {
  private readonly api = inject(DocumentosEAtosDoProcessoApi);
  private readonly injector = inject(Injector);
  readonly processoId = input.required<string>();
  readonly modo = input<ModoDaPublicacao | null>(null);
  readonly semResposta = input(false);
  readonly aberto = model(false);
  readonly confirmado = output<void>();
  /** A releitura mostrou que já não se publica: a confirmação fecha e devolve os motivos. */
  readonly recusada = output<readonly string[]>();
  protected readonly item = computed(() => itemDo(this.modo()));
  private readonly conferenciaRelida = signal<ConferenciaDoResultadoPreliminar | null>(null);
  protected readonly textos = computed(() => {
    const modo = this.modo();
    const conferencia = this.conferenciaRelida();
    const relido = modo?.tipo === 'chamada' && conferencia ? { ...modo, conferencia } : modo;
    return textosDaPublicacao(relido);
  });
  protected readonly avisoAtual = signal<string | null>(null);
  protected readonly aviso = computed(() =>
    this.exigeLeitura() ? this.avisoAtual() : (this.item()?.avisoAntesDePublicar ?? null),
  );
  protected readonly exigeLeitura = computed(
    () => !this.semResposta() && modoComDatas(this.modo()) !== null,
  );
  protected readonly idsDeDescricao = idsDeDescricao;
  readonly motivo = signal<string | null>('Lendo as datas previstas.');
  protected readonly inicio = signal<string | null>(null);
  protected readonly fim = signal<string | null>(null);
  protected readonly erro = signal(false);
  protected readonly confirmacao = new FormControl(false, { nonNullable: true });
  protected readonly formatar = formatarDataBr;
  private readonly areaDeLeitura = viewChild<ElementRef<HTMLElement>>('areaDeLeitura');
  private readonly controle = viewChild<ElementRef<HTMLInputElement>>('controle');
  private leitura = 0;

  constructor() {
    this.confirmacao.valueChanges
      .pipe(filter(Boolean), takeUntilDestroyed())
      .subscribe(() => this.erro.set(false));
    effect((onCleanup) => {
      const processo = this.processoId();
      const modo = modoComDatas(this.modo());
      const exigeLeitura = this.exigeLeitura();
      untracked(() => this.limpar());
      if (this.aberto() && exigeLeitura && modo) {
        untracked(() => void this.consultar(processo, modo));
      }
      onCleanup(() => this.leitura++);
    });
  }

  protected reler(): void {
    this.areaDeLeitura()?.nativeElement.focus();
    this.limpar();
    const modo = modoComDatas(this.modo());
    if (modo) void this.consultar(this.processoId(), modo);
  }

  protected confirmar(): void {
    if (this.exigeLeitura() && !this.validar()) return;
    this.aberto.set(false);
    this.confirmado.emit();
  }

  private validar(): boolean {
    if (this.motivo()) return false;
    if (!this.antecipada() || this.confirmacao.value) return true;
    this.erro.set(true);
    this.focarConfirmacao();
    return false;
  }

  private focarConfirmacao(): void {
    const alvo = this.controle()?.nativeElement;
    const foco = document.activeElement;
    const leitura = this.leitura;
    const modo = this.modo();
    afterNextRender(
      () => {
        if (this.podeFocarConfirmacao(alvo, foco, leitura, modo)) alvo?.focus();
      },
      { injector: this.injector },
    );
  }

  private podeFocarConfirmacao(
    alvo: HTMLInputElement | undefined,
    foco: Element | null,
    leitura: number,
    modo: ModoDaPublicacao | null,
  ): boolean {
    if (!this.aberto() || !this.exigeLeitura() || !this.erro() || this.confirmacao.value)
      return false;
    if (this.leitura !== leitura || this.modo() !== modo) return false;
    return (
      this.antecipada() &&
      this.controle()?.nativeElement === alvo &&
      document.activeElement === foco
    );
  }

  protected antecipada(): boolean {
    const inicio = this.inicio();
    return inicio !== null && Date.parse(inicio) > Date.now();
  }

  private limpar(): void {
    this.leitura++;
    this.confirmacao.reset(false);
    this.erro.set(false);
    this.avisoAtual.set(null);
    this.conferenciaRelida.set(null);
    this.inicio.set(null);
    this.fim.set(null);
    this.motivo.set('Lendo as datas previstas.');
  }

  private async consultar(
    processo: string,
    modo: NonNullable<ReturnType<typeof modoComDatas>>,
  ): Promise<void> {
    const leitura = this.leitura;
    try {
      const datas = await firstValueFrom(lerDatasPrevistas(this.api, processo, modo));
      if (leitura === this.leitura) this.receber(datas);
    } catch {
      if (leitura === this.leitura) this.falhou();
    }
  }

  private receber(datas: LeituraDasDatas): void {
    if (datas.tipo === 'falhou') return this.falhou();
    if (datas.tipo === 'recusada') return this.recusar(datas.mensagens);
    this.conferenciaRelida.set(datas.conferencia);
    this.avisoAtual.set(datas.aviso);
    this.inicio.set(datas.inicio);
    this.fim.set(datas.fim);
    this.motivo.set(null);
  }

  /** Fecha antes de avisar: aberta, a releitura da página a faria ler de novo, sem fim. */
  private recusar(mensagens: readonly string[]): void {
    this.aberto.set(false);
    this.recusada.emit(mensagens);
  }

  private falhou(): void {
    this.motivo.set('Não foi possível ler as datas previstas ou calcular o prazo do recurso.');
  }
}
