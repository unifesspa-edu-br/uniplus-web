import type { FaseDoEnvio } from '@uniplus/shared-core/http';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  signal,
} from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import type { ArquivoEmEnvio } from '@uniplus/shared-ui/components';
import {
  EnvioDeArquivoDoModeloService,
  formatoDoArquivo,
} from './envio-de-arquivo-do-modelo.service';
import { ModeloDocumentoLeituraDosTiposComponent } from './modelo-documento-leitura-dos-tipos.component';
import { ModeloDocumentoAreaDeArquivosDeEnvioComponent } from './modelo-documento-area-de-arquivos-de-envio.component';
import { ModeloDocumentoFormularioDeDadosComponent } from './modelo-documento-formulario-de-dados.component';
import { ModelosDocumentoStore } from './modelos-documento.store';
import {
  tratarFalhaDoFormulario,
  erroVisivelDoModelo,
  criarFormularioDoModelo,
  dadosDoModelo,
  focarErroDoModelo,
  focarZonaDeArquivo,
} from './modelo-documento-formulario';
import { itemEmProgresso } from './modelo-documento-progresso';
import { validarParaEnvio } from '../../shared/formulario';
import { TiposParaModelosService } from './tipos-para-modelos.service';
import { ACESSO_NEGADO } from '../../shared/recusa-da-leitura/recusa-da-leitura';
import {
  comAvisoDoEnvioPendente,
  travarEnquantoAguardaReenvio,
} from '../../shared/escrita/envio-pendente';
import { telaAberta } from '../../shared/escrita';

const ARQUIVO_NAO_ESCOLHIDO =
  'Nenhum arquivo foi escolhido. Escolha pelo menos um arquivo para cadastrar o modelo.';

@Component({
  selector: 'cfg-modelo-documento-novo-page',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    ModeloDocumentoLeituraDosTiposComponent,
    ModeloDocumentoFormularioDeDadosComponent,
    ModeloDocumentoAreaDeArquivosDeEnvioComponent,
  ],
  providers: [ModelosDocumentoStore, EnvioDeArquivoDoModeloService, TiposParaModelosService],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'cfg-page' },
  template: `
    <div class="page-header">
      <div class="page-header__content">
        <h1 class="page-header__title" id="titulo-modelo-novo" tabindex="-1">
          Cadastrar modelo de documento
        </h1>
      </div>
    </div>
    @if (store.acessoNegado()) {
      <p role="alert">{{ acessoNegado }}</p>
    } @else {
      <cfg-modelo-documento-leitura-dos-tipos />
      @if (enviado() && (form.invalid || erroDosArquivos())) {
        <div role="alert">Confira os campos indicados e os arquivos antes de continuar.</div>
      }
      @if (erroVisivel(); as erro) {
        <div role="alert">{{ erro }}</div>
      }
      <form class="panel form-drawer__form" [formGroup]="form" (ngSubmit)="cadastrar()" novalidate>
        <fieldset
          class="form-drawer__campos"
          role="none"
          [disabled]="ocupado() || !!store.idDoModeloCriado()"
        >
          <cfg-modelo-documento-formulario-de-dados
            [form]="form"
            [grupos]="tipos.grupos()"
            [enviado]="enviado()"
            [bloqueado]="
              ocupado() || tipos.indisponivel() || store.envioDoCadastro.aguardandoReenvio()
            "
          />
        </fieldset>
        <cfg-modelo-documento-area-de-arquivos-de-envio
          [itens]="itens()"
          [arquivos]="arquivos"
          [erro]="erroDosArquivos()"
          [ocupado]="ocupado()"
          [criado]="!!store.idDoModeloCriado()"
          (escolher)="escolher($event)"
          (recusar)="descartarArquivosPendentes()"
          (retirar)="retirar($event)"
          (repetir)="repetir($event)"
        />
        <div class="form-drawer__footer">
          @if (store.idDoModeloCriado(); as id) {
            <a class="btn btn--secondary" [routerLink]="['../', id]">Abrir modelo criado</a>
          } @else {
            <button
              type="submit"
              class="btn btn--primary"
              [disabled]="ocupado() || tipos.indisponivel() || escolhaRecusada()"
            >
              Cadastrar modelo
            </button>
          }
        </div>
      </form>
    }
  `,
})
export class ModeloDocumentoNovoPage {
  protected readonly acessoNegado = ACESSO_NEGADO;
  protected readonly store = inject(ModelosDocumentoStore);
  protected readonly tipos = inject(TiposParaModelosService);
  private readonly router = inject(Router);
  private readonly rota = inject(ActivatedRoute);
  private readonly elemento = inject(ElementRef<HTMLElement>);
  protected readonly arquivos = new Map<string, File>();
  protected readonly itens = signal<readonly ArquivoEmEnvio[]>([]);
  protected readonly ocupado = signal(true);
  protected readonly enviado = signal(false);
  protected readonly falhaDoFormulario = signal<string | null>(null);
  private readonly aberta = telaAberta();
  protected readonly erroVisivel = computed(() =>
    comAvisoDoEnvioPendente(
      erroVisivelDoModelo(this.store.erro(), this.store.tituloDoErro(), this.falhaDoFormulario()) ??
        this.store.falhaLocal(),
      this.store.envioDoCadastro,
    ),
  );
  protected readonly erroDosArquivos = signal<string | null>(null);
  protected readonly escolhaRecusada = signal(false);
  protected readonly form = criarFormularioDoModelo();

  constructor() {
    void this.iniciar();
  }

  private async iniciar(): Promise<void> {
    try {
      await this.store.autorizado();
      if (this.aberta() && !this.store.acessoNegado()) await this.tipos.carregar();
    } finally {
      this.ocupado.set(false);
    }
  }

  protected escolher(arquivo: File): void {
    const formato = formatoDoArquivo(arquivo);
    if (!formato || this.recusarFormato(formato)) return;
    this.erroDosArquivos.set(null);
    this.escolhaRecusada.set(false);
    this.arquivos.set(formato, arquivo);
    this.adicionarItem(formato);
  }

  private recusarFormato(formato: string): boolean {
    if (this.store.idDoModeloCriado() && !this.formatoRecusado(formato)) {
      this.descartarArquivosPendentes();
      this.erroDosArquivos.set('Escolha outro arquivo para o formato recusado.');
      return true;
    }
    if (!this.arquivos.has(formato)) return false;
    this.descartarArquivosPendentes();
    this.avisarFormatoRepetido(formato);
    return true;
  }

  protected descartarArquivosPendentes(): void {
    this.escolhaRecusada.set(true);
    const confirmados = this.itens().filter((item) => item.fase === 'confirmado');
    const formatosConfirmados = new Set(confirmados.map((item) => item.id));
    for (const formato of this.arquivos.keys()) {
      if (!formatosConfirmados.has(formato)) this.arquivos.delete(formato);
    }
    this.itens.set(confirmados);
  }

  private avisarFormatoRepetido(formato: string): void {
    this.erroDosArquivos.set(
      `Já foi escolhido um arquivo ${formato}. Retire-o antes de escolher outro.`,
    );
  }

  private formatoRecusado(formato: string): boolean {
    return this.store.falhasDeArquivos().some((falha) => falha.formato === formato);
  }

  private adicionarItem(formato: string): void {
    this.itens.update((itens) => [
      ...itens,
      {
        id: formato,
        nome: formato,
        fase: 'encerrado',
        progresso: 0,
        mensagem: 'Pronto para enviar',
      },
    ]);
  }

  protected retirar(formato: string): void {
    if (this.ocupado()) return;
    this.arquivos.delete(formato);
    this.itens.update((itens) => itens.filter((item) => item.id !== formato));
    this.erroDosArquivos.set(null);
    focarZonaDeArquivo(this.elemento.nativeElement);
  }

  protected async cadastrar(): Promise<void> {
    if (this.ocupado() || this.escolhaRecusada()) return;
    this.enviado.set(true);
    if (!this.arquivos.size) this.erroDosArquivos.set(ARQUIVO_NAO_ESCOLHIDO);
    if (!this.podeCadastrar()) return focarErroDoModelo(this.elemento.nativeElement, true);
    this.falhaDoFormulario.set(null);
    this.store.limparErro();
    this.ocupado.set(true);
    try {
      await this.criar();
    } finally {
      this.ocupado.set(false);
    }
  }

  private podeCadastrar(): boolean {
    return (
      (this.store.envioDoCadastro.aguardandoReenvio() || validarParaEnvio(this.form)) &&
      !this.erroDosArquivos()
    );
  }

  private async criar(): Promise<void> {
    const criado = await this.store.criar(
      dadosDoModelo(this.form),
      [...this.arquivos.values()],
      (fase, percentual, arquivo) => arquivo && this.progresso(arquivo, fase, percentual),
    );
    travarEnquantoAguardaReenvio(this.form, this.store.envioDoCadastro);
    if (!criado) return this.tratarFalha();
    await this.concluirEnvios();
  }

  private tratarFalha(): void {
    this.falhaDoFormulario.set(
      tratarFalhaDoFormulario(this.store.erro(), this.form, {
        raiz: this.elemento.nativeElement,
        incluirArquivo: true,
      }),
    );
  }

  private atualizarDesfechos(): void {
    this.itens.update((itens) => itens.map((item) => this.itemComDesfecho(item)));
  }

  private itemComDesfecho(item: ArquivoEmEnvio): ArquivoEmEnvio {
    const falha = this.store.falhasDeArquivos().find((f) => f.formato === item.id);

    return {
      ...item,
      fase: falha ? 'erro' : 'confirmado',
      progresso: 100,
      mensagem: falha ? falha.mensagem : undefined,
      podeRetirar: !!falha,
      podeTentarDeNovo: false,
    };
  }

  protected async repetir(formato: string): Promise<void> {
    const arquivo = this.arquivos.get(formato);
    const id = this.store.idDoModeloCriado();
    if (!arquivo || !id || this.ocupado()) return;
    this.ocupado.set(true);
    try {
      await this.enviarNovamente(id, arquivo);
    } finally {
      this.ocupado.set(false);
    }
  }

  private async enviarNovamente(id: string, arquivo: File): Promise<void> {
    const resultado = await this.store.acrescentarArquivo(id, arquivo, (fase, percentual) =>
      this.progresso(arquivo, fase, percentual),
    );
    if (resultado) await this.concluirEnvios();
  }

  private async concluirEnvios(): Promise<void> {
    this.atualizarDesfechos();
    if (!this.store.falhasDeArquivos().length) await this.irAoDetalhe();
  }

  private progresso(arquivo: File, fase: FaseDoEnvio, percentual: number): void {
    const formato = formatoDoArquivo(arquivo);
    this.itens.update((itens) =>
      itens.map((item) => (item.id === formato ? itemEmProgresso(item, fase, percentual) : item)),
    );
  }

  private async irAoDetalhe(): Promise<void> {
    const id = this.store.idDoModeloCriado();
    if (id && this.aberta()) await this.router.navigate(['../', id], { relativeTo: this.rota });
  }
}
