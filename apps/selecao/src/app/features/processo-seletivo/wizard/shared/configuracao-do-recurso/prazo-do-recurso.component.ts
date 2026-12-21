import {
  ChangeDetectionStrategy,
  Component,
  Injector,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { textoDaSituacaoDasOpcoes, type SituacaoDasOpcoes } from '@uniplus/shared-ui/components';
import { idsDeDescricao } from '@uniplus/shared-utils';

import { bloqueioComMotivo } from '../bloqueio-com-motivo';
import { migrarFocoAposRenderizar } from '../foco-apos-renderizar';
import { razaoDaEdicaoParada } from '../motivo-da-indisponibilidade/razao-da-edicao-parada';
import { haRecusaAtiva, type RecusaOrdenada } from '../recusas/ordem-das-recusas';
import { RecusasDoCampoComponent } from '../recusas/recusas-do-campo.component';
import { ROTULO_DO_VALOR, ROTULO_DA_UNIDADE } from '../recusas/nome-do-controle-do-recurso';
import { numeroDoPrazo } from './numero-do-prazo';
import { opcoesParaEscolha, type OpcaoDoVocabulario } from './parametros-do-recurso';

/**
 * Os `id` das partes do prazo. Cada tela os dá na grafia dela, porque os blocos de recusa e o
 * parágrafo de situação são também o destino de foco da gravação recusada.
 */
export interface IdsDoPrazo {
  readonly valor: string;
  readonly unidade: string;
  readonly recusasDoValor: string;
  readonly recusasDaUnidade: string;
  /** O parágrafo que ocupa o lugar da unidade enquanto não há unidade para escolher. */
  readonly situacao: string;
  /** O parágrafo de ajuda, que a tela desenha fora do componente e que descreve os dois campos. */
  readonly ajuda?: string;
  /** O botão que retira o prazo, quando o prazo é retirável. */
  readonly retirar?: string;
}

const SUFIXO_DA_OPCAO_FORA_DO_VOCABULARIO = 'não é mais oferecida';

/**
 * Um prazo do recurso: o valor e a unidade, sob a legenda que diz de qual prazo se trata. Serve ao
 * prazo de interposição e ao de 2ª instância, na regra de recurso da fase e em cada recurso da
 * etapa.
 *
 * O componente é controlado: mostra `valor` e `unidade` e avisa o que a pessoa digitou ou
 * escolheu, sem conferir nada; quem recusa o prazo é a API. A unidade já gravada que o vocabulário
 * não oferece mais continua à vista e marcada. Cada controle é marcado como inválido só pela
 * recusa que a ele se refere, e descrito pela ajuda e por essa recusa.
 *
 * Sem unidade para escolher (carregando, falha ou lista vazia) e sem unidade gravada, o seletor
 * fica desabilitado e um parágrafo de situação diz por quê; ele aceita foco por código e, quando
 * as opções chegam com o foco nele, o foco passa ao seletor.
 */
@Component({
  selector: 'sel-prazo-do-recurso',
  imports: [RecusasDoCampoComponent],
  templateUrl: './prazo-do-recurso.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: ':host { display: block; }',
})
export class PrazoDoRecursoComponent {
  protected readonly rotuloDoValor = ROTULO_DO_VALOR;
  protected readonly rotuloDaUnidade = ROTULO_DA_UNIDADE;
  private readonly injetor = inject(Injector);

  readonly legenda = input.required<string>();
  /** Texto ao fim da legenda, como "(obrigatório)"; com ele os dois controles são obrigatórios. */
  readonly textoDeObrigatoriedade = input<string | null>(null);
  readonly valor = input.required<string>();
  readonly unidade = input.required<string>();
  /** O nome que a leitura deu à unidade gravada, para a que o vocabulário não oferece mais. */
  readonly rotuloLido = input<string | undefined>(undefined);
  /** As unidades que a API oferece. */
  readonly unidades = input.required<readonly OpcaoDoVocabulario[]>();
  readonly situacao = input<SituacaoDasOpcoes>('pronta');
  /** O que a opção em branco da unidade diz. */
  readonly opcaoEmBranco = input('Escolha a unidade');
  readonly desabilitado = input(false);
  /** O prazo pode ser retirado por um botão, como o da 2ª instância lido sem instância superior. */
  readonly retiravel = input(false);
  readonly textoDoBotaoDeRetirar = input('Retirar o prazo');
  readonly ids = input.required<IdsDoPrazo>();
  readonly recusasDoValor = input<readonly RecusaOrdenada[]>([]);
  readonly recusasDaUnidade = input<readonly RecusaOrdenada[]>([]);
  /** O que a conferência da tela diz do valor em branco, antes de qualquer pedido ao servidor. */
  readonly faltaDoValor = input<string | null>(null);
  /** O que a conferência da tela diz da unidade em branco. */
  readonly faltaDaUnidade = input<string | null>(null);

  readonly avisarValorNaoAceito = input(false);
  readonly manterValorInvalido = input(false);
  readonly idDoAvisoDaIndisponibilidade = input<string | null>(null);
  protected readonly bloqueio = bloqueioComMotivo([
    razaoDaEdicaoParada(this.desabilitado, this.idDoAvisoDaIndisponibilidade),
  ]);
  protected readonly valorNaoAceito = signal(false);

  readonly valorAlterado = output<string>();
  readonly unidadeAlterada = output<string>();
  readonly retirar = output<void>();

  protected readonly legendaCompleta = computed(() =>
    [this.legenda(), this.textoDeObrigatoriedade()].filter((texto) => texto).join(' '),
  );
  protected readonly obrigatorio = computed(() => !!this.textoDeObrigatoriedade());
  protected readonly opcoes = computed(() =>
    opcoesParaEscolha(this.unidades(), this.unidade(), this.rotuloLido()).map((opcao) => ({
      ...opcao,
      texto: opcao.foraDoVocabulario
        ? `${opcao.rotulo} — ${SUFIXO_DA_OPCAO_FORA_DO_VOCABULARIO}`
        : opcao.rotulo,
    })),
  );
  protected readonly semUnidadeParaEscolher = computed(() => this.opcoes().length === 0);
  protected readonly textoDaSituacao = computed(() => textoDaSituacaoDasOpcoes(this.situacao()));
  protected readonly unidadeDesabilitada = computed(
    () => this.desabilitado() || this.semUnidadeParaEscolher(),
  );
  protected readonly idDaFaltaDoValor = computed(() => `${this.ids().valor}-falta`);
  protected readonly idDaFaltaDaUnidade = computed(() => `${this.ids().unidade}-falta`);
  protected readonly valorInvalido = computed(() =>
    this.valorNaoAceito() ? 'true' : this.invalido(this.recusasDoValor(), this.faltaDoValor()),
  );
  protected readonly unidadeInvalida = computed(() =>
    this.invalido(this.recusasDaUnidade(), this.faltaDaUnidade()),
  );
  protected readonly descritoPeloValor = computed(() =>
    idsDeDescricao(
      this.valorNaoAceito() ? `${this.ids().valor}-nao-aceito` : null,
      this.descritoPor(
        this.recusasDoValor(),
        this.ids().recusasDoValor,
        this.faltaDoValor() === null ? null : this.idDaFaltaDoValor(),
      ),
    ),
  );
  protected readonly descritaPelaUnidade = computed(() =>
    this.descritoPor(
      this.recusasDaUnidade(),
      this.ids().recusasDaUnidade,
      this.faltaDaUnidade() === null ? null : this.idDaFaltaDaUnidade(),
      this.semUnidadeParaEscolher() ? this.ids().situacao : null,
    ),
  );
  protected readonly descritaPelaSituacao = computed(() =>
    idsDeDescricao(this.recusasDaUnidade().length > 0 ? this.ids().recusasDaUnidade : null),
  );

  constructor() {
    effect(() => {
      if (!this.semUnidadeParaEscolher()) untracked(() => this.passarFocoDaSituacaoAoSeletor());
    });
  }

  protected digitado(evento: Event): void {
    const texto = (evento.target as HTMLInputElement).value;
    this.valorNaoAceito.set(this.avisarValorNaoAceito() && numeroDoPrazo(texto) === undefined);
    this.valorAlterado.emit(texto);
  }

  protected encerrarEdicao(evento: Event): void {
    if (!this.valorNaoAceito() || this.manterValorInvalido()) return;
    (evento.target as HTMLInputElement).value = this.valor();
    this.valorNaoAceito.set(false);
  }

  protected prazoMantido(): string {
    const valor = this.valor();
    if (!valor) return 'Nenhum prazo está informado.';
    const unidade = this.opcoes().find((opcao) => opcao.codigo === this.unidade())?.rotulo;
    return `O prazo de ${valor}${unidade ? ' ' + unidade.toLowerCase() : ''} continua valendo.`;
  }

  protected escolhida(evento: Event): void {
    this.unidadeAlterada.emit((evento.target as HTMLSelectElement).value);
  }

  protected retirarSeLiberado(): void {
    if (this.bloqueio.bloqueado()) return;
    this.retirar.emit();
  }

  private passarFocoDaSituacaoAoSeletor(): void {
    const { situacao, unidade } = this.ids();
    migrarFocoAposRenderizar(this.injetor, situacao, unidade);
  }

  private invalido(recusas: readonly RecusaOrdenada[], falta: string | null): 'true' | null {
    return haRecusaAtiva(recusas) || falta !== null ? 'true' : null;
  }

  private descritoPor(
    recusas: readonly RecusaOrdenada[],
    idDasRecusas: string,
    idDaFalta: string | null,
    idDaSituacao: string | null = null,
  ): string | null {
    return idsDeDescricao(
      this.ids().ajuda ?? null,
      idDaSituacao,
      idDaFalta,
      recusas.length > 0 ? idDasRecusas : null,
    );
  }
}
