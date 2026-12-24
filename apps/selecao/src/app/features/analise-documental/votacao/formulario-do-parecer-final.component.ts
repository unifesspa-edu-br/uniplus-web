import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  Injector,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import {
  type ComandoSobreOCadastro,
  type PedidoDeParecerDaVotacaoDto,
  SituacaoDaVotacaoCodigo,
} from '@uniplus/shared-data/selecao';
import {
  AlertComponent,
  CampoDeEtiquetasComponent,
  IndisponivelPeloMotivoDirective,
  RecusaNoDialogoComponent,
  SelectComponent,
  SpinnerComponent,
  TextareaComponent,
  levarOFocoARecusa,
  recusaVista,
} from '@uniplus/shared-ui/components';
import { map } from 'rxjs';

import { cadastroDoComando } from '../cadastro/cadastro-do-comando';
import { LeituraDoCadastro } from '../cadastro/leitura-do-cadastro';
import { contadorDoTexto } from '../justificativa';
import { opcoesDosMotivos } from '../parecer/opcoes-dos-motivos';
import { TAMANHO_DO_ITEM_DO_EDITAL, TAMANHO_MAXIMO_DO_TEXTO } from '../parecer/regras-do-parecer';
import { AtosDaVotacao } from './atos-da-votacao';
import { LeituraDaVotacao } from './leitura-da-votacao';
import {
  PreenchimentoDoParecerFinal,
  parecerDoRegistro,
  pedidoDoParecer,
  podeRegistrarAgora,
  problemasDoParecer,
  type ParecerEmPreparo,
} from './preenchimento-do-parecer-final';
import {
  TABELA_DA_VOTACAO,
  errosDaRecusaDoParecer,
  reagirARecusaDoAto,
} from './recusas-da-votacao';

const TITULO_DA_RECUSA = 'Não foi possível registrar o parecer';

/** O motivo, a justificativa e os itens do edital do parecer final, e o envio dele. */
@Component({
  selector: 'sel-formulario-do-parecer-final',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    AlertComponent,
    CampoDeEtiquetasComponent,
    IndisponivelPeloMotivoDirective,
    RecusaNoDialogoComponent,
    SelectComponent,
    SpinnerComponent,
    TextareaComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './formulario-do-parecer-final.component.html',
})
export class FormularioDoParecerFinalComponent {
  private readonly leituraDoCadastro = inject(LeituraDoCadastro);
  private readonly leitura = inject(LeituraDaVotacao);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly preenchimento = inject(PreenchimentoDoParecerFinal);
  protected readonly atos = inject(AtosDaVotacao);
  protected readonly idDaSecao = 'sel-parecer-final-da-votacao';
  protected readonly tituloDaRecusa = TITULO_DA_RECUSA;
  protected readonly tamanhoDoItem = TAMANHO_DO_ITEM_DO_EDITAL;
  protected readonly motivoId = new FormControl('', { nonNullable: true });
  protected readonly fundamentacao = new FormControl('', { nonNullable: true });
  protected readonly itensDoEdital = new FormControl<readonly string[]>([], { nonNullable: true });
  private readonly tentou = signal(false);
  private readonly itemRecusado = toSignal(
    this.itensDoEdital.statusChanges.pipe(map(() => this.itensDoEdital.hasError('itensRecusados'))),
    { initialValue: false },
  );
  private readonly registrado = computed(() =>
    parecerDoRegistro(this.leituraDoCadastro.cadastro()?.parecerVigente),
  );
  protected readonly emTela = computed(() => this.preenchimento.emTela(this.registrado()));
  protected readonly registradoMudou = computed(() =>
    this.preenchimento.registradoMudou(this.registrado()),
  );
  private readonly motivosDoSentido = computed(() => {
    const apurado = this.leitura.votacao()?.apuracao?.sentido.codigo;
    const motivos = this.leituraDoCadastro.cadastro()?.motivosDeDecisao ?? [];
    return motivos.filter((motivo) => motivo.sentido.codigo === apurado);
  });
  protected readonly motivos = computed(() => opcoesDosMotivos(this.motivosDoSentido()));
  /** Enquanto o envio não se resolve, o formulário fica para ser repetido. */
  protected readonly oferecido = computed(
    () =>
      podeRegistrarAgora(this.leitura.votacao()) ||
      this.atos.parecer.enviando() ||
      this.atos.parecer.semConfirmacao() !== null,
  );
  /** Só quem conduz lê por que não pode registrar, e só depois de encerrada a votação. */
  protected readonly impedimentos = computed(() => {
    const votacao = this.leitura.votacao();
    if (
      !votacao?.minhaParticipacao.conduz ||
      votacao.situacao.codigo === SituacaoDaVotacaoCodigo.ABERTA
    )
      return [];
    return this.oferecido() ? [] : votacao.minhaParticipacao.impedimentosDoParecer;
  });
  protected readonly recusa = computed(() =>
    recusaVista(this.atos.parecer.recusa(), {}, TABELA_DA_VOTACAO),
  );
  protected readonly visivel = computed(
    () => this.oferecido() || this.impedimentos().length > 0 || this.atos.parecer.recusa() !== null,
  );
  protected readonly travado = computed(
    () => this.atos.parecer.enviando() || this.atos.parecer.semConfirmacao() !== null,
  );
  private readonly problemas = computed(() =>
    problemasDoParecer(this.emTela(), {
      motivos: new Set(this.motivosDoSentido().map((motivo) => motivo.motivoDeDecisaoId)),
      itemRecusado: this.itemRecusado(),
    }),
  );
  protected readonly erros = computed(() => {
    if (this.tentou()) return this.problemas();
    const problema = this.atos.parecer.recusa()?.problema;
    return errosDaRecusaDoParecer(problema, this.atos.parecer.enviado()?.pedido);
  });
  protected readonly resumo = computed(() =>
    this.tentou() ? Object.values(this.problemas()).filter(Boolean) : [],
  );
  protected readonly contador = computed(() =>
    contadorDoTexto(this.emTela().fundamentacao, TAMANHO_MAXIMO_DO_TEXTO),
  );
  protected readonly semVersao = computed(
    () => this.atos.parecer.semConfirmacao() === null && this.leituraDoCadastro.etag() === '',
  );
  protected readonly idDoMotivoDoBotao = computed(() => {
    if (this.atos.parecer.enviando()) return `${this.idDaSecao}-enviando`;
    return this.semVersao() ? `${this.idDaSecao}-sem-versao` : null;
  });
  protected readonly rotulo = computed(() => {
    if (this.atos.parecer.semConfirmacao() !== null) return 'Repetir envio';
    const registrado = this.leituraDoCadastro.cadastro()?.parecerVigente;
    return registrado ? 'Corrigir parecer' : 'Registrar parecer';
  });

  constructor() {
    effect(() => this.refletir(this.emTela()));
    effect(() => this.travar(this.travado()));
    this.motivoId.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe((motivoId) => this.alterar({ motivoId }));
    this.fundamentacao.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe((fundamentacao) => this.alterar({ fundamentacao }));
    this.itensDoEdital.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe((itensDoEdital) => this.alterar({ itensDoEdital }));
  }

  protected alterar(mudanca: Partial<ParecerEmPreparo>): void {
    this.preenchimento.alterar(mudanca, this.registrado());
  }

  protected acionar(): void {
    if (this.idDoMotivoDoBotao() !== null) return;
    const comando = this.atos.parecer.semConfirmacao() ?? this.comandoMontado();
    if (comando) void this.enviar(comando);
    else this.focarOAviso();
  }

  /** Só escreve o que difere: escrever nos itens apaga o que ainda está sendo digitado. */
  private refletir({ motivoId, fundamentacao, itensDoEdital }: ParecerEmPreparo): void {
    const semEvento = { emitEvent: false };
    if (this.motivoId.value !== motivoId) this.motivoId.setValue(motivoId, semEvento);
    if (this.fundamentacao.value !== fundamentacao) {
      this.fundamentacao.setValue(fundamentacao, semEvento);
    }
    if (this.itensDoEdital.value.join('\n') !== itensDoEdital.join('\n')) {
      this.itensDoEdital.setValue(itensDoEdital, semEvento);
    }
  }

  private travar(travado: boolean): void {
    for (const campo of [this.motivoId, this.fundamentacao, this.itensDoEdital]) {
      if (travado) campo.disable({ emitEvent: false });
      else campo.enable({ emitEvent: false });
    }
  }

  private comandoMontado(): ComandoSobreOCadastro<PedidoDeParecerDaVotacaoDto> | null {
    this.tentou.set(true);
    const doComando = cadastroDoComando(this.leituraDoCadastro);
    const numero = this.leitura.votacao()?.numeroDaVotacao;
    if (!doComando || numero === undefined || this.resumo().length > 0) return null;
    return { ...doComando, pedido: pedidoDoParecer(this.emTela(), numero) };
  }

  private async enviar(comando: ComandoSobreOCadastro<PedidoDeParecerDaVotacaoDto>): Promise<void> {
    this.tentou.set(false);
    this.atos.descartarAsRecusasAlemDe(this.atos.parecer);
    const desfecho = await this.atos.parecer.enviar(comando);
    if (desfecho === null) return;
    if (desfecho === 'aceito') this.confirmar();
    else if (desfecho === 'recusado') this.reagirARecusa();
    else this.focarOAviso();
  }

  private confirmar(): void {
    this.preenchimento.descartar();
    this.leituraDoCadastro.concluirAcao('Parecer registrado.');
    this.leitura.reler();
  }

  private reagirARecusa(): void {
    const leituras = { cadastro: this.leituraDoCadastro, votacao: this.leitura };
    const problema = this.atos.parecer.recusa()?.problema;
    if (reagirARecusaDoAto(leituras, problema, TITULO_DA_RECUSA)) this.focarOAviso();
  }

  private focarOAviso(): void {
    if (!this.destroyRef.destroyed) levarOFocoARecusa(this.injector, this.idDaSecao);
  }
}
