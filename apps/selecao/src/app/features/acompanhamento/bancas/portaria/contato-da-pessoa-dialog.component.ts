import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  Injector,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { PedidoIncerto } from '@uniplus/shared-core/http';
import { NotificationService } from '@uniplus/shared-core/notifications';
import {
  PortariasApi,
  type LocalDaPortaria,
  type PessoaDaPortariaDto,
} from '@uniplus/shared-data/selecao';
import {
  DialogComponent,
  IndisponivelPeloMotivoDirective,
  RecusaNoDialogoComponent,
  SpinnerComponent,
  TextInputComponent,
  erroDoCampo,
  levarOFocoARecusa,
  recusaVista,
} from '@uniplus/shared-ui/components';
import { digitosDoTelefone, formatarTelefone } from '@uniplus/shared-utils';

import { EnviosDasBancas } from '../envios-das-bancas';
import { TEXTO_DA_RESPOSTA_INCERTA } from '../recusas-da-composicao';
import { pedeReleitura } from './inclusao-da-pessoa';
import { formularioDoContato } from './formulario-da-pessoa';
import type { RetidoDoContato } from './pedidos-da-portaria';
import * as textos from './textos-da-portaria';

const CAMPO_DA_RECUSA = { telefone_invalido: 'telefone', email_de_contato_invalido: 'email' };

let semente = 0;

/** Muda o telefone e o e-mail de contato de uma pessoa. Aberto enquanto houver pessoa. */
@Component({
  selector: 'sel-contato-da-pessoa-dialog',
  imports: [
    DialogComponent,
    IndisponivelPeloMotivoDirective,
    ReactiveFormsModule,
    RecusaNoDialogoComponent,
    SpinnerComponent,
    TextInputComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './contato-da-pessoa-dialog.component.html',
  styleUrl: './portarias.css',
})
export class ContatoDaPessoaDialogComponent {
  readonly portaria = input.required<LocalDaPortaria>();
  readonly pessoa = input.required<PessoaDaPortariaDto>();
  readonly fechar = output<void>();
  readonly atualizar = output<void>();

  private readonly api = inject(PortariasApi);
  private readonly envios = inject(EnviosDasBancas);
  private readonly notificacoes = inject(NotificationService);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly formulario = formularioDoContato();
  protected readonly conferido = signal(false);
  protected readonly idDoCorpo = `sel-contato-da-pessoa-${++semente}`;
  protected readonly textoIncerto = TEXTO_DA_RESPOSTA_INCERTA;

  protected readonly pedido = computed<PedidoIncerto<RetidoDoContato>>(
    () => this.envios.daPortaria(this.portaria()).daPessoa(this.pessoa().id).contato,
  );
  protected readonly envio = computed(() => this.pedido().envio);
  protected readonly recusa = computed(() =>
    recusaVista(this.envio().recusa(), CAMPO_DA_RECUSA, textos.RECUSAS_DA_PORTARIA),
  );

  constructor() {
    effect(() => {
      const pedido = this.pedido();
      untracked(() => this.iniciar(pedido));
    });
    effect(() => {
      if (this.pedido().aceitaSemDono()) untracked(() => this.concluir());
    });
  }

  protected erro(campo: 'telefone' | 'email'): string {
    const invalido = this.conferido() && this.formulario.controls[campo].invalid;
    const texto = campo === 'telefone' ? textos.FALTA_O_TELEFONE : textos.FALTA_O_EMAIL;
    return erroDoCampo(this.recusa(), campo, invalido ? texto : '');
  }

  protected cancelar(): void {
    if (!this.envio().enviando()) this.fechar.emit();
  }

  protected async salvar(): Promise<void> {
    if (this.envio().enviando()) return;
    this.conferido.set(true);
    const retido = this.pedido().retido() ?? this.digitado();
    if (retido === null) {
      levarOFocoARecusa(this.injector, this.idDoCorpo);
      return;
    }
    await this.enviar(retido);
  }

  private digitado(): RetidoDoContato | null {
    if (this.formulario.invalid) return null;
    const { telefone, email } = this.formulario.getRawValue();
    const pedido = { telefone: digitosDoTelefone(telefone) ?? telefone, email: email.trim() };
    return { pedido, nome: this.pessoa().nome };
  }

  private async enviar(retido: RetidoDoContato): Promise<void> {
    const pedido = this.pedido();
    const pessoa = { ...this.portaria(), pessoaId: this.pessoa().id };
    const aceito = await pedido.enviar(retido, retido.pedido, (contexto) =>
      this.api.alterarContato(pessoa, retido.pedido, contexto),
    );
    if (this.destroyRef.destroyed || this.pedido() !== pedido) return;
    if (aceito) this.concluir();
    else this.tratarRecusa();
  }

  private tratarRecusa(): void {
    if (pedeReleitura(this.envio().recusa())) this.atualizar.emit();
    levarOFocoARecusa(this.injector, this.idDoCorpo);
  }

  private concluir(): void {
    this.notificacoes.success('Contato alterado');
    this.atualizar.emit();
    this.fechar.emit();
  }

  private iniciar(pedido: PedidoIncerto<RetidoDoContato>): void {
    pedido.reabrir(
      (retido) => this.formulario.setValue(retido.pedido),
      () => {
        const { telefone, email } = this.pessoa();
        this.formulario.setValue({ telefone: formatarTelefone(telefone), email: email ?? '' });
      },
    );
  }
}
