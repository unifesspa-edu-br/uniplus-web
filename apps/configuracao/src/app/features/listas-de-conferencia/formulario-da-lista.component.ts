import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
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
import { ReactiveFormsModule, type AbstractControl } from '@angular/forms';
import type { ListaDeConferenciaView } from '@uniplus/shared-data/configuracao';
import type { DadoEscolhivel } from '@uniplus/shared-inscricao/formulario';
import { CondicoesDoItemComponent } from '@uniplus/shared-inscricao/itens-de-conferencia';
import {
  AlertComponent,
  AnunciadorAoLeitorDeTela,
  IconButtonComponent,
  RegiaoDeAvisoComponent,
} from '@uniplus/shared-ui/components';
import {
  idsDeDescricao,
  textoDoFormatoDaChave,
  textoDoFormatoDoCodigo,
} from '@uniplus/shared-utils';
import { TituloDoAvisoPipe } from '@uniplus/shared-ui/pipes';
import { ligarCodigoDeCadastro } from '../../shared/codigo-de-cadastro';
import { acompanharFocoDoEnvio } from '../../shared/foco';
import {
  ErroDoCampoComponent,
  mensagemDeErroDoCampoComFormato,
  mensagemDeErroDoControle,
  recusasDoControle,
} from '../../shared/formulario';
import {
  FormularioDaLista,
  LIMITE_DA_DESCRICAO,
  LIMITE_DO_CODIGO,
  LIMITE_DO_NOME,
  LIMITE_DO_TEXTO,
  type FormDoItem,
} from './lista-de-conferencia-form';
import { AVISO_DA_EDICAO } from './situacao-das-listas';

const ID_DO_ADICIONAR = 'cfg-lista-adicionar-item';
const SEMPRE_ABERTO = signal(true);

interface ErroDoResumo {
  readonly campo: string;
  readonly mensagem: string;
}

/** A identificação e os itens de uma lista, na criação e na edição. */
@Component({
  selector: 'cfg-formulario-da-lista',
  imports: [
    TituloDoAvisoPipe,
    ReactiveFormsModule,
    AlertComponent,
    IconButtonComponent,
    RegiaoDeAvisoComponent,
    CondicoesDoItemComponent,
    ErroDoCampoComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './formulario-da-lista.component.html',
})
export class FormularioDaListaComponent {
  /** A lista gravada; `null` na criação. */
  readonly lista = input.required<ListaDeConferenciaView | null>();
  readonly salvando = input.required<boolean>();
  readonly erroGeral = input.required<string | null>();
  readonly dados = input.required<ReadonlyMap<string, DadoEscolhivel> | null>();
  readonly salvar = output<void>();

  protected readonly formulario = inject(FormularioDaLista);
  private readonly raiz = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly injector = inject(Injector);
  private readonly foco = acompanharFocoDoEnvio({ salvando: this.salvando, aberto: SEMPRE_ABERTO });

  protected readonly criacao = computed(() => this.lista() === null);
  protected readonly anuncio = new AnunciadorAoLeitorDeTela();
  private readonly tentouEnviar = signal(false);
  protected readonly ligacaoDoCodigo = ligarCodigoDeCadastro(
    this.formulario.form.controls,
    () => this.criacao(),
    LIMITE_DO_CODIGO,
  );

  protected readonly idDoAdicionar = ID_DO_ADICIONAR;
  protected readonly limites = {
    nome: LIMITE_DO_NOME,
    descricao: LIMITE_DA_DESCRICAO,
    texto: LIMITE_DO_TEXTO,
  };
  protected readonly ajudaDoCodigo = textoDoFormatoDoCodigo(LIMITE_DO_CODIGO);
  protected readonly avisoDaEdicao = AVISO_DA_EDICAO;
  protected readonly recusas = recusasDoControle;
  protected readonly descritoPor = idsDeDescricao;
  protected readonly erro = mensagemDeErroDoControle;
  private readonly ajudaDaChave = textoDoFormatoDaChave();

  constructor() {
    effect(() => {
      const lista = this.lista();
      if (lista !== null) untracked(() => this.formulario.preencher(lista));
    });
  }

  protected erroDoCodigo(): string | null {
    const { codigo } = this.formulario.form.controls;
    return mensagemDeErroDoCampoComFormato(codigo, this.ajudaDoCodigo);
  }

  protected erroDaChave(chave: AbstractControl): string | null {
    return mensagemDeErroDoCampoComFormato(chave, this.ajudaDaChave);
  }

  /** Os erros de todos os campos, depois de uma tentativa de salvar. */
  protected resumo(): readonly ErroDoResumo[] {
    if (!this.tentouEnviar()) return [];
    const { codigo, nome, descricao } = this.formulario.form.controls;
    return [
      ...this.doResumo('Código', codigo, this.erroDoCodigo()),
      ...this.doResumo('Nome', nome, this.erro(nome)),
      ...this.doResumo('Descrição', descricao, this.erro(descricao)),
      ...this.formulario.itens.controls.flatMap((grupo, i) => this.doItem(grupo, i + 1)),
    ];
  }

  private doItem({ controls }: FormDoItem, posicao: number): ErroDoResumo[] {
    const { chave, texto, condicoes } = controls;
    return [
      ...this.doResumo(`Item ${posicao}, chave`, chave, this.erroDaChave(chave)),
      ...this.doResumo(`Item ${posicao}, texto`, texto, this.erro(texto)),
      ...this.doResumo(`Item ${posicao}, condições`, condicoes, this.erro(condicoes)),
    ];
  }

  private doResumo(campo: string, controle: AbstractControl, mensagem: string | null) {
    return controle.invalid && mensagem !== null ? [{ campo, mensagem }] : [];
  }

  protected aoEnviar(): void {
    if (this.salvando()) return;
    this.tentouEnviar.set(true);
    if (this.formulario.conferir()) this.salvar.emit();
    else this.foco.focarPrimeiroInvalido();
  }

  protected incluir(): void {
    if (this.salvando() || this.formulario.form.disabled) return;
    const local = this.formulario.incluir();
    this.anuncio.dizer(`Item ${this.formulario.itens.length} incluído.`);
    this.focarDepois(`[data-item-id="${local}"] textarea`);
  }

  /** O botão sai com o item: o foco vai ao texto do item que ocupa o lugar, ou ao adicionar. */
  protected retirar(indice: number): void {
    this.formulario.retirar(indice);
    this.anuncio.dizer(`Item ${indice + 1} retirado.`);
    const { controls } = this.formulario.itens;
    const vizinho = controls[Math.min(indice, controls.length - 1)];
    this.focarDepois(
      vizinho ? `[data-item-id="${vizinho.controls.local.value}"] textarea` : `#${ID_DO_ADICIONAR}`,
    );
  }

  protected mover(indice: number, sentido: -1 | 1): void {
    const local = this.formulario.itens.at(indice).controls.local.value;
    const troca = this.formulario.mover(indice, sentido);
    if (troca === null) return;
    this.anuncio.dizer(`Item ${indice + 1} movido para a posição ${indice + 1 + sentido}.`);
    this.focarDepois(`[data-item-id="${local}"] [data-mover="${troca.focoEm}"] button`);
  }

  private focarDepois(seletor: string): void {
    afterNextRender(() => this.raiz.querySelector<HTMLElement>(seletor)?.focus(), {
      injector: this.injector,
    });
  }
}
