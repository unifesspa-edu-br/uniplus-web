import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  Injector,
  computed,
  inject,
  output,
  signal,
} from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import type { ComandoDaPreAnalise, PedidoDeReenvioDto } from '@uniplus/shared-data/selecao';
import {
  DialogComponent,
  IndisponivelPeloMotivoDirective,
  SpinnerComponent,
  TextareaComponent,
  ValorEmConsultaComponent,
} from '@uniplus/shared-ui/components';

import { recusaVista } from '../../../envio-de-comando/causas-da-recusa';
import { levarOFocoARecusa } from '../../../envio-de-comando/foco-da-recusa';
import { RecusaNoDialogoComponent } from '../../../envio-de-comando/recusa-no-dialogo.component';
import { GravacaoDasMarcacoes } from '../cadastro/gravacao-das-marcacoes';
import { LeituraDoCadastro } from '../cadastro/leitura-do-cadastro';
import type { PontoEnviado } from '../cadastro/ponto-enviado';
import { providenciaDaRecusa } from '../cadastro/providencia-da-recusa';
import { cadastroDoComando, type DesfechoDoComando } from './comando-sobre-o-cadastro';
import { prazoDoFormulario } from './impedimentos-da-pre-analise';
import { momentoEmBelem } from './momento';
import { LIMITE_DA_EXPLICACAO, PedidoDeReenvioEmPreparo } from './pedido-de-reenvio-em-preparo';
import { TABELA_DA_PRE_ANALISE } from './textos-das-recusas';

const CAMPOS_DA_RECUSA = { 'pedido_de_reenvio.texto_invalido': 'explicacao' };

function itemDoPedido({ exigenciaId, dadoCodigo, ocorrenciaId }: PontoEnviado, explicacao: string) {
  const alvo = exigenciaId ? { exigenciaId } : { dadoCodigo };
  return { ...alvo, ...(ocorrenciaId ? { ocorrenciaId } : {}), explicacao };
}

@Component({
  selector: 'sel-pedir-reenvio-dialog',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    DialogComponent,
    IndisponivelPeloMotivoDirective,
    RecusaNoDialogoComponent,
    SpinnerComponent,
    TextareaComponent,
    ValorEmConsultaComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './pedir-reenvio-dialog.component.html',
})
export class PedirReenvioDialogComponent {
  /** O título do que se pediu, depois de registrado. */
  readonly registrado = output<string>();

  private readonly leitura = inject(LeituraDoCadastro);
  private readonly gravacao = inject(GravacaoDasMarcacoes);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly preparo = inject(PedidoDeReenvioEmPreparo);
  protected readonly idDoCorpo = 'sel-pedir-reenvio';
  protected readonly fraseDaOperacao = 'Aguarde o registro do pedido terminar.';
  protected readonly idDoPrazo = 'sel-pedir-reenvio-prazo';
  private readonly conferido = signal(false);
  protected readonly recusa = computed(() =>
    recusaVista(this.preparo.comando.recusa(), CAMPOS_DA_RECUSA, TABELA_DA_PRE_ANALISE),
  );
  protected readonly contador = computed(
    () => `${this.preparo.caracteres()} de ${LIMITE_DA_EXPLICACAO} caracteres`,
  );
  protected readonly prazo = computed(() => {
    const pre = this.leitura.cadastro()?.preAnalise;
    const prazo = pre && prazoDoFormulario(pre, this.preparo.ponto()?.formularioCodigo);
    if (!prazo) return null;
    const momento = momentoEmBelem(prazo.fimDoPrazo);
    const frase = prazo.prazoEncerrado
      ? `O prazo para reenviar terminou em ${momento}.`
      : `A pessoa candidata pode reenviar até ${momento}.`;
    return { frase, encerrado: prazo.prazoEncerrado };
  });

  protected erroDoTexto(): string {
    const daApi = this.recusa().campos['explicacao'];
    if (daApi) return daApi;
    const controle = this.preparo.texto;
    if (controle.hasError('maxlength')) {
      return `Use no máximo ${LIMITE_DA_EXPLICACAO} caracteres.`;
    }
    const falta = this.conferido() && controle.hasError('required');
    return falta ? 'Escreva o que a pessoa candidata precisa corrigir.' : '';
  }

  /** Repetir o envio sem confirmação continua possível: é assim que se sabe o resultado dele. */
  protected motivoParaNaoEnviar(idDaOperacao: string): string | null {
    if (this.preparo.comando.enviando()) return idDaOperacao;
    return this.prazoVencidoParaEnviar() ? this.idDoPrazo : null;
  }

  private prazoVencidoParaEnviar(): boolean {
    return this.prazo()?.encerrado === true && !this.preparo.comando.semConfirmacao();
  }

  protected aoMudar(visivel: boolean): void {
    if (visivel) return;
    this.conferido.set(false);
    this.preparo.fechar();
  }

  protected cancelar(): void {
    if (!this.preparo.comando.enviando()) this.aoMudar(false);
  }

  /** O botão que abriu o diálogo pode ter saído da tela: o foco vai para o título. */
  protected recuperarFoco(): void {
    if (document.activeElement === document.body) document.querySelector('h1')?.focus();
  }

  protected async enviar(): Promise<void> {
    if (this.preparo.comando.enviando() || this.prazoVencidoParaEnviar()) return;
    const comando = this.preparo.comando.semConfirmacao() ?? this.pedidoPreenchido();
    if (!comando) {
      levarOFocoARecusa(this.injector, this.idDoCorpo);
      return;
    }
    await this.gravacao.suspender();
    const desfecho = await this.preparo.comando.enviar(comando);
    if (desfecho !== null && !this.destroyRef.destroyed) this.concluir(desfecho);
    this.gravacao.retomar();
  }

  private pedidoPreenchido(): ComandoDaPreAnalise<PedidoDeReenvioDto> | null {
    this.conferido.set(true);
    const ponto = this.preparo.ponto();
    const cadastro = cadastroDoComando(this.leitura);
    if (this.preparo.texto.invalid || !ponto?.formularioCodigo || !cadastro) return null;
    const item = itemDoPedido(ponto, this.preparo.texto.value.trim());
    return {
      ...cadastro,
      pedido: { formularioCodigo: ponto.formularioCodigo, itens: [item] },
    };
  }

  private concluir(desfecho: DesfechoDoComando): void {
    if (desfecho === 'aceito') {
      const titulo = this.preparo.ponto()?.titulo ?? '';
      this.conferido.set(false);
      this.preparo.descartar();
      this.leitura.reler();
      this.registrado.emit(titulo);
      return;
    }
    if (desfecho === 'recusado') this.reagirARecusa();
    levarOFocoARecusa(this.injector, this.idDoCorpo);
  }

  private reagirARecusa(): void {
    const problema = this.preparo.comando.recusa()?.problema;
    const providencia = problema ? providenciaDaRecusa(problema) : 'nenhuma';
    if (providencia === 'reler') this.leitura.reler();
    if (providencia !== 'retirar') return;
    const mensagens = this.recusa().gerais.map((causa) => causa.mensagem);
    this.leitura.retirar({ titulo: 'O pedido não foi registrado', mensagens });
  }
}
