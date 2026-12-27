import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { SentidoDoMotivoCodigo } from '@uniplus/shared-data/selecao';
import {
  AlertComponent,
  IndisponivelPeloMotivoDirective,
  SpinnerComponent,
  TextareaComponent,
} from '@uniplus/shared-ui/components';

import { cadastroDoComando } from '../cadastro/cadastro-do-comando';
import { comMarcacao, type MarcacaoFeita } from '../cadastro/conferencia';
import { LeituraDoCadastro } from '../cadastro/leitura-do-cadastro';
import { ListaDeConferenciaComponent } from '../cadastro/lista-de-conferencia.component';
import { contadorDoTexto } from '../../comum-das-bancas/justificativa';
import { TAMANHO_MAXIMO_DO_TEXTO } from '../../comum-das-bancas/regras-do-parecer';
import { AtosDaVotacao, type VotoAEnviar } from './atos-da-votacao';
import { conclusaoDoVoto } from './conclusao-da-votacao';
import { envioDoAto } from './envio-do-ato';
import { LeituraDaVotacao } from './leitura-da-votacao';
import { PreenchimentoDoVoto, pedidoDoVoto, problemasDoVoto } from './preenchimento-do-voto';
import { errosDaRecusaDoVoto } from './recusas-da-votacao';

const SENTIDOS: readonly { readonly codigo: SentidoDoMotivoCodigo; readonly rotulo: string }[] = [
  { codigo: SentidoDoMotivoCodigo.FAVORAVEL, rotulo: 'Favorável' },
  { codigo: SentidoDoMotivoCodigo.DESFAVORAVEL, rotulo: 'Desfavorável' },
];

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
  protected readonly preenchimento = inject(PreenchimentoDoVoto);
  protected readonly atos = inject(AtosDaVotacao);
  /** Onde estão os avisos que recebem o foco depois de um envio sem êxito. */
  readonly idDaSecao = input.required<string>();
  private readonly ato = envioDoAto(this.atos.voto, () => this.idDaSecao());
  protected readonly id = `sel-voto-${++semente}`;
  protected readonly sentidos = SENTIDOS;
  protected readonly observacao = new FormControl('', { nonNullable: true });
  private readonly tentou = signal(false);
  protected readonly itens = computed(
    () => this.leituraDoCadastro.cadastro()?.itensDeConferencia ?? [],
  );
  /** Enquanto o resultado do envio não é conhecido, o preenchido não muda. */
  protected readonly travado = computed(() => this.atos.voto.emAndamento());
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
  protected readonly contador = computed(() =>
    contadorDoTexto(this.preenchimento.voto().observacao, TAMANHO_MAXIMO_DO_TEXTO),
  );
  /** O voto que encerra a votação não se altera depois. */
  protected readonly encerraComEsteVoto = computed(() => {
    const votacao = this.leitura.votacao();
    if (!votacao?.encerraSozinha || votacao.faltam !== 1) return false;
    return !votacao.minhaParticipacao.meuVoto;
  });
  protected readonly semVersao = computed(() => this.leituraDoCadastro.etag() === '');
  /** `id` do texto que explica por que não se pode enviar agora. */
  protected readonly idDoMotivo = computed(() => {
    if (this.atos.voto.situacao() === 'enviando') return `${this.id}-enviando`;
    if (this.travado()) return `${this.id}-sem-resultado`;
    return this.semVersao() ? `${this.id}-sem-versao` : null;
  });
  protected readonly rotulo = computed(() => {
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
    const comando = this.comandoMontado();
    if (comando) void this.enviar(comando);
    else this.ato.focarOAviso();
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

  private enviar(comando: VotoAEnviar): Promise<void> {
    this.tentou.set(false);
    this.preenchimento.marcarEnvio();
    return this.ato.enviar(comando, this.consultaDe(comando));
  }

  /** A consulta que reconhece o voto enviado, a partir do que vale antes dele. */
  private consultaDe({ local, avaliacaoId, pedido }: VotoAEnviar) {
    const leitura = this.leitura;
    const antes = leitura.votacao()?.minhaParticipacao.meuVoto;
    const reconhecer = conclusaoDoVoto(antes, pedido);
    return () => leitura.consultarSituacao({ local, avaliacaoId }, reconhecer);
  }

  private comandoMontado(): VotoAEnviar | null {
    this.tentou.set(true);
    const doComando = cadastroDoComando(this.leituraDoCadastro);
    const numero = this.leitura.votacao()?.numeroDaVotacao;
    if (!doComando || numero === undefined) return null;
    const pedido = pedidoDoVoto(this.preenchimento.voto(), this.itens(), numero);
    return pedido ? { ...doComando, pedido } : null;
  }
}
