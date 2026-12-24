import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  Injector,
  computed,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import {
  type ComandoSobreOCadastro,
  type PedidoDeVotoDto,
  type VotoRegistradoDto,
  SentidoDoMotivoCodigo,
} from '@uniplus/shared-data/selecao';
import {
  AlertComponent,
  IndisponivelPeloMotivoDirective,
  SpinnerComponent,
  TextareaComponent,
  levarOFocoARecusa,
  mensagensDasRecusas,
} from '@uniplus/shared-ui/components';

import { cadastroDoComando } from '../cadastro/cadastro-do-comando';
import { comMarcacao, type MarcacaoFeita } from '../cadastro/conferencia';
import { LeituraDoCadastro } from '../cadastro/leitura-do-cadastro';
import { ListaDeConferenciaComponent } from '../cadastro/lista-de-conferencia.component';
import { providenciaDaRecusa } from '../cadastro/providencia-da-recusa';
import { TAMANHO_MAXIMO_DO_TEXTO } from '../parecer/regras-do-parecer';
import { AtosDaVotacao } from './atos-da-votacao';
import { LeituraDaVotacao } from './leitura-da-votacao';
import { PreenchimentoDoVoto, pedidoDoVoto, problemasDoVoto } from './preenchimento-do-voto';
import { TABELA_DA_VOTACAO, errosDaRecusaDoVoto } from './recusas-da-votacao';

export const TITULO_DA_RECUSA_DO_VOTO = 'Não foi possível registrar o voto';

const SENTIDOS: readonly { readonly codigo: SentidoDoMotivoCodigo; readonly rotulo: string }[] = [
  { codigo: SentidoDoMotivoCodigo.FAVORAVEL, rotulo: 'Favorável' },
  { codigo: SentidoDoMotivoCodigo.DESFAVORAVEL, rotulo: 'Desfavorável' },
];

function avisoDoVoto(registrado: VotoRegistradoDto | null): string {
  if (!registrado?.votacaoEncerrada) return 'Voto registrado.';
  const { numeroDaVotacao, novaVotacao } = registrado;
  if (novaVotacao === undefined) return 'Voto registrado. A votação foi encerrada.';
  return `Voto registrado. A votação ${numeroDaVotacao} terminou sem decisão, e a votação ${novaVotacao} está aberta.`;
}

let semente = 0;

/** O sentido, os critérios e a observação do voto, e o envio dele. */
@Component({
  selector: 'sel-formulario-do-voto',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    AlertComponent,
    IndisponivelPeloMotivoDirective,
    ListaDeConferenciaComponent,
    SpinnerComponent,
    TextareaComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './formulario-do-voto.component.html',
})
export class FormularioDoVotoComponent {
  private readonly leituraDoCadastro = inject(LeituraDoCadastro);
  private readonly leitura = inject(LeituraDaVotacao);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly preenchimento = inject(PreenchimentoDoVoto);
  protected readonly atos = inject(AtosDaVotacao);
  /** Onde estão os avisos que recebem o foco depois de um envio sem êxito. */
  readonly idDaSecao = input.required<string>();
  protected readonly id = `sel-voto-${++semente}`;
  protected readonly sentidos = SENTIDOS;
  protected readonly observacao = new FormControl('', { nonNullable: true });
  private readonly tentou = signal(false);
  protected readonly itens = computed(
    () => this.leituraDoCadastro.cadastro()?.itensDeConferencia ?? [],
  );
  protected readonly travado = computed(
    () => this.atos.voto.enviando() || this.atos.voto.semConfirmacao() !== null,
  );
  private readonly problemas = computed(() =>
    problemasDoVoto(this.preenchimento.voto(), this.itens()),
  );
  protected readonly erros = computed(() => {
    if (this.tentou()) return this.problemas();
    const problema = this.atos.voto.recusa()?.problema;
    return errosDaRecusaDoVoto(problema, this.atos.voto.enviado()?.pedido);
  });
  protected readonly resumo = computed(() => {
    if (!this.tentou()) return [];
    const { sentido, observacao, marcacoes } = this.problemas();
    const faltam = Object.keys(marcacoes).length;
    const lista = faltam > 0 ? `Marque todos os itens da lista. Falta marcar ${faltam}.` : '';
    return [sentido, lista, observacao].filter(Boolean);
  });
  protected readonly contador = computed(
    () => `${this.preenchimento.voto().observacao.length} de ${TAMANHO_MAXIMO_DO_TEXTO}`,
  );
  /** O voto que encerra a votação não se altera depois. */
  protected readonly encerraComEsteVoto = computed(() => {
    const votacao = this.leitura.votacao();
    if (!votacao?.encerraSozinha || votacao.faltam !== 1) return false;
    return !votacao.minhaParticipacao.meuVoto;
  });
  protected readonly semVersao = computed(
    () => this.atos.voto.semConfirmacao() === null && this.leituraDoCadastro.etag() === '',
  );
  protected readonly idDoMotivo = computed(() => {
    if (this.atos.voto.enviando()) return `${this.id}-enviando`;
    return this.semVersao() ? `${this.id}-sem-versao` : null;
  });
  protected readonly rotulo = computed(() => {
    if (this.atos.voto.semConfirmacao() !== null) return 'Repetir envio';
    const meuVoto = this.leitura.votacao()?.minhaParticipacao.meuVoto;
    return meuVoto ? 'Alterar voto' : 'Registrar voto';
  });

  constructor() {
    this.ligarObservacao();
  }

  protected marcar(marcacao: MarcacaoFeita): void {
    const marcacoes = comMarcacao(this.preenchimento.voto().marcacoes, marcacao);
    this.preenchimento.alterar({ marcacoes });
  }

  protected acionar(): void {
    if (this.idDoMotivo() !== null) return;
    const comando = this.atos.voto.semConfirmacao() ?? this.comandoMontado();
    if (comando) void this.enviar(comando);
    else this.focarOAviso();
  }

  private ligarObservacao(): void {
    effect(() => {
      const { observacao } = this.preenchimento.voto();
      if (observacao !== this.observacao.value) {
        this.observacao.setValue(observacao, { emitEvent: false });
      }
    });
    effect(() => {
      if (this.travado()) this.observacao.disable({ emitEvent: false });
      else this.observacao.enable({ emitEvent: false });
    });
    this.observacao.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe((observacao) => this.preenchimento.alterar({ observacao }));
  }

  private comandoMontado(): ComandoSobreOCadastro<PedidoDeVotoDto> | null {
    this.tentou.set(true);
    const doComando = cadastroDoComando(this.leituraDoCadastro);
    const numero = this.leitura.votacao()?.numeroDaVotacao;
    if (!doComando || numero === undefined) return null;
    const pedido = pedidoDoVoto(this.preenchimento.voto(), this.itens(), numero);
    return pedido ? { ...doComando, pedido } : null;
  }

  private async enviar(comando: ComandoSobreOCadastro<PedidoDeVotoDto>): Promise<void> {
    this.tentou.set(false);
    const desfecho = await this.atos.voto.enviar(comando);
    if (desfecho === null) return;
    // O formulário pode ter saído da tela durante o envio; o desfecho vale mesmo assim.
    if (desfecho === 'aceito') this.confirmar();
    else if (desfecho === 'recusado') this.reagirARecusa();
    else this.focarOAviso();
  }

  private focarOAviso(): void {
    if (!this.destroyRef.destroyed) levarOFocoARecusa(this.injector, this.idDaSecao());
  }

  private confirmar(): void {
    const aviso = avisoDoVoto(this.atos.voto.resposta());
    this.preenchimento.descartar();
    this.leituraDoCadastro.concluirAcao(aviso);
    this.leitura.reler();
  }

  /** A recusa pode ser sinal de que a votação mudou: ela é lida de novo. */
  private reagirARecusa(): void {
    const problema = this.atos.voto.recusa()?.problema;
    const providencia = problema ? providenciaDaRecusa(problema) : 'nenhuma';
    if (problema && providencia === 'retirar') {
      const mensagens = mensagensDasRecusas(problema, TABELA_DA_VOTACAO);
      this.leituraDoCadastro.retirar({ titulo: TITULO_DA_RECUSA_DO_VOTO, mensagens });
      return;
    }
    this.leitura.reler();
    if (providencia === 'reler') this.leituraDoCadastro.reler();
    this.focarOAviso();
  }
}
