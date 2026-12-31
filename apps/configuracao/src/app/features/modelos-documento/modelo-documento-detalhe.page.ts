import { acompanharVerificacao, type FaseDoEnvio } from '@uniplus/shared-core/http';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  signal,
} from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import type { ArquivoDoModeloDto, ModeloDeDocumentoDto } from '@uniplus/shared-data/configuracao';
import { ConfirmDialogComponent, type ArquivoEmEnvio } from '@uniplus/shared-ui/components';
import {
  EnvioDeArquivoDoModeloService,
  formatoDoArquivo,
  type DesfechoDoEnvioDoModelo,
} from './envio-de-arquivo-do-modelo.service';
import {
  ModeloDocumentoEscolhaDeArquivoComponent,
  ModeloDocumentoLinhaDeArquivoComponent,
} from './modelo-documento-escolha-de-arquivo.component';
import { ModeloDocumentoArquivosComponent } from './modelo-documento-arquivos.component';
import { ModeloDocumentoAtivacaoComponent } from './modelo-documento-ativacao.component';
import { ModeloDocumentoFormularioDeDadosComponent } from './modelo-documento-formulario-de-dados.component';
import { ModeloDocumentoLinhaDeEnvioComponent } from './modelo-documento-linha-de-envio.component';
import { ModelosDocumentoStore } from './modelos-documento.store';
import {
  tratarFalhaDoFormulario,
  erroVisivelDoModelo,
  camposDoModelo,
  criarFormularioDoModelo,
  dadosDoModelo,
  focarErroDoModelo,
  focarZonaDeArquivo,
} from './modelo-documento-formulario';
import { itemEmProgresso } from './modelo-documento-progresso';
import {
  comAvisoDoEnvioPendente,
  travarEnquantoAguardaReenvio,
} from '../../shared/escrita/envio-pendente';
import { validarParaEnvio } from '../../shared/formulario';
import { TiposParaModelosService } from './tipos-para-modelos.service';
import { ModeloDocumentoLeituraDosTiposComponent } from './modelo-documento-leitura-dos-tipos.component';
import { ACESSO_NEGADO } from '../../shared/recusa-da-leitura/recusa-da-leitura';
import {
  ORIENTACAO_ACRESCENTAR_ATIVO,
  ORIENTACAO_ATIVAR,
  ORIENTACAO_TROCAR_FORMATO,
  podeAtivar,
  estaAtivo,
  haArquivoEmVerificacao,
} from './regras-do-modelo-de-documento';

@Component({
  selector: 'cfg-modelo-documento-detalhe-page',
  imports: [
    ReactiveFormsModule,
    ConfirmDialogComponent,
    ModeloDocumentoLeituraDosTiposComponent,
    ModeloDocumentoEscolhaDeArquivoComponent,
    ModeloDocumentoLinhaDeArquivoComponent,
    ModeloDocumentoArquivosComponent,
    ModeloDocumentoAtivacaoComponent,
    ModeloDocumentoFormularioDeDadosComponent,
    ModeloDocumentoLinhaDeEnvioComponent,
  ],
  providers: [ModelosDocumentoStore, EnvioDeArquivoDoModeloService, TiposParaModelosService],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'cfg-page' },
  templateUrl: './modelo-documento-detalhe.page.html',
})
export class ModeloDocumentoDetalhePage {
  protected readonly store = inject(ModelosDocumentoStore);
  protected readonly tipos = inject(TiposParaModelosService);
  private readonly rota = inject(ActivatedRoute);
  private readonly identificador = this.rota.snapshot.paramMap.get('id') ?? '';
  private readonly elemento = inject(ElementRef<HTMLElement>);
  protected readonly ocupado = signal(true);
  protected readonly enviado = signal(false);
  protected readonly falhaDoFormulario = signal<string | null>(null);
  private readonly erroNoFormulario = signal(false);
  protected readonly erroVisivel = computed(() =>
    comAvisoDoEnvioPendente(
      this.erroNoFormulario()
        ? erroVisivelDoModelo(
            this.store.erro(),
            this.store.tituloDoErro(),
            this.falhaDoFormulario(),
          )
        : this.store.tituloDoErro(),
      this.store.envioDaAtualizacao,
    ),
  );
  protected readonly mensagem = signal('');
  protected readonly falha = signal('');
  protected readonly arquivoSelecionado = signal<ArquivoDoModeloDto | null>(null);
  protected readonly confirmacaoRetirada = signal(false);
  protected readonly confirmacaoInativacao = signal(false);
  protected readonly confirmacaoAtivacao = signal(false);
  protected readonly outroAtivo = signal<ModeloDeDocumentoDto | null>(null);
  protected readonly arquivoParaEnviar = signal<File | null>(null);
  protected readonly itens = signal<readonly ArquivoEmEnvio[]>([]);
  private modeloNoFormulario: ModeloDeDocumentoDto | null = null;
  protected readonly avisoDeAlteracao = signal(false);
  protected readonly estaAtivo = estaAtivo;
  protected readonly acessoNegado = ACESSO_NEGADO;
  protected readonly podeAtivar = podeAtivar;
  protected readonly orientacaoTrocarFormato = ORIENTACAO_TROCAR_FORMATO;
  protected readonly orientacaoAtivar = ORIENTACAO_ATIVAR;
  protected readonly orientacaoAcrescentar = ORIENTACAO_ACRESCENTAR_ATIVO;
  protected readonly form = criarFormularioDoModelo();

  constructor() {
    effect(() => this.sincronizarFormulario());
    acompanharVerificacao({
      haArquivoEmVerificacao: () => haArquivoEmVerificacao(this.store.modeloAberto()),
      consultar: () => this.store.reconsultar(this.identificador),
    });
    void this.iniciar();
  }

  private async iniciar(): Promise<void> {
    try {
      await this.store.abrir(this.identificador);
      const modelo = this.store.modeloAberto();
      if (modelo && !this.store.acessoNegado()) {
        this.preencher(modelo);
        await this.tipos.carregar();
      }
    } finally {
      this.ocupado.set(false);
    }
  }

  private preencher(modelo: ModeloDeDocumentoDto): void {
    this.modeloNoFormulario = modelo;
    this.form.setValue(camposDoModelo(modelo));
  }

  protected async salvar(modelo: ModeloDeDocumentoDto): Promise<void> {
    this.enviado.set(true);
    if (!validarParaEnvio(this.form)) return focarErroDoModelo(this.elemento.nativeElement);
    await this.executar(async () => {
      const salvo = await this.store.atualizar(modelo.id, dadosDoModelo(this.form));
      travarEnquantoAguardaReenvio(this.form, this.store.envioDaAtualizacao);
      if (salvo) this.confirmarSalvamento();
      else this.tratarFalha();
    });
  }

  private tratarFalha(): void {
    this.erroNoFormulario.set(true);
    this.falhaDoFormulario.set(
      tratarFalhaDoFormulario(this.store.erro(), this.form, {
        raiz: this.elemento.nativeElement,
      }),
    );
  }

  private confirmarSalvamento(): void {
    this.form.markAsPristine();
    this.avisoDeAlteracao.set(false);
    this.mensagem.set('Alterações salvas.');
  }

  protected async pedirAtivacao(modelo: ModeloDeDocumentoDto): Promise<void> {
    await this.executar(async () => {
      const ativo = await this.store.modeloQueSeraInativado(modelo);
      if (ativo !== undefined) {
        this.outroAtivo.set(ativo);
        this.confirmacaoAtivacao.set(true);
      }
    });
  }

  protected async ativar(modelo: ModeloDeDocumentoDto): Promise<void> {
    await this.executar(async () => {
      if (await this.store.ativar(modelo))
        this.mensagem.set(
          'Modelo ativado. O modelo anterior do mesmo tipo foi inativado, quando existente.',
        );
    });
  }

  protected async inativar(modelo: ModeloDeDocumentoDto): Promise<void> {
    await this.executar(async () => {
      if (await this.store.inativar(modelo.id)) this.mensagem.set('Modelo inativado.');
    });
  }

  protected pedirRetirada(arquivo: ArquivoDoModeloDto): void {
    if (this.ocupado()) return;
    this.arquivoSelecionado.set(arquivo);
    this.confirmacaoRetirada.set(true);
  }

  protected async retirar(modelo: ModeloDeDocumentoDto): Promise<void> {
    const arquivo = this.arquivoSelecionado();
    if (!arquivo) return;
    await this.executar(async () => {
      if (await this.store.retirarArquivo(modelo, arquivo.id))
        this.mensagem.set('Arquivo retirado.');
    });
  }

  protected async abrir(modelo: ModeloDeDocumentoDto, arquivo: ArquivoDoModeloDto): Promise<void> {
    this.limparAvisos();
    const resultado = await this.store.abrirAcesso(modelo.id, arquivo.id);
    if (resultado.situacao === 'bloqueada')
      this.falha.set(
        'O arquivo não foi aberto porque a abertura de novas abas está bloqueada. Permita novas abas e abra o arquivo de novo.',
      );
  }

  protected escolher(arquivo: File): void {
    this.descartarEscolha();
    if (this.ocupado()) return;
    this.limparAvisos();
    this.arquivoParaEnviar.set(arquivo);
  }

  protected descartarEscolha(): void {
    this.arquivoParaEnviar.set(null);
    this.itens.set([]);
  }

  protected async enviarEscolhido(modelo: ModeloDeDocumentoDto): Promise<void> {
    const arquivo = this.arquivoParaEnviar();
    if (!arquivo || this.ocupado()) return;
    await this.enviar(modelo, arquivo);
  }

  protected cancelarEscolha(): void {
    this.descartarEscolha();
    focarZonaDeArquivo(this.elemento.nativeElement);
  }

  private async enviar(modelo: ModeloDeDocumentoDto, arquivo: File): Promise<void> {
    const formato = formatoDoArquivo(arquivo) ?? '';
    this.progresso(formato, 'registrando', 0);
    await this.executar(async () => {
      const resultado = await this.store.acrescentarArquivo(modelo.id, arquivo, (fase, progresso) =>
        this.progresso(formato, fase, progresso),
      );
      if (resultado) this.mostrarDesfecho(formato, resultado);
    });
  }

  private mostrarDesfecho(formato: string, resultado: DesfechoDoEnvioDoModelo): void {
    if (resultado.ok) {
      this.descartarEscolha();
      this.mensagem.set('Arquivo enviado para verificação.');
      return;
    }
    this.atualizarItem({
      id: formato,
      nome: formato,
      fase: 'erro',
      podeTentarDeNovo: false,
      progresso: 100,
      mensagem: resultado.mensagem,
    });
  }

  private progresso(formato: string, fase: FaseDoEnvio, progresso: number): void {
    this.atualizarItem(
      itemEmProgresso(
        { id: formato, nome: formato, fase: 'iniciando', progresso },
        fase,
        progresso,
      ),
    );
  }

  private atualizarItem(item: ArquivoEmEnvio): void {
    this.itens.update((itens) => [...itens.filter((anterior) => anterior.id !== item.id), item]);
  }

  private sincronizarFormulario(): void {
    const modelo = this.store.modeloAberto();
    if (!modelo || modelo === this.modeloNoFormulario) return;
    // Os dados travados aguardam reenvio: uma releitura não pode trocá-los na tela.
    if (this.store.envioDaAtualizacao.aguardandoReenvio()) return;
    if (this.form.pristine) return this.preencher(modelo);
    this.avisoDeAlteracao.set(this.camposEditadosDiferem(modelo));
    this.atualizarCamposNaoEditados(modelo);
    this.modeloNoFormulario = modelo;
  }

  private camposEditadosDiferem(modelo: ModeloDeDocumentoDto): boolean {
    const controles = this.form.controls;
    const campos = camposDoModelo(modelo);
    return (
      (controles.nome.dirty && controles.nome.value !== campos.nome) ||
      (controles.descricao.dirty && controles.descricao.value !== campos.descricao) ||
      (controles.tipoDeDocumentoId.dirty &&
        controles.tipoDeDocumentoId.value !== campos.tipoDeDocumentoId)
    );
  }

  private atualizarCamposNaoEditados(modelo: ModeloDeDocumentoDto): void {
    const controles = this.form.controls;
    const campos = camposDoModelo(modelo);
    if (controles.nome.pristine) controles.nome.setValue(campos.nome);
    if (controles.descricao.pristine) controles.descricao.setValue(campos.descricao);
    if (controles.tipoDeDocumentoId.pristine)
      controles.tipoDeDocumentoId.setValue(campos.tipoDeDocumentoId);
  }

  private limparAvisos(): void {
    this.falha.set('');
    this.mensagem.set('');
    this.store.limparErro();
    this.erroNoFormulario.set(false);
    this.falhaDoFormulario.set(null);
  }

  private async executar(acao: () => Promise<void>): Promise<void> {
    if (this.ocupado()) return;
    this.ocupado.set(true);
    this.limparAvisos();
    try {
      await acao();
      this.sincronizarFormulario();
    } finally {
      this.ocupado.set(false);
    }
  }
}
