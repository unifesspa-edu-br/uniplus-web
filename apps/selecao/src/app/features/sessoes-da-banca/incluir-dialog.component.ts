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
import { FormControl } from '@angular/forms';
import { SessoesDaBancaApi } from '@uniplus/shared-data/selecao';
import {
  DialogComponent,
  IndisponivelPeloMotivoDirective,
  RecusaNoDialogoComponent,
  SpinnerComponent,
  levarOFocoARecusa,
} from '@uniplus/shared-ui/components';
import { formatarPeriodoBr } from '@uniplus/shared-utils';

import { ComandosDaAgenda } from './comandos-da-agenda';
import { EnviosDaAgenda, type AlvoDaInclusao, type InclusaoEnviada } from './envios-da-agenda';
import { EstadoDaAgenda } from './estado-da-agenda';
import { MarcacaoDePessoas, mesmasPessoas, participanteDoPedido } from './marcacao-de-pessoas';
import { PessoasDoEnvioComponent } from './pessoas-do-envio.component';
import { recusaDaAgenda, recusasPorPessoa } from './recusas-da-agenda';
import { erroDoMotivo } from './motivo-da-remarcacao';
import { MotivoDaRemarcacaoComponent } from './motivo-da-remarcacao.component';

let semente = 0;

@Component({
  selector: 'sel-incluir-dialog',
  standalone: true,
  imports: [
    DialogComponent,
    IndisponivelPeloMotivoDirective,
    MotivoDaRemarcacaoComponent,
    PessoasDoEnvioComponent,
    RecusaNoDialogoComponent,
    SpinnerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './incluir-dialog.component.html',
})
export class IncluirDialogComponent {
  private readonly api = inject(SessoesDaBancaApi);
  private readonly estado = inject(EstadoDaAgenda);
  private readonly marcacao = inject(MarcacaoDePessoas);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly comandos = inject(ComandosDaAgenda);
  protected readonly pedidoIncerto = inject(EnviosDaAgenda).inclusao;
  protected readonly envio = this.pedidoIncerto.envio;
  private readonly sessao = computed(() => {
    const comando = this.comandos.aberto();
    return comando?.tipo === 'incluir' ? comando.sessao : null;
  });
  protected readonly aberto = computed(() => this.sessao() !== null);
  protected readonly alvo = signal<AlvoDaInclusao | null>(null);
  protected readonly recusa = computed(() => recusaDaAgenda(this.envio.recusa()));
  protected readonly porPessoa = computed(() => recusasPorPessoa(this.envio.recusa()));
  protected readonly idDoCorpo = `sel-incluir-${++semente}`;
  protected readonly motivo = new FormControl('', { nonNullable: true });
  protected readonly exigeMotivo = computed(
    () => this.alvo()?.pessoas.some((pessoa) => pessoa.exigeMotivoDaRemarcacao === true) ?? false,
  );
  private readonly conferido = signal(false);

  constructor() {
    effect(() => {
      if (this.aberto()) untracked(() => this.iniciar());
    });
  }

  protected cancelar(): void {
    if (!this.envio.enviando()) this.comandos.fechar();
  }

  protected erroDoMotivo(): string | undefined {
    return erroDoMotivo(
      this.envio.recusa(),
      this.motivo.value,
      this.conferido(),
      this.exigeMotivo(),
    );
  }

  protected async incluir(): Promise<void> {
    const alvo = this.alvo();
    if (this.envio.enviando() || !alvo) return;
    const retido = this.pedidoIncerto.retido();
    if (retido) return this.enviar(retido);
    this.conferido.set(true);
    if (this.exigeMotivo() && (!this.motivo.value.trim() || this.motivo.value.length > 500)) {
      levarOFocoARecusa(this.injector, this.idDoCorpo);
      return;
    }
    await this.enviar(this.montar(alvo));
  }

  private montar(alvo: AlvoDaInclusao): InclusaoEnviada {
    const pedido = {
      participantes: alvo.pessoas.map(participanteDoPedido),
      ...(this.exigeMotivo() ? { motivoDaRemarcacao: this.motivo.value } : {}),
    };
    return { local: this.estado.local(), alvo, pedido };
  }

  private async enviar(inclusao: InclusaoEnviada): Promise<void> {
    const { local, alvo, pedido } = inclusao;
    const { id, versaoDaSessao } = alvo.sessao;
    const corpo = { id, versaoDaSessao, pedido };
    const aceito = await this.pedidoIncerto.enviar(inclusao, corpo, (contexto) =>
      this.api.incluir(local, alvo.sessao, pedido, contexto),
    );
    if (aceito) this.motivo.reset('');
    if (aceito && this.comandos.daBancaEmVista(local))
      return this.comandos.concluir('Pessoas incluídas na sessão', alvo.pessoas);
    if (aceito || this.destroyRef.destroyed) return;
    this.comandos.acompanharRecusa(this.envio.recusa());
    levarOFocoARecusa(this.injector, this.idDoCorpo);
  }

  private iniciar(): void {
    this.pedidoIncerto.reabrir(
      ({ alvo, pedido }) => {
        this.alvo.set(alvo);
        this.motivo.reset(pedido.motivoDaRemarcacao ?? '');
      },
      () => this.atualizarAlvo(),
    );
  }

  private atualizarAlvo(): void {
    const anterior = this.alvo();
    const atual = this.alvoDasMarcadas();
    if (
      !anterior ||
      !atual ||
      anterior.sessao.id !== atual.sessao.id ||
      !mesmasPessoas(anterior.pessoas, atual.pessoas)
    ) {
      this.conferido.set(false);
      this.motivo.reset('');
    }
    this.alvo.set(atual);
  }

  private alvoDasMarcadas(): AlvoDaInclusao | null {
    const sessao = this.sessao();
    if (!sessao) return null;
    const periodo = formatarPeriodoBr(sessao.inicio, sessao.termino);
    return { sessao, periodo, pessoas: this.marcacao.pessoas() };
  }
}
