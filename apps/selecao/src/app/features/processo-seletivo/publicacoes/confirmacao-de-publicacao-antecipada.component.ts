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
import { isApiOk } from '@uniplus/shared-core/http';
import {
  DocumentosEAtosDoProcessoApi,
  type FaseComProdutosPrevistosDto,
  type ProdutoPrevistoDto,
} from '@uniplus/shared-data/selecao';
import { AlertComponent, ConfirmDialogComponent } from '@uniplus/shared-ui/components';
import { formatarDataBr, idsDeDescricao } from '@uniplus/shared-utils';
import { filter, firstValueFrom, type ObservedValueOf } from 'rxjs';
import { itemDo, type ModoDaPublicacao } from './modo-da-publicacao';
import { ehResultado } from './previstos-do-edital';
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
  protected readonly item = computed(() => itemDo(this.modo()));
  protected readonly textos = computed(() => textosDaPublicacao(this.modo()));
  protected readonly avisoAtual = signal<string | null>(null);
  protected readonly aviso = computed(() =>
    this.exigeLeitura() ? this.avisoAtual() : (this.item()?.avisoAntesDePublicar ?? null),
  );
  protected readonly exigeLeitura = computed(() => {
    const modo = this.modo();
    return (
      !this.semResposta() &&
      modo?.tipo === 'previsto' &&
      modo.corrigido === null &&
      ehResultado(modo.item)
    );
  });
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
      const modo = this.modo();
      const exigeLeitura = this.exigeLeitura();
      untracked(() => this.limpar());
      if (this.aberto() && exigeLeitura && modo?.tipo === 'previsto') {
        untracked(() => void this.consultar(processo, modo.faseId, modo.item));
      }
      onCleanup(() => this.leitura++);
    });
  }

  protected reler(): void {
    this.areaDeLeitura()?.nativeElement.focus();
    this.limpar();
    const modo = this.modo();
    if (modo?.tipo === 'previsto') void this.consultar(this.processoId(), modo.faseId, modo.item);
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
    this.inicio.set(null);
    this.fim.set(null);
    this.motivo.set('Lendo as datas previstas.');
  }

  private async consultar(
    processo: string,
    faseId: string,
    item: ProdutoPrevistoDto,
  ): Promise<void> {
    const leitura = this.leitura;
    try {
      const resposta = await firstValueFrom(this.api.obterProdutosPrevistos(processo));
      if (leitura !== this.leitura) return;
      this.validarRespostaDaConsulta(resposta, faseId, item);
    } catch {
      if (leitura === this.leitura) this.falhou();
    }
  }

  private validarRespostaDaConsulta(
    resposta: ObservedValueOf<ReturnType<DocumentosEAtosDoProcessoApi['obterProdutosPrevistos']>>,
    faseId: string,
    item: ProdutoPrevistoDto,
  ): void {
    if (!isApiOk(resposta)) return this.falhou();
    const fase = resposta.data.fases.find((valor) => valor.id === faseId);
    const atual = fase && this.encontrar(fase, item.id);
    if (!fase || !atual || atual.ato !== null || atual.ciclo !== item.ciclo) return this.falhou();
    this.receber(fase, atual);
  }

  private encontrar(fase: FaseComProdutosPrevistosDto, id: string): ProdutoPrevistoDto | undefined {
    return [...fase.produtos, ...fase.etapas.flatMap((etapa) => etapa.produtos)].find(
      (item) => item.id === id,
    );
  }

  private receber(fase: FaseComProdutosPrevistosDto, item: ProdutoPrevistoDto): void {
    const inicio = fase.inicioDaFase;
    const prazo = item.prazoPrevistoDoRecurso;
    if (inicio === undefined || (inicio !== null && !Number.isFinite(Date.parse(inicio))))
      return this.falhou();
    if (!this.prazoValido(item)) return this.falhou();
    this.avisoAtual.set(item.avisoAntesDePublicar ?? null);
    this.inicio.set(inicio);
    this.fim.set(item.cabeRecurso && prazo ? prazo.fim : null);
    this.motivo.set(null);
  }

  private prazoValido(item: ProdutoPrevistoDto): boolean {
    const prazo = item.prazoPrevistoDoRecurso;
    if (typeof item.cabeRecurso !== 'boolean' || prazo === undefined) return false;
    if (!item.cabeRecurso) return true;
    return prazo !== null && Number.isFinite(Date.parse(prazo.fim));
  }

  private falhou(): void {
    this.motivo.set('Não foi possível ler as datas previstas ou calcular o prazo do recurso.');
  }
}
