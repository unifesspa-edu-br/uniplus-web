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
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { paginaDoErro } from '@uniplus/shared-core/http';
import { SessoesDaBancaApi } from '@uniplus/shared-data/selecao';
import {
  DialogComponent,
  IndisponivelPeloMotivoDirective,
  RecusaDoCampoComponent,
  RecusaNoDialogoComponent,
  SpinnerComponent,
  levarOFocoARecusa,
} from '@uniplus/shared-ui/components';
import { formatarPeriodoBr } from '@uniplus/shared-utils';
import { ComandosDaAgenda } from './comandos-da-agenda';
import { EnviosDaAgenda, type LinksEnviados } from './envios-da-agenda';
import { EstadoDaAgenda } from './estado-da-agenda';
import { recusaDaAgenda } from './recusas-da-agenda';

let semente = 0;

@Component({
  selector: 'sel-informar-links-dialog',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    DialogComponent,
    IndisponivelPeloMotivoDirective,
    RecusaDoCampoComponent,
    RecusaNoDialogoComponent,
    SpinnerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './informar-links-dialog.component.html',
})
export class InformarLinksDialogComponent {
  private readonly api = inject(SessoesDaBancaApi);
  private readonly estado = inject(EstadoDaAgenda);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly comandos = inject(ComandosDaAgenda);
  protected readonly pedidoIncerto = inject(EnviosDaAgenda).links;
  protected readonly envio = this.pedidoIncerto.envio;
  protected readonly sessao = computed(() => {
    const comando = this.comandos.aberto();
    return comando?.tipo === 'informar-links' ? comando.sessao : null;
  });
  protected readonly formulario = new FormGroup({
    linkDaEntrevista: new FormControl('', { nonNullable: true }),
    linkDaDiscussao: new FormControl('', { nonNullable: true }),
  });
  protected readonly conferido = signal(false);
  private readonly digitado = toSignal(this.formulario.valueChanges, {
    initialValue: this.formulario.value,
  });
  protected readonly nadaInformado = computed(() => {
    const { linkDaEntrevista, linkDaDiscussao } = this.digitado();
    const vazio = !linkDaEntrevista?.trim() && !linkDaDiscussao?.trim();
    return this.conferido() && vazio && !this.pedidoIncerto.retido();
  });
  protected readonly idDoCorpo = `sel-links-${++semente}`;
  protected readonly recusa = computed(() => {
    const vista = recusaDaAgenda(this.envio.recusa());
    const erros = this.envio.recusa()?.problema?.errors;
    if (!erros?.length) return vista;
    const gerais = vista.gerais.filter((item) =>
      erros.some(
        (erro) =>
          erro.field !== 'linkDaEntrevista' &&
          erro.field !== 'linkDaDiscussao' &&
          erro.code === item.codigo,
      ),
    );
    return { ...vista, gerais };
  });

  constructor() {
    effect(() => {
      if (this.sessao()) untracked(() => this.iniciar());
      else untracked(() => this.formulario.reset());
    });
  }

  protected recusasDoCampo(campo: string) {
    const problema = this.envio.recusa()?.problema;
    if (!problema) return [];
    return (problema.errors ?? [])
      .filter((erro) => erro.field === campo)
      .map((erro) => ({
        codigo: erro.code,
        mensagem: erro.message,
        pagina: paginaDoErro(problema, erro.code),
      }));
  }

  protected cancelar(): void {
    if (!this.envio.enviando()) this.comandos.fechar();
  }

  protected async informar(): Promise<void> {
    const sessao = this.sessao();
    if (this.envio.enviando() || !sessao) return;
    const retido = this.pedidoIncerto.retido();
    if (retido) return this.enviar(retido);
    this.conferido.set(true);
    const pedido = this.montarPedido(sessao);
    if (!pedido.linkDaEntrevista && !pedido.linkDaDiscussao)
      return levarOFocoARecusa(this.injector, this.idDoCorpo);
    await this.enviar({
      local: this.estado.local(),
      alvo: { sessao, periodo: formatarPeriodoBr(sessao.inicio, sessao.termino) },
      pedido,
    });
  }

  private montarPedido(sessao: NonNullable<ReturnType<typeof this.sessao>>) {
    const valores = this.formulario.getRawValue();
    return {
      linkDaEntrevista: sessao.acoes?.informarLinkDaEntrevista?.permitida
        ? valores.linkDaEntrevista.trim() || null
        : null,
      linkDaDiscussao: sessao.acoes?.informarLinkDaDiscussao?.permitida
        ? valores.linkDaDiscussao.trim() || null
        : null,
    };
  }

  private iniciar(): void {
    this.formulario.reset();
    this.conferido.set(false);
    if (!this.pedidoIncerto.pendente()) this.pedidoIncerto.descartar();
  }

  private async enviar(links: LinksEnviados): Promise<void> {
    const { local, alvo, pedido } = links;
    const { id, versaoDaSessao } = alvo.sessao;
    const aceito = await this.pedidoIncerto.enviar(
      links,
      { id, versaoDaSessao, pedido },
      (contexto) => this.api.informarLinks(local, alvo.sessao, pedido, contexto),
    );
    if (aceito && this.comandos.daBancaEmVista(local)) return this.comandos.concluirLinks();
    if (aceito || this.destroyRef.destroyed) return;
    this.comandos.acompanharRecusa(this.envio.recusa());
    levarOFocoARecusa(this.injector, this.idDoCorpo);
  }
}
