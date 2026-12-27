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
  signal,
  untracked,
} from '@angular/core';
import type { CadastroAbertoDto, ParecerRegistradoDto } from '@uniplus/shared-data/selecao';
import {
  IndisponivelPeloMotivoDirective,
  SpinnerComponent,
  RecusaNoDialogoComponent,
} from '@uniplus/shared-ui/components';

import { comTextoDaPermissao } from '../../../acesso/textos-da-recusa';
import { DocumentosPorSituacaoComponent } from '../../comum-das-bancas/documentos-por-situacao.component';
import type { EnvioConferido } from '../../comum-das-bancas/envio-conferido';
import { opcoesDosMotivos } from '../../comum-das-bancas/opcoes-dos-motivos';
import { documentosADecidir } from '../../comum-das-bancas/situacao-dos-documentos';
import { ListaDeConferenciaComponent } from '../cadastro/lista-de-conferencia.component';
import { DocumentosDoCadastroComponent } from '../cadastro/documentos-do-cadastro.component';
import { PedidosFeitosComponent } from '../cadastro/pedidos-feitos.component';
import { LeituraDoCadastro, type CadastroAAbrir } from '../cadastro/leitura-do-cadastro';
import { aceiteSegundoARecusa } from './aceite-do-cadastro';
import { BlocoDoAceiteComponent } from './bloco-do-aceite.component';
import { documentosDoCadastro } from '../cadastro/documento-do-cadastro';
import { conclusaoDoParecer } from './conclusao-do-parecer';
import { seDecide } from './documento-do-parecer';
import { SEM_ERROS, juntarErros, temErros } from './erros-do-parecer';
import type { ParecerAEnviar } from './envio-do-parecer';
import { EstadoDoParecer } from './estado-do-parecer';
import { impedimentosDoRegistro } from './impedimentos-do-registro';
import { recusaDoParecer } from './recusas-do-parecer';

const ACEITE_FORA_DO_ENVIO =
  'A justificativa do aceite que você escreveu não vai neste parecer. Se ele for registrado assim, o texto não fica guardado.';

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
    PedidosFeitosComponent,
    ListaDeConferenciaComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './formulario-do-parecer.component.html',
})
export class FormularioDoParecerComponent {
  readonly cadastro = input.required<CadastroAbertoDto>();
  readonly arquivosDe = input.required<CadastroAAbrir>();
  /** A versão do cadastro em tela, que o envio manda em `If-Match`. */
  readonly etag = input.required<string>();
  readonly carregando = input.required<boolean>();
  readonly envio = input.required<EnvioConferido<ParecerAEnviar, ParecerRegistradoDto>>();

  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly estado = inject(EstadoDoParecer);
  protected readonly leitura = inject(LeituraDoCadastro);
  private readonly conferido = signal(false);

  protected readonly id = `sel-parecer-${++semente}`;
  /** Já há parecer no cadastro: o envio altera o que vale, ainda que a releitura não o traga. */
  protected readonly alteracao = computed(
    () => !!this.cadastro().parecerVigente || this.envio().situacao() === 'diferente',
  );
  private readonly recusa = computed(() => {
    const recusa = this.envio().recusa();
    // A distribuição vale para a tela no momento da resposta; editar depois não muda o resumo.
    return untracked(() => {
      const enviado = this.envio().enviado()?.pedido ?? null;
      const comAceite = aceiteSegundoARecusa(recusa?.problema) ?? this.estado.cabeAceite();
      const emTela = { ...this.camposEmTela(), comAceite };
      return recusaDoParecer(comTextoDaPermissao(recusa), enviado, emTela);
    });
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
  protected readonly soParaConferir = computed(() =>
    documentosDoCadastro(this.cadastro()).filter((documento) => documento.soParaConferir),
  );
  protected readonly pedidosPorItem = computed(() =>
    Object.fromEntries(
      documentosDoCadastro(this.cadastro()).map((item) => [item.itemId, item.pedidos]),
    ),
  );
  protected readonly semDecisaoPrevista = computed(() =>
    documentosDoCadastro(this.cadastro()).filter(
      (documento) => !seDecide(documento) && !documento.soParaConferir,
    ),
  );
  protected readonly motivosFavoraveis = computed(() =>
    opcoesDosMotivos(this.estado.motivosFavoraveis()),
  );
  /** Texto escrito no aceite que saiu da tela: a pessoa fica sabendo antes de registrar. */
  protected readonly avisoDoAceite = computed(() => {
    const escrito = this.estado.valores().textoDoAceite.trim() !== '';
    return escrito && !this.estado.cabeAceite() ? ACEITE_FORA_DO_ENVIO : '';
  });
  protected readonly aDecidir = computed(() =>
    documentosADecidir(this.estado.decisoes.documentos(), this.estado.decisoes.valores()),
  );
  protected readonly impedimentos = computed(() =>
    impedimentosDoRegistro(this.cadastro(), this.estado.decisoes.documentos(), this.etag()),
  );
  /** Enquanto o resultado do envio não é conhecido, o digitado não muda. */
  protected readonly travado = computed(() => this.envio().emAndamento());
  /** `id` do texto que explica por que não se pode enviar agora. */
  protected readonly idDoMotivo = computed(() => {
    if (this.envio().situacao() === 'enviando') return `${this.id}-enviando`;
    if (this.travado()) return `${this.id}-sem-resultado`;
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
    if (this.idDoMotivo() !== null) return;
    const parecer = this.parecerPreenchido();
    if (!parecer) {
      this.focarOPrimeiroErro();
      return;
    }
    this.estado.marcarEnvio();
    const resultado = await this.envio().enviar(parecer, this.consultaDe(parecer));
    if (resultado === 'aceito') this.conferido.set(false);
    if (resultado === 'recusado' && !this.destroyRef.destroyed) this.focarOPrimeiroErro();
  }

  /** A consulta que reconhece o parecer enviado, a partir do que vale antes dele. */
  private consultaDe(parecer: ParecerAEnviar) {
    const anteriorId = this.cadastro().parecerVigente?.parecerId ?? null;
    const reconhecer = conclusaoDoParecer(anteriorId, parecer.pedido);
    const leitura = this.leitura;
    return () => leitura.consultarSituacao(parecer, reconhecer);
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
      decisoes: this.estado.decisoes,
      chaves: this.estado.conferencia().map((item) => item.chave),
    };
  }
}
