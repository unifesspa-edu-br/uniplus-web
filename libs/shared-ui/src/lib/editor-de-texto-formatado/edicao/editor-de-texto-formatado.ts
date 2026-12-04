import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  input,
  OnDestroy,
  OnInit,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ControlValueAccessor, NgControl } from '@angular/forms';
import {
  TextoFormatadoComponent,
  enderecoPermitido,
  rotuloSimples,
} from '@uniplus/shared-ui/texto-formatado';
import { DialogComponent } from '@uniplus/shared-ui/components';
import { criarLink, selecionarConteudo } from './link-do-editor';
import { AvisosDoEditor } from './avisos-do-editor';
import { BarraDeFormatacaoComponent } from './barra-de-formatacao';
import { acaoDoAtalho, type AcaoDoEditor } from './atalhos-do-editor';
import { aplicarComando, type ComandoDeFormatacao, type EstadoDeEdicao } from './aplicar-comando';
import { HistoricoDeEdicao } from './historico-de-edicao';
import { continuarLista, emLista, mudarNivel } from './teclas-de-lista';
import { preservarEnter, preservarPalavras } from './texto-preservado';
import { RELOGIO_DO_EDITOR } from './relogio-do-editor';

@Component({
  selector: 'ui-editor-de-texto-formatado',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TextoFormatadoComponent, BarraDeFormatacaoComponent, DialogComponent],
  templateUrl: './editor-de-texto-formatado.html',
  providers: [AvisosDoEditor],
})
export class EditorDeTextoFormatadoComponent implements ControlValueAccessor, OnDestroy, OnInit {
  readonly campoId = input.required<string>();
  readonly rotulo = input.required<string>();
  readonly obrigatorio = input(false);
  readonly invalido = input(false);
  readonly descritoPor = input<string | null>(null);
  readonly limiteDeCaracteres = input<number | null>(null);
  protected readonly aba = signal<'escrever' | 'visualizar'>('escrever');
  protected readonly texto = signal('');
  protected readonly selecao = signal<EstadoDeEdicao>({ texto: '', inicio: 0, fim: 0 });
  protected readonly desabilitado = signal(false);
  protected readonly controle = inject(NgControl, { optional: true, self: true });
  private readonly detector = inject(ChangeDetectorRef);
  private readonly destruicao = inject(DestroyRef);
  protected readonly avisoDeLimite = signal('');
  protected readonly formatarNumero = new Intl.NumberFormat('pt-BR').format;
  private readonly avisosDoEditor = inject(AvisosDoEditor);
  protected readonly avisos = this.avisosDoEditor.avisos;
  protected readonly revisao = signal(0);
  private readonly campo = viewChild<ElementRef<HTMLTextAreaElement>>('campo');
  private readonly historico = new HistoricoDeEdicao(inject(RELOGIO_DO_EDITOR));
  private anterior: EstadoDeEdicao = { texto: '', inicio: 0, fim: 0 };
  protected readonly dialogoLink = signal(false);
  protected readonly enderecoLink = signal('');
  protected readonly textoLink = signal('');
  protected readonly erroLink = signal(false);
  private selecaoDoLink?: EstadoDeEdicao;
  private compondo = false;
  private tabLiberado = false;
  protected readonly avisoTab = signal('');
  private inicioDaComposicao?: EstadoDeEdicao;
  private aoMudar: (valor: string) => void = () => undefined;
  protected aoTocar: () => void = () => undefined;

  constructor() {
    if (this.controle) this.controle.valueAccessor = this;
  }

  ngOnInit(): void {
    this.controle?.control?.events
      .pipe(takeUntilDestroyed(this.destruicao))
      .subscribe(() => this.detector.markForCheck());
  }

  writeValue(valor: string | null | undefined): void {
    this.texto.set(valor ?? '');
    this.selecao.set({ texto: valor ?? '', inicio: 0, fim: 0 });
    this.avisoDeLimite.set('');
    this.anterior = { texto: valor ?? '', inicio: 0, fim: 0 };
    this.historico.limpar();
    this.revisao.update((n) => n + 1);
    this.avisosDoEditor.atualizar(valor ?? '');
  }
  registerOnChange(fn: (valor: string) => void): void {
    this.aoMudar = fn;
  }
  registerOnTouched(fn: () => void): void {
    this.aoTocar = fn;
  }
  setDisabledState(valor: boolean): void {
    this.desabilitado.set(valor);
  }
  ngOnDestroy(): void {
    this.avisosDoEditor.destruir();
  }

  protected mudarAba(aba: 'escrever' | 'visualizar', focarCampo = true): void {
    if (aba === this.aba()) {
      if (aba === 'escrever' && focarCampo) this.focarCampo();
      return;
    }
    const campo = this.campo()?.nativeElement;
    if (aba === 'visualizar' && campo) this.selecao.set(this.estado(campo));
    this.aba.set(aba);
    this.detector.detectChanges();
    if (aba === 'escrever' && focarCampo) this.focarCampo();
  }
  protected navegarAbas(evento: KeyboardEvent): void {
    const proxima = this.proximaAba(evento.key);
    if (!proxima) return;
    evento.preventDefault();
    this.mudarAba(proxima, false);
    (evento.currentTarget as HTMLElement).parentElement
      ?.querySelector<HTMLElement>('[aria-selected="true"]')
      ?.focus();
  }

  protected focarCampo(): void {
    const campo = this.campo()?.nativeElement;
    if (campo) this.restaurarFoco(campo, this.selecao());
  }

  protected restaurarSelecao(evento: FocusEvent): void {
    const campo = evento.target as HTMLTextAreaElement;
    campo.setSelectionRange(this.selecao().inicio, this.selecao().fim);
  }

  private proximaAba(tecla: string): 'escrever' | 'visualizar' | null {
    if (tecla === 'Home') return 'escrever';
    if (tecla === 'End') return 'visualizar';
    if (tecla === 'ArrowLeft' || tecla === 'ArrowRight')
      return this.aba() === 'escrever' ? 'visualizar' : 'escrever';
    return null;
  }

  protected capturarAntes(evento: Event): void {
    const tipo = (evento as InputEvent).inputType;
    if (tipo === 'historyUndo' || tipo === 'historyRedo') {
      evento.preventDefault();
      this.moverHistorico(tipo === 'historyRedo');
      return;
    }
    const atual = this.estado(evento.target as HTMLTextAreaElement);
    if (atual.inicio !== this.anterior.inicio || atual.fim !== this.anterior.fim)
      this.historico.encerrarAgrupamento();
    this.anterior = atual;
  }
  protected digitar(evento: Event): void {
    const campo = evento.target as HTMLTextAreaElement;
    const tipo = (evento as InputEvent).inputType;
    if (!this.compondo) this.historico.registrar(this.anterior, tipo === 'insertText');
    this.publicar(campo.value);
    this.anterior = this.estado(campo);
    this.selecao.set(this.anterior);
  }
  protected selecionar(evento: Event): void {
    this.selecao.set(this.estado(evento.target as HTMLTextAreaElement));
  }
  protected executar(comando: ComandoDeFormatacao): void {
    const campo = this.campo()?.nativeElement;
    if (!campo || this.desabilitado()) return;
    const atual = this.estado(campo);
    if (this.linkEmVariasLinhas(comando, atual)) return this.restaurarFoco(campo, atual);
    if (comando === 'link') return this.abrirLink(atual);
    const resultado = aplicarComando(atual, comando);
    this.avisoDeLimite.set('');
    if (this.excedeLimite(resultado.texto.length, 'formatação'))
      return this.restaurarFoco(campo, atual);
    this.historico.registrar(atual);
    this.apresentar(resultado);
  }
  private abrirLink(estado: EstadoDeEdicao): void {
    this.selecaoDoLink = estado;
    const conteudo = selecionarConteudo(estado);
    this.enderecoLink.set('');
    this.textoLink.set(rotuloSimples(conteudo.texto.slice(conteudo.inicio, conteudo.fim)));
    this.erroLink.set(false);
    this.avisoDeLimite.set('');
    this.dialogoLink.set(true);
  }
  protected atualizarLink(evento: Event, endereco: boolean): void {
    const valor = (evento.target as HTMLInputElement).value;
    if (endereco) this.enderecoLink.set(valor);
    else this.textoLink.set(valor);
  }
  protected confirmarLink(): void {
    const endereco = this.enderecoLink()
      .replace(/ /g, '%20')
      .replace(/\(/g, '%28')
      .replace(/\)/g, '%29')
      .replace(/\|/g, '%7C');
    if (!enderecoPermitido(endereco)) return this.erroLink.set(true);
    const atual = this.selecaoDoLink;
    if (!atual) return;
    const resultado = criarLink(selecionarConteudo(atual), this.textoLink(), endereco);
    this.avisoDeLimite.set('');
    if (this.excedeLimite(resultado.texto.length, 'formatação')) return this.fecharLink(atual);
    this.historico.registrar(atual);
    this.fecharLink(resultado, true);
  }
  protected cancelarLink(): void {
    if (this.selecaoDoLink) this.fecharLink(this.selecaoDoLink);
  }
  private fecharLink(estado: EstadoDeEdicao, publicar = false): void {
    this.dialogoLink.set(false);
    this.selecaoDoLink = undefined;
    queueMicrotask(() => {
      if (publicar) this.apresentar(estado);
      else {
        this.selecao.set(estado);
        this.focarCampo();
      }
    });
  }
  private linkEmVariasLinhas(comando: ComandoDeFormatacao, estado: EstadoDeEdicao): boolean {
    if (comando !== 'link' || !/[\r\n]/.test(estado.texto.slice(estado.inicio, estado.fim)))
      return false;
    this.avisoDeLimite.set('Selecione um trecho de uma linha para criar o link.');
    return true;
  }
  protected iniciarComposicao(evento: Event): void {
    this.compondo = true;
    this.inicioDaComposicao = this.estado(evento.target as HTMLTextAreaElement);
    this.historico.encerrarAgrupamento();
  }
  protected terminarComposicao(evento: Event): void {
    this.compondo = false;
    const atual = this.estado(evento.target as HTMLTextAreaElement);
    if (this.inicioDaComposicao && this.inicioDaComposicao.texto !== atual.texto)
      this.historico.registrar(this.inicioDaComposicao);
    this.inicioDaComposicao = undefined;
    this.anterior = atual;
    this.revisao.update((n) => n + 1);
  }
  protected colar(evento: ClipboardEvent): void {
    const campo = evento.target as HTMLTextAreaElement;
    const texto = evento.clipboardData?.getData('text/plain');
    if (texto === undefined || this.limiteDeCaracteres() === null) return;
    const tamanho = campo.value.length - (campo.selectionEnd - campo.selectionStart) + texto.length;
    this.avisoDeLimite.set('');
    if (this.excedeLimite(tamanho, 'colagem')) evento.preventDefault();
  }
  protected campoInvalido(): boolean {
    const controle = this.controle?.control;
    return this.invalido() || !!(controle?.invalid && (controle.touched || controle.dirty));
  }
  private excedeLimite(tamanho: number, acao: 'colagem' | 'formatação'): boolean {
    const limite = this.limiteDeCaracteres();
    if (limite === null || tamanho <= limite) return false;
    this.avisoDeLimite.set(
      `O limite de ${this.formatarNumero(limite)} caracteres impede ${acao === 'colagem' ? 'a colagem' : 'esta formatação'}.`,
    );
    return true;
  }
  protected moverHistorico(refazer: boolean): void {
    const campo = this.campo()?.nativeElement;
    if (!campo || this.desabilitado()) return;
    const atual = this.estado(campo);
    const destino = refazer ? this.historico.refazer(atual) : this.historico.desfazer(atual);
    if (destino) this.apresentar(destino);
  }
  protected disponivel(refazer: boolean): boolean {
    this.revisao();
    return (
      !this.desabilitado() && (refazer ? this.historico.podeRefazer : this.historico.podeDesfazer)
    );
  }
  protected acionar(acao: AcaoDoEditor): void {
    if (acao === 'desfazer' || acao === 'refazer') this.moverHistorico(acao === 'refazer');
    else this.executar(acao);
  }
  protected atalho(evento: KeyboardEvent): void {
    if (this.compondo || evento.isComposing) return;
    if (['Shift', 'Control', 'Alt', 'Meta'].includes(evento.key)) return;
    if (evento.key === 'Escape') return this.liberarTab(evento);
    const liberado = this.tabLiberado;
    this.tabLiberado = false;
    this.avisoTab.set('');
    if (evento.key === 'Tab' && liberado) return;
    if (this.teclaDeLista(evento)) return;
    const acao = acaoDoAtalho(evento);
    if (!acao) return;
    evento.preventDefault();
    this.acionar(acao);
  }
  protected sairDoCampo(): void {
    this.tabLiberado = false;
    this.avisoTab.set('');
    this.aoTocar();
  }
  private liberarTab(evento: KeyboardEvent): void {
    this.tabLiberado = true;
    const atual = this.estado(evento.target as HTMLTextAreaElement);
    this.avisoTab.set(emLista(atual) ? 'Tab move o foco para fora do campo' : '');
  }
  private teclaDeLista(evento: KeyboardEvent): boolean {
    if (evento.ctrlKey || evento.metaKey || evento.altKey) return false;
    const atual = this.estado(evento.target as HTMLTextAreaElement);
    const resultado =
      evento.key === 'Enter'
        ? continuarLista(atual)
        : evento.key === 'Tab'
          ? mudarNivel(atual, evento.shiftKey)
          : undefined;
    if (!resultado) return false;
    evento.preventDefault();
    this.aplicarLista(atual, this.protegerLista(evento.key, atual, resultado));
    return true;
  }
  private protegerLista(tecla: string, atual: EstadoDeEdicao, resultado: EstadoDeEdicao) {
    return tecla === 'Enter'
      ? preservarEnter(atual, resultado)
      : preservarPalavras(atual, resultado);
  }
  private aplicarLista(atual: EstadoDeEdicao, resultado: EstadoDeEdicao): void {
    if (resultado.texto === atual.texto) return;
    this.avisoDeLimite.set('');
    if (this.excedeLimite(resultado.texto.length, 'formatação')) return;
    this.historico.registrar(atual);
    this.apresentar(resultado);
  }
  protected descricao(): string | null {
    const ids = [
      this.descritoPor(),
      `${this.campoId()}-dica-listas`,
      this.limiteDeCaracteres() !== null ? `${this.campoId()}-contador` : null,
    ];
    return ids.filter(Boolean).join(' ') || null;
  }
  private estado(campo: HTMLTextAreaElement): EstadoDeEdicao {
    return { texto: campo.value, inicio: campo.selectionStart, fim: campo.selectionEnd };
  }
  private restaurarFoco(campo: HTMLTextAreaElement, estado: EstadoDeEdicao): void {
    campo.focus();
    campo.setSelectionRange(estado.inicio, estado.fim);
  }
  private apresentar(estado: EstadoDeEdicao): void {
    const campo = this.campo()?.nativeElement;
    if (!campo) return;
    campo.value = estado.texto;
    this.publicar(estado.texto);
    campo.focus();
    campo.setSelectionRange(estado.inicio, estado.fim);
    this.anterior = estado;
    this.selecao.set(estado);
  }
  private publicar(valor: string): void {
    this.texto.set(valor);
    this.revisao.update((n) => n + 1);
    this.avisosDoEditor.atualizar(valor);
    this.aoMudar(valor);
  }
}
