import { HttpClient } from '@angular/common/http';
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
} from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { NotificationService } from '@uniplus/shared-core/notifications';
import {
  PortariasApi,
  SELECAO_BASE_PATH,
  type PedidoDePortaria,
} from '@uniplus/shared-data/selecao';
import {
  DialogComponent,
  IndisponivelPeloMotivoDirective,
  RecusaNoDialogoComponent,
  SpinnerComponent,
  erroDoCampo,
  levarOFocoARecusa,
  recusaVista,
} from '@uniplus/shared-ui/components';
import { diaNoFuso } from '@uniplus/shared-utils';

import { EnviosDasBancas } from '../envios-das-bancas';
import { TEXTO_DA_RESPOSTA_INCERTA, TEXTO_DO_ENVIO_SEM_RESPOSTA } from '../recusas-da-composicao';
import { lerAnalisesDoProcesso, type AnaliseParaPortaria } from './analises-do-processo';
import {
  FALTAM_AS_ANALISES,
  FALTA_A_DATA,
  FALTA_O_NUMERO,
  RECUSAS_DA_PORTARIA,
  SEM_ANALISE_PARA_PORTARIA,
} from './textos-da-portaria';

const CAMPO_DA_RECUSA = {
  numero_invalido: 'numero',
  numero_repetido: 'numero',
  data_invalida: 'data',
  analise_invalida: 'analises',
};

let semente = 0;

/** Cadastra a portaria com número, data e as análises que ela cobre. */
@Component({
  selector: 'sel-portaria-dialog',
  imports: [
    DialogComponent,
    IndisponivelPeloMotivoDirective,
    ReactiveFormsModule,
    RecusaNoDialogoComponent,
    SpinnerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './portaria-dialog.component.html',
  styleUrl: './portarias.css',
})
export class PortariaDialogComponent {
  readonly processoId = input.required<string>();
  readonly faseIds = input.required<readonly string[]>();
  readonly aberto = model(false);
  readonly atualizar = output<void>();

  private readonly api = inject(PortariasApi);
  private readonly http = inject(HttpClient);
  private readonly basePath = inject(SELECAO_BASE_PATH);
  private readonly envios = inject(EnviosDasBancas);
  private readonly notificacoes = inject(NotificationService);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly formulario = new FormGroup({
    numero: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(60)],
    }),
    data: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
  });
  protected readonly marcadas = signal<ReadonlySet<string>>(new Set());
  /** `lendo` enquanto consulta as fases; `falhou` quando alguma não pôde ser lida. */
  protected readonly analises = signal<readonly AnaliseParaPortaria[] | 'lendo' | 'falhou'>(
    'lendo',
  );
  protected readonly conferido = signal(false);
  protected readonly idDoCorpo = `sel-portaria-${++semente}`;
  protected readonly hoje = diaNoFuso(new Date());
  protected readonly textoIncerto = TEXTO_DA_RESPOSTA_INCERTA;
  protected readonly textoSemResposta = TEXTO_DO_ENVIO_SEM_RESPOSTA;
  protected readonly textoSemAnalise = SEM_ANALISE_PARA_PORTARIA;

  protected readonly pedido = computed(() => this.envios.doProcesso(this.processoId()).cadastro);
  protected readonly envio = computed(() => this.pedido().envio);
  protected readonly recusa = computed(() =>
    recusaVista(this.envio().recusa(), CAMPO_DA_RECUSA, RECUSAS_DA_PORTARIA),
  );

  constructor() {
    effect(() => {
      if (!this.aberto()) return;
      this.processoId();
      untracked(() => this.iniciar());
    });
    effect(() => {
      if (this.aberto() && this.pedido().aceitaSemDono()) untracked(() => this.concluir());
    });
  }

  protected erroDoNumero(): string {
    const invalido = this.conferido() && this.formulario.controls.numero.invalid;
    return erroDoCampo(this.recusa(), 'numero', invalido ? FALTA_O_NUMERO : '');
  }

  protected erroDaData(): string {
    const { value, invalid } = this.formulario.controls.data;
    const invalido = this.conferido() && (invalid || value > this.hoje);
    return erroDoCampo(this.recusa(), 'data', invalido ? FALTA_A_DATA : '');
  }

  protected erroDasAnalises(): string {
    const faltam = this.conferido() && this.marcadas().size === 0;
    return erroDoCampo(this.recusa(), 'analises', faltam ? FALTAM_AS_ANALISES : '');
  }

  protected marcar(analiseId: string): void {
    this.marcadas.update((marcadas) => {
      const depois = new Set(marcadas);
      if (!depois.delete(analiseId)) depois.add(analiseId);
      return depois;
    });
  }

  protected async lerAnalises(): Promise<void> {
    this.analises.set('lendo');
    const lidas = await lerAnalisesDoProcesso({
      http: this.http,
      basePath: this.basePath,
      processoId: this.processoId(),
      faseIds: this.faseIds(),
    });
    if (!this.destroyRef.destroyed) this.analises.set(lidas ?? 'falhou');
  }

  protected cancelar(): void {
    if (!this.envio().enviando()) this.aberto.set(false);
  }

  protected async confirmar(): Promise<void> {
    if (this.envio().enviando()) return;
    this.conferido.set(true);
    if (!this.pedido().retido() && !this.preenchida()) {
      levarOFocoARecusa(this.injector, this.idDoCorpo);
      return;
    }
    await this.enviar();
  }

  private preenchida(): boolean {
    const { data } = this.formulario.getRawValue();
    return this.formulario.valid && data <= this.hoje && this.marcadas().size > 0;
  }

  private digitada(): PedidoDePortaria {
    const { numero, data } = this.formulario.getRawValue();
    return { numero: numero.trim(), data, analises: [...this.marcadas()] };
  }

  private async enviar(): Promise<void> {
    const pedido = this.pedido();
    const processoId = this.processoId();
    const retido = pedido.retido() ?? this.digitada();
    const aceito = await pedido.enviar(retido, retido, (contexto) =>
      this.api.cadastrar(processoId, retido, contexto),
    );
    if (this.destroyRef.destroyed || this.pedido() !== pedido) return;
    if (aceito) this.concluir();
    else levarOFocoARecusa(this.injector, this.idDoCorpo);
  }

  private concluir(): void {
    this.notificacoes.success('Portaria cadastrada');
    this.aberto.set(false);
    this.atualizar.emit();
  }

  private iniciar(): void {
    const pedido = this.pedido();
    pedido.reabrir(
      () => this.preencher(pedido.pendente()),
      () => this.preencher(null),
    );
    void this.lerAnalises();
  }

  private preencher(pendente: PedidoDePortaria | null): void {
    this.formulario.reset({ numero: pendente?.numero ?? '', data: pendente?.data ?? '' });
    this.marcadas.set(new Set(pendente?.analises));
    this.conferido.set(false);
  }
}
