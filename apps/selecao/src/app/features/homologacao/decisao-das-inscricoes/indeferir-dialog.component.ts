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
import {
  DecisoesDaHomologacaoApi,
  ResultadoDaDecisaoDaHomologacaoCodigo,
  type LocalDaDecisao,
  type ReciboDoParecer,
} from '@uniplus/shared-data/selecao';
import {
  acompanharLeitura,
  AlertComponent,
  DialogComponent,
  IndisponivelPeloMotivoDirective,
  FalhaDeLeituraComponent,
  SelectComponent,
  SpinnerComponent,
  TextareaComponent,
} from '@uniplus/shared-ui/components';
import { tap } from 'rxjs';
import { erroDoCampo } from '../../../envio-de-comando/causas-da-recusa';
import { levarOFocoARecusa } from '../../../envio-de-comando/foco-da-recusa';
import { RecusaNoDialogoComponent } from '../../../envio-de-comando/recusa-no-dialogo.component';
import { bloqueioComMotivo } from '../../processo-seletivo/wizard/shared/bloqueio-com-motivo';
import { MotivoDaIndisponibilidadeComponent } from '../../processo-seletivo/wizard/shared/motivo-da-indisponibilidade/motivo-da-indisponibilidade.component';
import {
  identificadoresDasRazoes,
  razoesDoBotaoDoParecer,
  razoesDoCampoDoParecer,
} from './razoes-do-parecer';
import { TEXTO_CARREGANDO_DOS_MOTIVOS } from './textos-da-indisponibilidade-da-decisao';
import { identificacaoDaInscricao, type InscricaoADecidir } from './inscricao-a-decidir';
import { MotivosDaHomologacao } from './motivos-da-homologacao';
import { EnviosDaDecisao, type RetidoDaDecisao } from './envios-da-decisao';
import {
  mudouConfiguracao,
  recusaDaDecisao,
  TEXTO_DA_RESPOSTA_INCERTA_DA_DECISAO,
} from './recusas-da-decisao';

let semente = 0;

@Component({
  selector: 'sel-indeferir-dialog',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    AlertComponent,
    DialogComponent,
    IndisponivelPeloMotivoDirective,
    FalhaDeLeituraComponent,
    SelectComponent,
    TextareaComponent,
    SpinnerComponent,
    RecusaNoDialogoComponent,
    MotivoDaIndisponibilidadeComponent,
  ],
  providers: [MotivosDaHomologacao],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './indeferir-dialog.component.html',
})
export class IndeferirDialogComponent {
  readonly local = input.required<LocalDaDecisao>();
  readonly inscricao = input.required<InscricaoADecidir>();
  readonly aberto = model(false);
  readonly decidido = output<ReciboDoParecer>();
  readonly mudouAConfiguracao = output<void>();
  private readonly api = inject(DecisoesDaHomologacaoApi);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly catalogo = inject(MotivosDaHomologacao);
  protected readonly leitura = acompanharLeitura({
    falha: this.catalogo.erro,
    pendente: this.catalogo.carregando,
    recarregar: () => this.catalogo.recarregar(),
    destino: () => document.getElementById(this.idDoCorpo),
  });
  protected readonly pedidoIncerto = inject(EnviosDaDecisao).indeferimento;
  protected readonly envio = this.pedidoIncerto.envio;
  private readonly alvo = signal<InscricaoADecidir>({
    id: '',
    referencia: '',
    numero: null,
    nome: null,
  });
  protected readonly idDoCorpo = `sel-indeferir-${++semente}`;
  protected readonly fraseDaOperacao = 'Aguarde o indeferimento da inscrição terminar.';
  protected readonly textoIncerto = TEXTO_DA_RESPOSTA_INCERTA_DA_DECISAO;
  protected readonly motivo = new FormControl('', {
    nonNullable: true,
    validators: [Validators.required],
  });
  protected readonly texto = new FormControl('', {
    nonNullable: true,
    validators: [Validators.maxLength(500)],
  });
  protected readonly conferido = signal(false);
  protected readonly recusa = computed(() => recusaDaDecisao(this.envio.recusa()));
  protected readonly opcoes = computed(() =>
    this.catalogo.desfavoraveis().map((m) => ({ value: m.id, label: m.descricao })),
  );
  protected readonly identificacao = computed(() => identificacaoDaInscricao(this.alvo()));
  protected readonly identificadores = identificadoresDasRazoes(this.idDoCorpo);
  protected readonly textoCarregandoOsMotivos = TEXTO_CARREGANDO_DOS_MOTIVOS;
  protected readonly semMotivoCadastrado = computed(
    () => !this.catalogo.carregando() && !this.catalogo.erro() && this.opcoes().length === 0,
  );
  private readonly estadoDasRazoes = {
    enviando: this.envio.enviando,
    incerta: this.envio.incerta,
    carregandoOsMotivos: this.catalogo.carregando,
    semMotivoCadastrado: () => !this.pedidoIncerto.retido() && this.semMotivoCadastrado(),
  };
  private readonly dialogo = viewChild(DialogComponent);
  private readonly idDaOperacao = (): string | null => this.dialogo()?.idDaOperacao ?? null;
  protected readonly bloqueioDoBotao = bloqueioComMotivo(
    razoesDoBotaoDoParecer(this.estadoDasRazoes, this.identificadores, this.idDaOperacao),
  );
  protected readonly bloqueioDoCampo = bloqueioComMotivo(
    razoesDoCampoDoParecer(this.estadoDasRazoes, this.identificadores, this.idDaOperacao),
  );

  constructor() {
    effect(() => {
      if (this.aberto()) untracked(() => this.iniciar());
      else
        untracked(() => {
          if (!this.pedidoIncerto.retido()) this.texto.reset();
        });
    });
  }

  protected erroDeMotivo(): string {
    return erroDoCampo(
      this.recusa(),
      'motivoId',
      this.conferido() && this.motivo.invalid ? 'Escolha o motivo do parecer.' : '',
    );
  }

  protected erroDeTexto(): string {
    return erroDoCampo(
      this.recusa(),
      'textoComplementar',
      this.conferido() && this.texto.invalid ? 'Use até 500 caracteres.' : '',
    );
  }

  protected async indeferir(): Promise<void> {
    if (this.bloqueioDoBotao.bloqueado()) return;
    this.conferido.set(true);
    if (!this.pedidoIncerto.retido() && (this.motivo.invalid || this.texto.invalid)) {
      levarOFocoARecusa(this.injector, this.idDoCorpo);
      return;
    }
    await this.enviar();
  }

  protected cancelar(): void {
    if (!this.envio.enviando()) this.aberto.set(false);
  }

  private async enviar(): Promise<void> {
    const retido = this.pedidoIncerto.retido();
    const pedido = retido?.pedido ?? this.criarPedido();
    const local = this.local();
    let recibo: ReciboDoParecer | null = null;
    const aceito = await this.pedidoIncerto.enviar(
      { pedido, inscricao: retido?.inscricao ?? this.alvo() },
      pedido,
      (contexto) =>
        this.api
          .decidir(local, pedido, contexto)
          .pipe(tap((resposta) => (recibo = resposta.ok ? resposta.data : recibo))),
    );
    if (!this.destroyRef.destroyed) this.concluirEnvio(aceito, recibo);
  }

  private criarPedido() {
    const texto = this.texto.value.trim();
    return {
      resultado: ResultadoDaDecisaoDaHomologacaoCodigo.INDEFERIDA,
      motivoId: this.motivo.value,
      inscricaoIds: [this.alvo().id],
      ...(texto ? { textoComplementar: texto } : {}),
    };
  }

  private concluirEnvio(aceito: boolean, recibo: ReciboDoParecer | null): void {
    if (!aceito && mudouConfiguracao(this.envio.recusa())) this.mudouAConfiguracao.emit();
    if (aceito && recibo !== null) {
      this.texto.reset();
      this.decidido.emit(recibo);
      this.aberto.set(false);
    } else levarOFocoARecusa(this.injector, this.idDoCorpo);
  }

  private iniciar(): void {
    this.pedidoIncerto.reabrir(
      (retido) => this.restaurar(retido),
      () => this.limpar(),
    );
  }

  private restaurar(retido: RetidoDaDecisao): void {
    this.alvo.set(retido.inscricao);
    this.motivo.setValue(retido.pedido.motivoId);
    this.texto.setValue(retido.pedido.textoComplementar ?? '');
    this.catalogo.carregar();
  }

  private limpar(): void {
    this.alvo.set(this.inscricao());
    this.motivo.reset();
    this.texto.reset();
    this.conferido.set(false);
    this.catalogo.carregar();
  }
}
