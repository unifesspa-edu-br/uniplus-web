import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import type { CadastroAbertoDto } from '@uniplus/shared-data/selecao';
import { IndisponivelPeloMotivoDirective, SpinnerComponent } from '@uniplus/shared-ui/components';

import { RecusaNoDialogoComponent } from '../../../envio-de-comando/recusa-no-dialogo.component';
import type { CadastroDosArquivos } from '../cadastro/arquivos-do-documento.component';
import { ListaDeConferenciaComponent } from '../cadastro/lista-de-conferencia.component';
import { DocumentosDoCadastroComponent } from '../cadastro/documentos-do-cadastro.component';
import { BlocoDoAceiteComponent } from './bloco-do-aceite.component';
import { documentosDoCadastro } from '../cadastro/documento-do-cadastro';
import { seDecide } from './documento-do-parecer';
import { DocumentosPorSituacaoComponent } from './documentos-por-situacao.component';
import { EnvioDoParecer, type DesfechoDoEnvio, type ParecerAEnviar } from './envio-do-parecer';
import { SEM_ERROS, juntarErros, temErros } from './erros-do-parecer';
import { EstadoDoParecer } from './estado-do-parecer';
import { impedimentosDoRegistro } from './impedimentos-do-registro';
import { opcoesDosMotivos } from './opcoes-dos-motivos';
import { providenciaDaRecusa, recusaDoParecer } from './recusas-do-parecer';
import { documentosADecidir } from './situacao-dos-documentos';

const TEXTO_INCERTO =
  'Não recebemos a resposta do servidor e não sabemos se o parecer foi registrado. Repita o envio: o sistema não registra duas vezes o mesmo parecer.';

let semente = 0;

@Component({
  selector: 'sel-formulario-do-parecer',
  standalone: true,
  imports: [
    IndisponivelPeloMotivoDirective,
    SpinnerComponent,
    RecusaNoDialogoComponent,
    BlocoDoAceiteComponent,
    DocumentosDoCadastroComponent,
    DocumentosPorSituacaoComponent,
    ListaDeConferenciaComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './formulario-do-parecer.component.html',
})
export class FormularioDoParecerComponent {
  readonly cadastro = input.required<CadastroAbertoDto>();
  readonly arquivosDe = input.required<CadastroDosArquivos>();
  /** A versão do cadastro em tela, que o envio manda em `If-Match`. */
  readonly etag = input.required<string>();
  readonly carregando = input.required<boolean>();
  readonly registrado = output<void>();
  /** O cadastro mudou e precisa ser lido de novo. */
  readonly desatualizado = output<void>();
  /** O cadastro deixou de ser da pessoa, ou já não se altera. */
  readonly retirado = output<void>();

  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly estado = inject(EstadoDoParecer);
  protected readonly envio = inject(EnvioDoParecer);
  private readonly conferido = signal(false);

  protected readonly id = `sel-parecer-${++semente}`;
  protected readonly textoIncerto = TEXTO_INCERTO;
  private readonly recusa = computed(() => {
    const recusa = this.envio.recusa();
    // A distribuição vale para a tela no momento da resposta; editar depois não muda o resumo.
    return untracked(() => recusaDoParecer(recusa, this.envio.enviado(), this.camposEmTela()));
  });
  protected readonly resumo = computed(() => ({ campos: {}, ...this.recusa() }));
  protected readonly erros = computed(() =>
    juntarErros(this.conferido() ? this.estado.errosDaTela() : SEM_ERROS, this.recusa().erros),
  );
  /** Os itens da conferência que a recusa aponta e seguem sem marcação. */
  protected readonly semMarcacao = computed(() => {
    const erros = this.erros().conferencia;
    const respostas = this.estado.respostas();
    return this.estado.conferencia().filter(({ chave }) => erros[chave] && !respostas[chave]);
  });
  protected readonly semDecisaoPrevista = computed(() =>
    documentosDoCadastro(this.cadastro()).filter((documento) => !seDecide(documento)),
  );
  protected readonly motivosFavoraveis = computed(() =>
    opcoesDosMotivos(this.estado.motivosFavoraveis()),
  );
  protected readonly aDecidir = computed(() =>
    documentosADecidir(this.estado.documentos(), this.estado.valores()),
  );
  protected readonly impedimentos = computed(() =>
    impedimentosDoRegistro(this.cadastro(), this.estado.documentos(), this.etag()),
  );
  /** Enquanto o envio não se resolve, o digitado não muda: a repetição manda o mesmo parecer. */
  protected readonly travado = computed(
    () => this.envio.enviando() || this.envio.semConfirmacao() !== null,
  );
  /** `id` do texto que explica por que não se pode enviar agora; repetir um envio não se impede. */
  protected readonly idDoMotivo = computed(() => {
    if (this.envio.enviando()) return `${this.id}-enviando`;
    if (this.envio.semConfirmacao()) return null;
    if (this.carregando()) return `${this.id}-carregando`;
    return this.impedimentos().length > 0 ? `${this.id}-impedimentos` : null;
  });

  constructor() {
    effect(() => {
      const travado = this.travado();
      untracked(() => this.travar(travado));
    });
  }

  protected async registrar(): Promise<void> {
    if (this.envio.enviando() || this.idDoMotivo() !== null) return;
    const parecer = this.envio.semConfirmacao() ?? this.parecerPreenchido();
    if (!parecer) {
      this.focarOPrimeiroErro();
      return;
    }
    const desfecho = await this.envio.enviar(parecer);
    if (desfecho !== null && !this.destroyRef.destroyed) this.concluir(desfecho);
  }

  private travar(travado: boolean): void {
    if (travado) this.estado.formulario.disable();
    else this.estado.formulario.enable();
  }

  private parecerPreenchido(): ParecerAEnviar | null {
    this.conferido.set(true);
    if (temErros(this.estado.errosDaTela())) return null;
    const { local, avaliacaoId } = this.arquivosDe();
    return { local, avaliacaoId, etag: this.etag(), pedido: this.estado.pedido() };
  }

  private concluir(desfecho: DesfechoDoEnvio): void {
    if (desfecho === 'registrado') {
      this.conferido.set(false);
      this.estado.confirmarRegistro();
      this.registrado.emit();
    } else if (desfecho === 'recusado') this.reagirARecusa();
    else this.focarOPrimeiroErro();
  }

  private reagirARecusa(): void {
    const problema = this.envio.recusa()?.problema;
    const providencia = problema ? providenciaDaRecusa(problema) : 'nenhuma';
    if (providencia === 'retirar') {
      this.retirado.emit();
      return;
    }
    if (providencia === 'reler') this.desatualizado.emit();
    this.focarOPrimeiroErro();
  }

  /** O primeiro campo com problema; sem nenhum, o resumo das recusas. */
  private focarOPrimeiroErro(): void {
    afterNextRender(
      () => {
        const corpo = document.getElementById(this.id);
        const campo = corpo?.querySelector<HTMLElement>(
          '[aria-invalid="true"], [data-erro-do-documento]',
        );
        (campo ?? corpo?.querySelector<HTMLElement>('[data-recusa-geral]'))?.focus();
      },
      { injector: this.injector },
    );
  }

  private camposEmTela() {
    return {
      documentos: this.estado.documentos(),
      chaves: this.estado.conferencia().map((item) => item.chave),
      valores: this.estado.valores(),
    };
  }
}
