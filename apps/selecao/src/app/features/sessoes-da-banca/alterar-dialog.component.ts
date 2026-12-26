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
import { SessoesDaBancaApi, type SessaoAgendadaDto } from '@uniplus/shared-data/selecao';
import {
  DialogComponent,
  IndisponivelPeloMotivoDirective,
  RecusaNoDialogoComponent,
  SpinnerComponent,
  levarOFocoARecusa,
} from '@uniplus/shared-ui/components';
import { formatarPeriodoBr } from '@uniplus/shared-utils';

import {
  errosDePreenchimento,
  formularioDaSessao,
  periodoEAcessoAlterados,
  valoresDaSessao,
  valoresDoPedido,
  type ErrosDaSessao,
} from './campos-da-sessao';
import { CamposDaSessaoComponent, type Bloqueios } from './campos-da-sessao.component';
import { ComandosDaAgenda } from './comandos-da-agenda';
import { EnviosDaAgenda, type AlteracaoEnviada, type AlvoDaAlteracao } from './envios-da-agenda';
import { EstadoDaAgenda } from './estado-da-agenda';
import { recusaDaAgenda } from './recusas-da-agenda';

let semente = 0;

function ajudaDoLink(informado: boolean | undefined): string {
  return informado
    ? 'Há um link informado. Em branco, ele é mantido.'
    : 'Ainda não informado. Começa com https://.';
}

function bloqueiosDaSessao({ acoes }: SessaoAgendadaDto): Bloqueios {
  const { alterarDados: dados, alterarLinkDaEntrevista: entrevista } = acoes ?? {};
  return {
    dados: dados?.permitida ? undefined : dados?.motivo,
    linkDaEntrevista: entrevista?.permitida === false ? entrevista.motivo : undefined,
  };
}

@Component({
  selector: 'sel-alterar-dialog',
  standalone: true,
  imports: [
    CamposDaSessaoComponent,
    DialogComponent,
    IndisponivelPeloMotivoDirective,
    RecusaNoDialogoComponent,
    SpinnerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './alterar-dialog.component.html',
})
export class AlterarDialogComponent {
  private readonly api = inject(SessoesDaBancaApi);
  private readonly estado = inject(EstadoDaAgenda);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly comandos = inject(ComandosDaAgenda);
  protected readonly pedidoIncerto = inject(EnviosDaAgenda).alteracao;
  protected readonly envio = this.pedidoIncerto.envio;
  private readonly sessao = computed(() => {
    const comando = this.comandos.aberto();
    return comando?.tipo === 'alterar' ? comando.sessao : null;
  });
  protected readonly aberto = computed(() => this.sessao() !== null);
  protected readonly alvo = signal<AlvoDaAlteracao | null>(null);
  protected readonly presencial = computed(() => this.alvo()?.sessao.forma.codigo === 'PRESENCIAL');
  protected readonly bloqueios = computed(() => this.bloqueiosDoAlvo());
  protected readonly ajudaDosLinks = computed(() => ({
    linkDaEntrevista: ajudaDoLink(this.alvo()?.sessao.linkDaEntrevistaInformado),
    linkDaDiscussao: ajudaDoLink(this.alvo()?.sessao.linkDaDiscussaoInformado),
  }));
  protected readonly recusa = computed(() => recusaDaAgenda(this.envio.recusa()));
  protected readonly formulario = formularioDaSessao();
  protected readonly idDoCorpo = `sel-alterar-${++semente}`;
  private readonly conferido = signal(false);

  constructor() {
    effect(() => {
      if (this.aberto()) untracked(() => this.iniciar());
    });
  }

  protected erros(): ErrosDaSessao {
    const locais = this.conferido() ? errosDePreenchimento(this.formulario, this.presencial()) : {};
    return { ...locais, ...this.recusa().campos };
  }

  protected cancelar(): void {
    if (!this.envio.enviando()) this.comandos.fechar();
  }

  protected async alterar(): Promise<void> {
    const alvo = this.alvo();
    if (this.envio.enviando() || !alvo) return;
    const retido = this.pedidoIncerto.retido();
    if (retido) return this.enviar(retido);
    this.conferido.set(true);
    if (Object.keys(errosDePreenchimento(this.formulario, this.presencial())).length > 0) {
      levarOFocoARecusa(this.injector, this.idDoCorpo);
      return;
    }
    await this.enviar(this.montar(alvo));
  }

  private montar(alvo: AlvoDaAlteracao): AlteracaoEnviada {
    const pedido = periodoEAcessoAlterados(this.formulario.getRawValue(), alvo.sessao);
    return { local: this.estado.local(), alvo, pedido };
  }

  private async enviar(alteracao: AlteracaoEnviada): Promise<void> {
    const { local, alvo, pedido } = alteracao;
    const { id, versaoDaSessao } = alvo.sessao;
    const corpo = { id, versaoDaSessao, pedido };
    const aceito = await this.pedidoIncerto.enviar(alteracao, corpo, (contexto) =>
      this.api.alterar(local, alvo.sessao, pedido, contexto),
    );
    if (this.destroyRef.destroyed) return;
    if (aceito) return this.comandos.concluirAlteracao();
    this.comandos.acompanharRecusa(this.envio.recusa());
    levarOFocoARecusa(this.injector, this.idDoCorpo);
  }

  private bloqueiosDoAlvo(): Bloqueios {
    const sessao = this.alvo()?.sessao;
    return sessao ? bloqueiosDaSessao(sessao) : {};
  }

  private iniciar(): void {
    this.pedidoIncerto.reabrir(
      ({ alvo, pedido }) => {
        this.alvo.set(alvo);
        this.formulario.reset(valoresDoPedido(pedido));
      },
      () => this.limpar(),
    );
  }

  private limpar(): void {
    this.conferido.set(false);
    const sessao = this.sessao();
    if (!sessao) return;
    this.formulario.reset(valoresDaSessao(sessao));
    this.alvo.set({ sessao, periodo: formatarPeriodoBr(sessao.inicio, sessao.termino) });
  }
}
