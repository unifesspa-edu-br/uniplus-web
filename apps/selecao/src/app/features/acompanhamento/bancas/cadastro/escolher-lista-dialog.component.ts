import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  Injector,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  model,
  output,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import {
  API_MAX_PAGE_SIZE,
  comRecusaDePermissaoTratadaNaChamada,
  lookupCompleto,
} from '@uniplus/shared-core/http';
import { NotificationService } from '@uniplus/shared-core/notifications';
import { ListasDeConferenciaApi } from '@uniplus/shared-data/configuracao';
import { temItemComCondicao } from '@uniplus/shared-inscricao/itens-de-conferencia';
import { CadastroDasBancasApi, type LocalDaBanca } from '@uniplus/shared-data/selecao';
import {
  DialogComponent,
  FalhaDeLeituraComponent,
  IndisponivelPeloMotivoDirective,
  RecusaNoDialogoComponent,
  SelectComponent,
  SpinnerComponent,
  acompanharLeitura,
  erroDoCampo,
  levarOFocoARecusa,
  recusaVista,
} from '@uniplus/shared-ui/components';

import { EnviosDasBancas } from '../envios-das-bancas';
import type { RetidoDaLista } from '../pedidos-incertos-da-composicao';
import { TEXTO_DO_ENVIO_SEM_RESPOSTA } from '../recusas-da-composicao';
import {
  RECUSAS_DO_CADASTRO,
  TEXTO_DA_GRAVACAO_INCERTA,
  complementoDaRecusa,
} from './textos-do-cadastro';

const CAMPO_DA_RECUSA = {
  lista_de_conferencia_indisponivel: 'lista',
  lista_de_conferencia_com_condicao: 'lista',
};

let semente = 0;

type Previa = RetidoDaLista['lista'] | null;

/** O que a região de status diz da prévia; a releitura que troca os itens é dita como tal. */
function anuncioDaLista(lista: Previa, anterior?: { source: Previa; value: string }): string {
  if (!lista) return '';
  const antes = anterior?.source;
  if (anterior && antes?.id === lista.id) {
    return textosDe(antes) === textosDe(lista)
      ? anterior.value
      : `Os itens da lista ${lista.nome} mudaram. Confira de novo antes de confirmar.`;
  }
  const itens = lista.itens.length === 1 ? 'item' : 'itens';
  return `A lista ${lista.nome} tem ${lista.itens.length} ${itens}, mostrados depois do campo.`;
}

const textosDe = ({ itens }: NonNullable<Previa>): string =>
  JSON.stringify(itens.map(({ texto }) => texto));

/** Escolhe, entre as ativas do cadastro, a lista de conferência que as bancas da análise usam. */
@Component({
  selector: 'sel-escolher-lista-dialog',
  imports: [
    DialogComponent,
    FalhaDeLeituraComponent,
    IndisponivelPeloMotivoDirective,
    ReactiveFormsModule,
    RecusaNoDialogoComponent,
    SelectComponent,
    SpinnerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './escolher-lista-dialog.component.html',
})
export class EscolherListaDialogComponent {
  /** A análise: o `bancaId` é o da banca que o edital declara. */
  readonly analise = input.required<LocalDaBanca>();
  readonly nomeDaAnalise = input.required<string>();
  readonly haListaEmVigor = input.required<boolean>();
  readonly revisao = input.required<string>();
  readonly aberto = model(false);
  /** Os dados podem ter mudado: quem os mostra deve ler de novo. */
  readonly atualizar = output<void>();

  private readonly api = inject(CadastroDasBancasApi);
  private readonly listas = inject(ListasDeConferenciaApi);
  private readonly envios = inject(EnviosDasBancas);
  private readonly notificacoes = inject(NotificationService);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly escolha = new FormControl('', { nonNullable: true });
  private readonly escolhida = toSignal(this.escolha.valueChanges, { initialValue: '' });
  protected readonly conferido = signal(false);
  protected readonly idDoCorpo = `sel-escolher-lista-${++semente}`;
  protected readonly textoIncerto = TEXTO_DA_GRAVACAO_INCERTA;
  protected readonly textoSemResposta = TEXTO_DO_ENVIO_SEM_RESPOSTA;

  protected readonly ativas = lookupCompleto(
    (cursor) =>
      this.listas.listar(
        { ativo: true, cursor, direction: 'next', limit: API_MAX_PAGE_SIZE },
        comRecusaDePermissaoTratadaNaChamada(),
      ),
    this.destroyRef,
  );

  protected readonly leitura = acompanharLeitura({
    falha: computed(() => (this.ativas.comErro() ? 'A consulta das listas falhou.' : null)),
    pendente: this.ativas.pendente,
    recarregar: () => this.ativas.recarregar(),
    destino: () => document.getElementById(this.idDoCorpo),
  });

  protected readonly pedido = computed(
    () => this.envios.daBanca(this.analise()).listaDeConferencia,
  );
  protected readonly envio = computed(() => this.pedido().envio);
  protected readonly opcoes = computed(() => {
    const retida = this.pedido().retido()?.lista;
    const listas = retida ? [retida] : this.ativas.opcoes();
    return listas.map(({ id, nome }) => ({ value: id, label: nome }));
  });
  protected readonly previa = computed(
    () =>
      this.pedido().retido()?.lista ??
      this.ativas.opcoes().find(({ id }) => id === this.escolhida()) ??
      null,
  );
  /** A análise ainda não pergunta só parte dos itens: lista com condição não serve. */
  protected readonly condicionada = computed(() => {
    const retido = this.pedido().retido();
    const lista = this.ativas.opcoes().find(({ id }) => id === this.escolhida());
    return !retido && !!lista && temItemComCondicao(lista);
  });
  /** As opções são as da leitura anterior enquanto a nova não chega, ou se ela falha. */
  protected readonly semCatalogoAtual = computed(
    () => !this.pedido().retido() && (this.ativas.pendente() || this.ativas.comErro()),
  );
  /** O id do texto que diz por que não dá para confirmar. */
  protected readonly impedimento = computed(() => {
    if (this.condicionada()) return `${this.idDoCorpo}-condicao`;
    return this.semCatalogoAtual() ? `${this.idDoCorpo}-catalogo` : null;
  });
  protected readonly anuncioDaPrevia = linkedSignal<Previa, string>({
    source: () => this.previa(),
    computation: anuncioDaLista,
  });
  protected readonly recusa = computed(() =>
    recusaVista(this.envio().recusa(), CAMPO_DA_RECUSA, RECUSAS_DO_CADASTRO),
  );
  protected readonly erro = computed(() => {
    const semEscolha = this.conferido() && !this.previa();
    return erroDoCampo(this.recusa(), 'lista', semEscolha ? 'Escolha uma lista.' : '');
  });
  protected readonly complemento = computed(() =>
    complementoDaRecusa(this.recusa(), this.pedido().aviso()),
  );

  constructor() {
    this.acompanharAEscolha();
    effect(() => {
      if (!this.aberto()) return;
      this.analise();
      untracked(() => this.iniciar());
    });
    effect(() => {
      if (this.aberto() && this.pedido().aceitaSemDono()) untracked(() => this.concluir());
    });
  }

  /** Só do construtor: a assinatura e o efeito pedem o contexto de injeção. */
  private acompanharAEscolha(): void {
    this.escolha.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.esquecerARecusaDaLista());
    effect(() => {
      const enviando = this.envio().enviando();
      untracked(() => this.travarAEscolha(enviando));
    });
  }

  protected cancelar(): void {
    if (!this.envio().enviando()) this.aberto.set(false);
  }

  protected async confirmar(): Promise<void> {
    if (this.envio().enviando() || this.impedimento()) return;
    this.conferido.set(true);
    const retido = this.pedido().retido() ?? this.digitado();
    if (!retido) {
      levarOFocoARecusa(this.injector, this.idDoCorpo);
      return;
    }
    await this.enviar(retido);
  }

  /** Enquanto grava, a tela mostra a lista que foi enviada. */
  private travarAEscolha(travar: boolean): void {
    if (travar) this.escolha.disable({ emitEvent: false });
    else this.escolha.enable({ emitEvent: false });
  }

  /** A recusa era da lista enviada: escolhida outra, não vale para ela. */
  private esquecerARecusaDaLista(): void {
    if (this.recusa().campos['lista']) this.envio().recomecar();
  }

  private digitado(): RetidoDaLista | null {
    const lista = this.previa();
    return lista && { lista, revisao: this.revisao() };
  }

  private async enviar(retido: RetidoDaLista): Promise<void> {
    const pedido = this.pedido();
    const analise = this.analise();
    const aceito = await pedido.enviar(retido, retido, (contexto) =>
      this.api.escolherListaDeConferencia(analise, retido.lista.id, retido.revisao, contexto),
    );
    if (!this.destroyRef.destroyed && this.pedido() === pedido) this.concluirEnvio(aceito);
  }

  private concluirEnvio(aceito: boolean): void {
    if (aceito) {
      this.concluir();
      return;
    }
    this.atualizar.emit();
    // A recusa pode ser de uma lista que mudou no cadastro depois de lida.
    this.ativas.recarregar();
    levarOFocoARecusa(this.injector, this.idDoCorpo);
  }

  private concluir(): void {
    this.notificacoes.success('Lista de conferência gravada');
    this.aberto.set(false);
    this.atualizar.emit();
  }

  private iniciar(): void {
    const pedido = this.pedido();
    pedido.reabrir(
      () => this.preencher(pedido.pendente()?.lista.id ?? ''),
      () => this.preencher(''),
    );
    this.ativas.recarregar();
  }

  private preencher(listaId: string): void {
    this.escolha.setValue(listaId);
    this.conferido.set(false);
  }
}
