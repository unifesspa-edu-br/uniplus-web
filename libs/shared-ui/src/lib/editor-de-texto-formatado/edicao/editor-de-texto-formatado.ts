import { ehRecusa, type MotivoDaRecusa, type Recusa } from './motivo-da-recusa';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  Injector,
  input,
  OnDestroy,
  OnInit,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ControlValueAccessor, NgControl } from '@angular/forms';
import { TextoFormatadoComponent } from '@uniplus/shared-ui/texto-formatado';
import { DialogComponent } from '@uniplus/shared-ui/components';
import { idsDeDescricao } from '@uniplus/shared-utils';
import { DialogoDoLink } from './dialogo-do-link';
import { AvisosDoEditor } from './avisos-do-editor';
import { AvisoDaAcao } from './aviso-da-acao';
import { recusaDoLink } from './link-do-editor';
import { mensagemDaRecusa } from './mensagem-de-recusa';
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
  providers: [AvisosDoEditor, AvisoDaAcao],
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
  protected readonly avisoDaAcao = inject(AvisoDaAcao);
  protected readonly formatarNumero = new Intl.NumberFormat('pt-BR').format;
  private readonly avisosDoEditor = inject(AvisosDoEditor);
  protected readonly avisos = this.avisosDoEditor.avisos;
  protected readonly revisao = signal(0);
  private readonly campo = viewChild<ElementRef<HTMLTextAreaElement>>('campo');
  private readonly historico = new HistoricoDeEdicao(inject(RELOGIO_DO_EDITOR));
  private anterior: EstadoDeEdicao = { texto: '', inicio: 0, fim: 0 };
  protected readonly dialogoDoLink = new DialogoDoLink(
    {
      avisoDaAcao: this.avisoDaAcao,
      textoAtual: () => this.texto(),
      excedeLimite: (tamanho, faixa) => this.excedeLimite(tamanho, 'formatação', faixa),
      registrar: (estado) => this.historico.registrar(estado),
      apresentar: (estado) => this.apresentar(estado),
      selecionar: (estado) => this.selecao.set(estado),
      focarCampo: (direcao) => {
        this.focarCampo();
        const campo = this.campo()?.nativeElement;
        campo?.setSelectionRange(this.selecao().inicio, this.selecao().fim, direcao);
      },
    },
    inject(Injector),
  );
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
    this.avisoDaAcao.limpar();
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
    this.avisoDaAcao.destruir();
  }

  protected mudarAba(aba: 'escrever' | 'visualizar', focarCampo = true): void {
    if (aba === this.aba()) {
      if (aba === 'escrever' && focarCampo) this.focarCampo();
      return;
    }
    this.avisoDaAcao.limpar();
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
    this.avisoDaAcao.limpar();
    const campo = evento.target as HTMLTextAreaElement;
    const tipo = (evento as InputEvent).inputType;
    if (!this.compondo) this.historico.registrar(this.anterior, tipo === 'insertText');
    this.publicar(campo.value);
    this.anterior = this.estado(campo);
    this.selecao.set(this.anterior);
  }
  protected selecionar(evento: Event): void {
    const atual = this.estado(evento.target as HTMLTextAreaElement);
    if (!this.avisoDaAcao.correspondeARecusa(atual)) this.avisoDaAcao.limpar();
    this.selecao.set(atual);
  }
  protected executar(comando: ComandoDeFormatacao): void {
    const campo = this.campo()?.nativeElement;
    if (!campo || this.desabilitado()) return;
    const atual = this.estado(campo);
    if (comando === 'link' && this.recusarLink(campo, atual)) return;
    if (comando === 'link') return this.dialogoDoLink.abrirLink(atual, campo.selectionDirection);
    const resultado = aplicarComando(atual, comando);
    if (ehRecusa(resultado)) return this.recusarComando(campo, atual, comando, resultado.recusa);
    if (this.excedeLimite(resultado.texto.length, 'formatação', atual))
      return this.restaurarFoco(campo, atual);
    this.avisoDaAcao.limpar();
    this.historico.registrar(atual);
    this.apresentar(resultado);
  }
  private recusarComando(
    campo: HTMLTextAreaElement,
    estado: EstadoDeEdicao,
    comando: ComandoDeFormatacao | 'continuar-lista',
    motivo: MotivoDaRecusa,
  ): void {
    this.restaurarFoco(campo, estado);
    this.avisoDaAcao.informar(mensagemDaRecusa(motivo, comando), estado);
  }
  private recusarLink(campo: HTMLTextAreaElement, estado: EstadoDeEdicao): boolean {
    const recusa = recusaDoLink(estado);
    if (!recusa) return false;
    this.restaurarFoco(campo, estado);
    this.avisoDaAcao.informar(mensagemDaRecusa(recusa.recusa, 'link'), estado);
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
    this.avisoDaAcao.limpar();
    const campo = evento.target as HTMLTextAreaElement;
    const texto = evento.clipboardData?.getData('text/plain');
    if (texto === undefined || this.limiteDeCaracteres() === null) return;
    const tamanho = campo.value.length - (campo.selectionEnd - campo.selectionStart) + texto.length;
    if (this.excedeLimite(tamanho, 'colagem', this.estado(campo))) evento.preventDefault();
  }
  protected campoInvalido(): boolean {
    const controle = this.controle?.control;
    return this.invalido() || !!(controle?.invalid && (controle.touched || controle.dirty));
  }
  private excedeLimite(
    tamanho: number,
    acao: 'colagem' | 'formatação',
    faixa: EstadoDeEdicao,
  ): boolean {
    const limite = this.limiteDeCaracteres();
    if (limite === null || tamanho <= limite) return false;
    this.avisoDaAcao.informar(
      `O limite de ${this.formatarNumero(limite)} caracteres impede ${acao === 'colagem' ? 'a colagem' : 'esta formatação'}.`,
      faixa,
    );
    return true;
  }
  protected moverHistorico(refazer: boolean): void {
    this.avisoDaAcao.limpar();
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
    if (this.desabilitado() || this.compondo || evento.isComposing) return;
    if (['Shift', 'Control', 'Alt', 'Meta'].includes(evento.key)) return;
    this.avisoDaAcao.limpar();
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
    this.avisoDaAcao.limpar();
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
    if (tecla === 'Enter') return preservarEnter(atual, resultado);
    const preservado = preservarPalavras(atual, resultado);
    return ehRecusa(preservado) ? atual : preservado;
  }
  private aplicarLista(atual: EstadoDeEdicao, resultado: EstadoDeEdicao | Recusa): void {
    const campo = this.campo()?.nativeElement;
    if (ehRecusa(resultado)) {
      if (campo) this.recusarComando(campo, atual, 'continuar-lista', resultado.recusa);
      return;
    }
    if (resultado.texto === atual.texto) return;
    this.avisoDaAcao.limpar();
    if (this.excedeLimite(resultado.texto.length, 'formatação', atual)) return;
    this.historico.registrar(atual);
    this.apresentar(resultado);
  }
  protected descricao(): string | null {
    return idsDeDescricao(
      this.descritoPor(),
      this.avisoDaAcao.mensagem() && !this.dialogoDoLink.dialogoLink()
        ? `${this.campoId()}-aviso-acao`
        : null,
      `${this.campoId()}-dica-listas`,
      this.limiteDeCaracteres() !== null ? `${this.campoId()}-contador` : null,
    );
  }
  private estado(campo: HTMLTextAreaElement): EstadoDeEdicao {
    return { texto: campo.value, inicio: campo.selectionStart, fim: campo.selectionEnd };
  }
  private restaurarFoco(campo: HTMLTextAreaElement, estado: EstadoDeEdicao): void {
    const direcao = campo.selectionDirection;
    campo.focus();
    campo.setSelectionRange(estado.inicio, estado.fim, direcao);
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
