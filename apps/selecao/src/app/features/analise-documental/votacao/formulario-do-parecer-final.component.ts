import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { SituacaoDaVotacaoCodigo } from '@uniplus/shared-data/selecao';
import {
  AlertComponent,
  CampoDeEtiquetasComponent,
  IndisponivelPeloMotivoDirective,
  RecusaNoDialogoComponent,
  SelectComponent,
  SpinnerComponent,
  TextareaComponent,
  recusaVista,
} from '@uniplus/shared-ui/components';
import { map } from 'rxjs';

import { comTextoDaPermissao } from '../../../acesso/textos-da-recusa';
import { cadastroDoComando } from '../cadastro/cadastro-do-comando';
import { LeituraDoCadastro } from '../cadastro/leitura-do-cadastro';
import { contadorDoTexto } from '../../comum-das-bancas/justificativa';
import { tituloDoRegistro } from '../cadastro/titulo-do-registro';
import { opcoesDosMotivos } from '../../comum-das-bancas/opcoes-dos-motivos';
import {
  TAMANHO_DO_ITEM_DO_EDITAL,
  TAMANHO_MAXIMO_DO_TEXTO,
} from '../../comum-das-bancas/regras-do-parecer';
import { AtosDaVotacao, type ParecerFinalAEnviar } from './atos-da-votacao';
import { conclusaoDoParecerFinal } from './conclusao-da-votacao';
import { envioDoAto } from './envio-do-ato';
import { FotosDoParecerComponent } from './fotos-do-parecer.component';
import { LeituraDaVotacao } from './leitura-da-votacao';
import {
  PreenchimentoDoParecerFinal,
  levaItensDoEdital,
  parecerDoRegistro,
  pedidoDoParecer,
  podeRegistrarAgora,
  problemasDoParecer,
  type ParecerEmPreparo,
} from './preenchimento-do-parecer-final';
import { TABELA_DA_VOTACAO, errosDaRecusaDoParecer } from './recusas-da-votacao';
import { TITULO_DA_RECUSA_DO_PARECER } from './textos-da-votacao';

/** O motivo, a justificativa e os itens do edital do parecer final, e o envio dele. */
@Component({
  selector: 'sel-formulario-do-parecer-final',
  standalone: true,
  imports: [
    FotosDoParecerComponent,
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
  styles: `
    /* As fotos ficam ao lado dos campos e passam para cima deles quando a largura não basta. */
    .sel-parecer-com-fotos {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-start;
      gap: 1rem;

      > sel-fotos-do-parecer {
        flex: 1 1 14rem;
        min-inline-size: 0;
      }

      > div {
        flex: 3 1 18rem;
        min-inline-size: 0;
      }
    }
  `,
})
export class FormularioDoParecerFinalComponent {
  private readonly leituraDoCadastro = inject(LeituraDoCadastro);
  private readonly leitura = inject(LeituraDaVotacao);
  protected readonly preenchimento = inject(PreenchimentoDoParecerFinal);
  protected readonly atos = inject(AtosDaVotacao);
  protected readonly idDaSecao = 'sel-parecer-final-da-votacao';
  protected readonly tituloDaRecusa = computed(() =>
    tituloDoRegistro(this.atos.parecer.podeTerSidoRegistrado(), TITULO_DA_RECUSA_DO_PARECER),
  );
  private readonly ato = envioDoAto(this.atos.parecer, () => this.idDaSecao);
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
  /** Enquanto o resultado do envio não é conhecido, o formulário fica. */
  protected readonly oferecido = computed(
    () => podeRegistrarAgora(this.leitura.votacao()) || this.atos.parecer.emAndamento(),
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
    recusaVista(comTextoDaPermissao(this.atos.parecer.recusa()), {}, TABELA_DA_VOTACAO),
  );
  protected readonly visivel = computed(
    () => this.oferecido() || this.impedimentos().length > 0 || this.atos.parecer.recusa() !== null,
  );
  /** Enquanto o resultado do envio não é conhecido, o digitado não muda. */
  protected readonly travado = computed(() => this.atos.parecer.emAndamento());
  protected readonly levaItens = computed(() => levaItensDoEdital(this.leitura.votacao()));
  private readonly problemas = computed(() =>
    problemasDoParecer(this.emTela(), {
      motivos: new Set(this.motivosDoSentido().map((motivo) => motivo.motivoDeDecisaoId)),
      itemRecusado: this.levaItens() && this.itemRecusado(),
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
  protected readonly semVersao = computed(() => this.leituraDoCadastro.etag() === '');
  /** `id` do texto que explica por que não se pode enviar agora. */
  protected readonly idDoMotivoDoBotao = computed(() => {
    if (this.atos.parecer.situacao() === 'enviando') return `${this.idDaSecao}-enviando`;
    if (this.travado()) return `${this.idDaSecao}-sem-resultado`;
    return this.semVersao() ? `${this.idDaSecao}-sem-versao` : null;
  });
  protected readonly rotulo = computed(() => {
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
    const comando = this.comandoMontado();
    if (comando) void this.enviar(comando);
    else this.ato.focarOAviso();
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

  private enviar(comando: ParecerFinalAEnviar): Promise<void> {
    this.tentou.set(false);
    this.preenchimento.marcarEnvio(this.registrado());
    return this.ato.enviar(comando, this.consultaDe(comando));
  }

  /** A consulta que reconhece o parecer enviado, a partir do que vale antes dele. */
  private consultaDe({ local, avaliacaoId, pedido }: ParecerFinalAEnviar) {
    const leitura = this.leituraDoCadastro;
    const anteriorId = leitura.cadastro()?.parecerVigente?.parecerId ?? null;
    const reconhecer = conclusaoDoParecerFinal(anteriorId, pedido);
    return () => leitura.consultarSituacao({ local, avaliacaoId }, reconhecer);
  }

  private comandoMontado(): ParecerFinalAEnviar | null {
    this.tentou.set(true);
    const doComando = cadastroDoComando(this.leituraDoCadastro);
    const votacao = this.leitura.votacao();
    if (!doComando || !votacao || this.resumo().length > 0) return null;
    return { ...doComando, pedido: pedidoDoParecer(this.emTela(), votacao) };
  }
}
