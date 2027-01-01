import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  Injector,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { FormArray, FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { SessoesDaBancaApi } from '@uniplus/shared-data/selecao';
import {
  AlertComponent,
  DialogComponent,
  IndisponivelPeloMotivoDirective,
  RecusaNoDialogoComponent,
  SpinnerComponent,
  levarOFocoARecusa,
} from '@uniplus/shared-ui/components';
import { formatarPeriodoBr } from '@uniplus/shared-utils';
import { ComandosDaAgenda } from './comandos-da-agenda';
import { EnviosDaAgenda, type AlvoDoRegistro, type RegistroEnviado } from './envios-da-agenda';
import { EstadoDaAgenda } from './estado-da-agenda';
import {
  escolhasIniciais,
  type EscolhaDaPresenca,
  exigeJustificativa,
  pendenciasDaPresenca,
  quantidadeDeFaltas,
  registrosDoPedido,
} from './escolhas-da-presenca';
import { descricaoDaPessoa } from './identificacao-da-pessoa';
import { recusaDaAgenda, recusasDoRegistro } from './recusas-da-agenda';

let semente = 0;

function formularioDaEscolha(
  escolha: EscolhaDaPresenca,
  registros: RegistroEnviado['pedido']['registros'],
) {
  const registro = registros.find(
    ({ participacaoId }) => participacaoId === escolha.participacaoId,
  );
  return new FormGroup({
    participacaoId: new FormControl(escolha.participacaoId, { nonNullable: true }),
    situacao: new FormControl(registro?.situacao ?? escolha.situacao),
    motivoId: new FormControl(registro?.motivoId ?? escolha.motivoId),
  });
}

@Component({
  selector: 'sel-registrar-presenca-dialog',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    AlertComponent,
    DialogComponent,
    IndisponivelPeloMotivoDirective,
    RecusaNoDialogoComponent,
    SpinnerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './registrar-presenca-dialog.component.html',
})
export class RegistrarPresencaDialogComponent {
  private readonly api = inject(SessoesDaBancaApi);
  protected readonly estado = inject(EstadoDaAgenda);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly comandos = inject(ComandosDaAgenda);
  protected readonly pedidoIncerto = inject(EnviosDaAgenda).registro;
  protected readonly envio = this.pedidoIncerto.envio;
  private readonly sessao = computed(() => {
    const comando = this.comandos.aberto();
    return comando?.tipo === 'registrar' ? comando.sessao : null;
  });
  protected readonly aberto = computed(() => this.sessao() !== null);
  protected readonly alvo = signal<AlvoDoRegistro | null>(null);
  protected readonly recusa = computed(() => recusaDaAgenda(this.envio.recusa()));
  private readonly registrosEnviados = signal<RegistroEnviado['pedido']['registros']>([]);
  protected readonly recusas = computed(() =>
    recusasDoRegistro(this.envio.recusa(), this.registrosEnviados()),
  );
  protected readonly motivosDaChamada = computed(
    () =>
      this.estado.resumo()?.chamadas.find(({ id }) => id === this.alvo()?.sessao.chamadaId)
        ?.motivosDaFalta,
  );
  protected readonly motivos = computed(() => this.motivosDaChamada() ?? []);
  protected readonly tentouLerMotivos = signal(false);
  protected readonly escolhas = new FormArray<
    FormGroup<{
      participacaoId: FormControl<string>;
      situacao: FormControl<'PRESENTE' | 'FALTA' | null>;
      motivoId: FormControl<string | null>;
    }>
  >([]);
  protected readonly justificativa = new FormControl('', { nonNullable: true });
  protected readonly conferido = signal(false);
  protected readonly confirmando = signal(false);
  protected readonly idDoCorpo = `sel-presenca-dialogo-${++semente}`;
  protected readonly descricaoDaPessoa = descricaoDaPessoa;

  constructor() {
    effect(() => {
      if (this.aberto()) untracked(() => this.iniciar());
    });
  }

  protected cancelar(): void {
    if (!this.envio.enviando()) this.comandos.fechar();
  }

  protected registros() {
    return registrosDoPedido(this.escolhas.getRawValue(), this.alvo()?.sessao.participantes ?? []);
  }

  protected exigeJustificativa(): boolean {
    return exigeJustificativa(this.registros(), this.alvo()?.sessao.participantes ?? []);
  }

  protected pendencias() {
    return pendenciasDaPresenca(
      this.registros(),
      this.exigeJustificativa(),
      this.justificativa.value,
    );
  }

  protected async registrar(): Promise<void> {
    const alvo = this.alvo();
    if (this.envio.enviando() || !alvo) return;
    const retido = this.pedidoIncerto.retido();
    if (retido) return this.enviar(retido);
    this.conferido.set(true);
    if (Object.values(this.pendencias()).some(Boolean)) return;
    if (quantidadeDeFaltas(this.registros()) > 1 && !this.confirmando()) {
      this.confirmando.set(true);
      return;
    }
    await this.enviar(this.montar(alvo));
  }

  protected alterarEscolha(): void {
    this.confirmando.set(false);
  }

  protected tentarLerMotivos(): void {
    if (this.estado.carregandoResumo()) return;
    this.tentouLerMotivos.set(true);
    this.estado.recarregarResumo();
  }

  protected limparEscolha(indice: number, primeiroCampo: HTMLInputElement): void {
    if (this.envio.enviando() || this.envio.incerta()) return;
    this.escolhas.controls[indice].patchValue({ situacao: null, motivoId: null });
    this.alterarEscolha();
    primeiroCampo.focus();
  }

  private montar(alvo: AlvoDoRegistro): RegistroEnviado {
    const justificativa = this.justificativa.value.trim();
    const pedido = {
      registros: this.registros(),
      ...(this.exigeJustificativa() ? { justificativaDaCorrecao: justificativa } : {}),
    };
    return { local: this.estado.local(), alvo, pedido };
  }

  private async enviar(registro: RegistroEnviado): Promise<void> {
    const { local, alvo, pedido } = registro;
    this.registrosEnviados.set(pedido.registros);
    const { id, versaoDaSessao } = alvo.sessao;
    const corpo = { id, versaoDaSessao, pedido };
    const aceito = await this.pedidoIncerto.enviar(registro, corpo, (contexto) =>
      this.api.registrarPresencas(local, alvo.sessao, pedido, contexto),
    );
    if (aceito && this.comandos.daBancaEmVista(local)) {
      return this.comandos.concluirRegistro(registro);
    }
    if (aceito || this.destroyRef.destroyed) return;
    this.comandos.acompanharRecusa(this.envio.recusa());
    levarOFocoARecusa(this.injector, this.idDoCorpo);
  }

  private iniciar(): void {
    this.tentouLerMotivos.set(false);
    this.pedidoIncerto.reabrir(
      ({ alvo, pedido }) =>
        this.preparar(alvo, pedido.registros, pedido.justificativaDaCorrecao ?? ''),
      () => this.limpar(),
    );
  }

  private limpar(): void {
    const sessao = this.sessao();
    if (!sessao) return;
    this.preparar({ sessao, periodo: formatarPeriodoBr(sessao.inicio, sessao.termino) }, [], '');
  }

  private preparar(
    alvo: AlvoDoRegistro,
    registros: RegistroEnviado['pedido']['registros'],
    justificativa: string,
  ): void {
    this.alvo.set(alvo);
    this.escolhas.clear();
    for (const escolha of escolhasIniciais(alvo.sessao.participantes)) {
      this.escolhas.push(formularioDaEscolha(escolha, registros));
    }
    this.justificativa.setValue(justificativa);
    this.conferido.set(false);
    this.confirmando.set(false);
  }
}
