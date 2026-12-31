import {
  ChangeDetectionStrategy,
  Component,
  Injector,
  computed,
  effect,
  inject,
  output,
  signal,
  untracked,
} from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import {
  AlertComponent,
  DialogComponent,
  IndisponivelPeloMotivoDirective,
  SelectComponent,
  SpinnerComponent,
  TextareaComponent,
  ValorEmConsultaComponent,
  levarOFocoARecusa,
} from '@uniplus/shared-ui/components';
import { TituloDoAvisoPipe } from '@uniplus/shared-ui/pipes';

import { GravacaoDoRascunho } from '../cadastro/gravacao-do-rascunho';
import { AtosDaPreAnalise } from './atos-da-pre-analise';
import { LeituraDoCadastro } from '../cadastro/leitura-do-cadastro';
import { momentoEmBelem } from '../cadastro/momento';
import { mesmoMotivoETexto } from '../cadastro/mesmo-motivo-e-texto';
import { opcoesDosMotivos } from '../../comum-das-bancas/opcoes-dos-motivos';
import { motivoPorExtenso } from './escrito-no-rascunho.component';
import { GravadoDepoisComponent } from './gravado-depois.component';
import { prazoDoFormulario } from './impedimentos-da-pre-analise';
import {
  LIMITE_DA_EXPLICACAO,
  PedidoDeReenvioEmPreparo,
  motivoEExplicacao,
} from './pedido-de-reenvio-em-preparo';
import {
  MOTIVO_DO_REENVIO_OBRIGATORIO,
  ORIENTACAO_DA_EXPLICACAO,
  motivosDoReenvio,
} from './regras-do-pedido-de-reenvio';

const GRAVANDO = 'Gravando o pedido. Se você fechar esta janela, a gravação continua.';

/** A janela do pedido de um documento ou dado. Fecha sozinha quando o pedido consta gravado. */
@Component({
  selector: 'sel-pedir-reenvio-dialog',
  standalone: true,
  imports: [
    TituloDoAvisoPipe,
    AlertComponent,
    ReactiveFormsModule,
    DialogComponent,
    GravadoDepoisComponent,
    IndisponivelPeloMotivoDirective,
    SelectComponent,
    SpinnerComponent,
    TextareaComponent,
    ValorEmConsultaComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './pedir-reenvio-dialog.component.html',
})
export class PedirReenvioDialogComponent {
  /** O título do que se pediu, depois de gravado. */
  readonly gravado = output<string>();

  private readonly leitura = inject(LeituraDoCadastro);
  private readonly gravacao = inject(GravacaoDoRascunho);
  private readonly atos = inject(AtosDaPreAnalise);
  private readonly injector = inject(Injector);
  protected readonly preparo = inject(PedidoDeReenvioEmPreparo);
  protected readonly preenchimento = this.preparo.preenchimento;
  protected readonly idDoCorpo = 'sel-pedir-reenvio';
  protected readonly idDoPrazo = 'sel-pedir-reenvio-prazo';
  protected readonly idDoAndamento = 'sel-pedir-reenvio-andamento';
  protected readonly motivoObrigatorio = MOTIVO_DO_REENVIO_OBRIGATORIO;
  private readonly conferido = signal(false);
  private readonly preAnalise = computed(() => this.leitura.cadastro()?.preAnalise);
  protected readonly opcoes = computed(() => opcoesDosMotivos(motivosDoReenvio(this.preAnalise())));
  private readonly situacao = computed(
    () => this.gravacao.pedidos.situacoes()[this.preparo.chave()],
  );
  private readonly recusaDoPedido = computed(() => {
    const chave = this.preparo.chave();
    const pedido = this.gravacao.pedidos.emTela()[chave];
    const recusa = this.gravacao.pedidosRecusados()[chave];
    if (!pedido || !recusa) return undefined;
    return mesmoMotivoETexto(pedido.motivoId, pedido.explicacao, recusa.motivoId, recusa.explicacao)
      ? recusa
      : undefined;
  });
  /** O motivo só vale para o pedido que falhou, e não para o que a pessoa reescreveu. */
  protected readonly falha = computed(() => {
    const situacao = this.situacao();
    const pedido = this.gravacao.pedidos.porGravar()[this.preparo.chave()];
    if (situacao?.situacao !== 'falha' || !pedido) return null;
    return this.preenchimento.corresponde(motivoEExplicacao(pedido)) ? situacao.motivo : null;
  });
  protected readonly falhaGeral = computed(() =>
    this.falha() ? (this.recusaDoPedido()?.semCampo ?? this.falha()) : null,
  );
  protected readonly andamento = computed(() =>
    this.preenchimento.confirmado() && this.situacao() && !this.falha() ? GRAVANDO : '',
  );
  protected readonly gravadoDepois = computed(() => {
    const pedido = this.gravacao.pedidos.gravado()[this.preparo.chave()];
    if (!this.preenchimento.gravadoMudou(pedido && motivoEExplicacao(pedido))) return null;
    if (!pedido) return { gravado: null };
    const motivo = motivoPorExtenso(this.gravacao.rotulos().motivos, pedido.motivoId ?? '');
    return { gravado: { motivo, texto: pedido.explicacao ?? undefined } };
  });
  protected readonly dica = computed(
    () =>
      `${ORIENTACAO_DA_EXPLICACAO} ${this.preenchimento.caracteres()} de ${LIMITE_DA_EXPLICACAO} caracteres`,
  );
  protected readonly prazo = computed(() => {
    const pre = this.preAnalise();
    const prazo = pre && prazoDoFormulario(pre, this.preparo.ponto()?.formularioCodigo);
    if (!prazo?.fimDoPrazo) return null;
    const momento = momentoEmBelem(prazo.fimDoPrazo);
    const frase = prazo.prazoEncerrado
      ? `O prazo para reenviar terminou em ${momento}.`
      : `A pessoa candidata pode reenviar até ${momento}.`;
    return { frase, encerrado: prazo.prazoEncerrado };
  });
  protected readonly motivoParaNaoGravar = computed(() => {
    if (this.andamento()) return this.idDoAndamento;
    return this.prazo()?.encerrado ? this.idDoPrazo : null;
  });

  constructor() {
    effect(() => {
      if (this.consta()) untracked(() => this.concluir());
    });
    effect(() => {
      const falhou = this.preenchimento.confirmado() !== null && this.falha() !== null;
      if (falhou) untracked(() => levarOFocoARecusa(this.injector, this.idDoCorpo));
    });
  }

  protected erroDoMotivo(): string {
    const falta =
      this.conferido() && this.preenchimento.campos.controls.motivoId.hasError('required');
    return falta ? 'Escolha o motivo do pedido de reenvio.' : this.recusaDoCampo('motivoId');
  }

  protected erroDoTexto(): string {
    const excede = this.preenchimento.campos.controls.texto.hasError('maxlength');
    return excede
      ? `Use no máximo ${LIMITE_DA_EXPLICACAO} caracteres.`
      : this.recusaDoCampo('explicacao');
  }

  private recusaDoCampo(campo: string): string {
    const chave = this.preparo.chave();
    const pedido = this.gravacao.pedidos.emTela()[chave];
    if (!pedido || !this.preenchimento.corresponde(motivoEExplicacao(pedido))) return '';
    return this.recusaDoPedido()?.campos[campo] ?? this.atos.erroDoCampoDoPedido(pedido, campo);
  }

  protected aoMudar(visivel: boolean): void {
    if (visivel) return;
    this.conferido.set(false);
    this.preparo.fechar();
  }

  /** O botão que abriu a janela pode ter saído da tela: o foco vai para o título. */
  protected recuperarFoco(): void {
    if (document.activeElement === document.body) document.querySelector('h1')?.focus();
  }

  protected gravar(): void {
    if (this.motivoParaNaoGravar() !== null) return;
    this.conferido.set(true);
    const pedido = this.preparo.confirmar();
    if (pedido) this.gravacao.pedirReenvio(pedido);
    else levarOFocoARecusa(this.injector, this.idDoCorpo);
  }

  private readonly consta = computed(() => {
    const gravado = this.gravacao.pedidos.gravado()[this.preparo.chave()];
    return this.preenchimento.constaGravado(gravado && motivoEExplicacao(gravado), this.situacao());
  });

  private concluir(): void {
    const titulo = this.preparo.ponto()?.titulo ?? '';
    this.aoMudar(false);
    this.gravado.emit(titulo);
  }
}
