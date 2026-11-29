import {
  CAMINHO_DA_EXIBICAO,
  CAMINHO_DO_PREDICADO_DA_OBRIGATORIEDADE,
  CAMINHO_DO_TIPO_DA_OBRIGATORIEDADE,
  type CamposEditadosDoFormulario,
} from './modelo/campos-editados';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  linkedSignal,
  output,
} from '@angular/core';

import { EditorDeCondicoesComponent } from '../editor-de-condicoes/editor-de-condicoes';
import { type CondicaoEmClausula } from '../editor-de-condicoes/condicoes/condicoes-em-clausulas';
import { type FatoEscolhivel } from '../editor-de-condicoes/condicoes/fatos-escolhiveis';
import { TagComponent } from '@uniplus/shared-ui/components';
import {
  LIMITES_DO_FORMULARIO,
  OBRIGATORIEDADES,
  OBRIGATORIEDADE_QUANDO,
  OBRIGATORIEDADE_SEMPRE,
} from './modelo/constantes';
import { type RecusaDaRestricao } from './modelo/recusas';
import { rotuloDoTipoDeCampo } from './modelo/tipos-de-campo';
import {
  type ItemDoFormulario,
  type PredicadoNoWire,
  type RegrasDoCampo,
  type TipoDeCampoDoVocabulario,
} from './modelo/tipos';
import { ImpedimentoDoCampoComponent } from './impedimento-do-campo';
import {
  paraPredicado,
  problemasDasCondicoes,
  recopiarSeMudouPorFora,
} from './predicado-em-edicao';
import { type TiposDeRestricaoDoEditor, SEM_TIPOS_DE_RESTRICAO } from './modelo/tipos-de-restricao';
import { RestricoesDoCampoComponent } from './restricoes-do-campo';
import { ValorLegivelDirective } from '@uniplus/shared-ui/components';

/**
 * Um campo do formulário em edição: o rótulo, a ajuda, se é obrigatório e quando é exibido.
 *
 * Não guarda o item: devolve o item inteiro a cada mudança, com o que não edita intacto. Guarda
 * só as condições como o editor de condições as escreve — o valor em texto, enquanto é digitado,
 * não sobrevive à ida e volta pela forma da API — e as recopia quando o predicado muda por fora.
 */
@Component({
  selector: 'insc-item-do-formulario',
  standalone: true,
  imports: [
    ValorLegivelDirective,
    EditorDeCondicoesComponent,
    ImpedimentoDoCampoComponent,
    RestricoesDoCampoComponent,
    TagComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './item-do-formulario.html',
})
export class ItemDoFormularioComponent {
  readonly item = input.required<ItemDoFormulario>();
  /** A posição do item na seção, a partir de 1. */
  readonly posicao = input.required<number>();
  /** Os fatos que as condições do item podem citar. */
  readonly fatos = input.required<readonly FatoEscolhivel[]>();
  /** Prefixo dos ids — único na tela. */
  readonly idBase = input.required<string>();
  /** Se uma regra do formulário exige resposta deste campo (negação ou impedimento). */
  readonly exigeResposta = input<boolean>(false);
  readonly fatoDesativado = input<boolean>(false);
  readonly podeSubir = input<boolean>(false);
  readonly podeDescer = input<boolean>(false);
  readonly disabled = input<boolean>(false);
  /** As recusas da API que apontam este item. */
  readonly erros = input<readonly string[]>([]);
  /** Os valores do domínio do próprio fato, quando conhecidos: os que as opções permitidas marcam. */
  readonly valoresConhecidos = input<readonly string[]>([]);
  /** Os campos anteriores de onde as opções da seleção podem vir: os de opções que cabem nas dele. */
  readonly fontesDeOpcoes = input<readonly { readonly codigo: string; readonly nome: string }[]>(
    [],
  );
  /** Os tipos de restrição que a API oferece por tipo de campo. */
  readonly tiposDeRestricao = input<TiposDeRestricaoDoEditor>(SEM_TIPOS_DE_RESTRICAO);
  /** As recusas da API que apontam uma restrição do campo. */
  readonly recusasDasRestricoes = input<readonly RecusaDaRestricao[]>([]);
  /** Os campos de UF anteriores, para o município escolher de onde vêm os municípios. */
  readonly ufs = input<readonly { readonly codigo: string; readonly nome: string }[]>([]);
  readonly tiposDeCampo = input<readonly TipoDeCampoDoVocabulario[]>([]);
  /** Se o impedimento cabe neste campo (finalidade, tipo e próprio fato citável). */
  readonly impedimentoPermitido = input<boolean>(false);
  /** O nível do título: 4 no item da seção, 5 no campo do grupo, que fica sob o título do grupo. */
  readonly nivelDoTitulo = input<4 | 5>(4);
  /** Por que o campo não pode ser removido — no processo, uma exigência ou outra regra o cita. */
  readonly remocaoTravadaPor = input<string | null>(null);
  /** Por que a obrigatoriedade e a exibição não se editam — o parentesco do grupo que inclui o candidato. */
  readonly travadoPor = input<string | null>(null);
  /** Os fatos que a condição do impedimento cita, o próprio campo primeiro. */
  readonly fatosDoImpedimento = input<readonly FatoEscolhivel[]>([]);

  readonly camposEditados = output<CamposEditadosDoFormulario>();
  readonly itemChange = output<ItemDoFormulario>();
  readonly mover = output<-1 | 1>();
  readonly remover = output<void>();

  protected readonly limites = LIMITES_DO_FORMULARIO;
  protected readonly obrigatoriedades = OBRIGATORIEDADES;
  protected readonly sempre = OBRIGATORIEDADE_SEMPRE;
  protected readonly quando = OBRIGATORIEDADE_QUANDO;
  protected readonly textoSemFatos =
    'Nenhum campo anterior pode ser citado: condições citam só campos que vêm antes deste.';

  protected readonly nome = computed(
    () => this.item().apresentacao.rotulo.trim() || this.item().fatoCodigo,
  );
  protected readonly tipoDeCampo = computed(() =>
    rotuloDoTipoDeCampo(this.tiposDeCampo(), this.item().apresentacao.tipoDeCampo),
  );
  protected readonly rotuloVazio = computed(() => this.item().apresentacao.rotulo.trim() === '');
  protected readonly obrigatoriedade = computed(
    () => this.item().regras.obrigatoriedade.tipo ?? OBRIGATORIEDADE_SEMPRE,
  );
  protected readonly opcionalQueExigeResposta = computed(
    () => this.exigeResposta() && this.obrigatoriedade() !== OBRIGATORIEDADE_SEMPRE,
  );

  protected readonly condicoesDaExibicao = linkedSignal<
    PredicadoNoWire,
    readonly CondicaoEmClausula[]
  >({
    source: () => this.item().regras.exibicao,
    computation: recopiarSeMudouPorFora,
  });

  protected readonly condicoesDaObrigatoriedade = linkedSignal<
    PredicadoNoWire,
    readonly CondicaoEmClausula[]
  >({
    source: () => this.item().regras.obrigatoriedade.predicado,
    computation: recopiarSeMudouPorFora,
  });

  protected valorDe(evento: Event): string {
    return (evento.target as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement).value;
  }

  protected idDe(parte: string): string {
    return `${this.idBase()}-${parte}`;
  }

  protected problemas(
    condicoes: readonly CondicaoEmClausula[],
  ): Readonly<Record<number, string | undefined>> {
    return problemasDasCondicoes(condicoes, this.fatos());
  }

  protected trocarRestricoes(restricoes: RegrasDoCampo['restricoes']): void {
    this.itemChange.emit({ ...this.item(), regras: { ...this.item().regras, restricoes } });
  }

  protected trocar(mudanca: Partial<ItemDoFormulario>, campos: CamposEditadosDoFormulario): void {
    this.camposEditados.emit(campos);
    this.itemChange.emit({ ...this.item(), ...mudanca });
  }

  protected trocarRotulo(rotulo: string): void {
    const apresentacao = { ...this.item().apresentacao, rotulo };
    this.trocar({ apresentacao }, [['apresentacao', 'rotulo']]);
  }

  protected trocarAjuda(texto: string): void {
    const apresentacao = { ...this.item().apresentacao, ajuda: texto.trim() === '' ? null : texto };
    this.trocar({ apresentacao }, [['apresentacao', 'ajuda']]);
  }

  /** Fora de "obrigatório quando", o predicado sai: a API recusa predicado sem a condicional. */
  protected trocarObrigatoriedade(tipo: string): void {
    const condicional = tipo === OBRIGATORIEDADE_QUANDO;
    if (!condicional) this.condicoesDaObrigatoriedade.set([]);
    const predicado = condicional ? paraPredicado(this.condicoesDaObrigatoriedade()) : null;
    const regras = { ...this.item().regras, obrigatoriedade: { tipo, predicado } };
    this.trocar({ regras }, [
      CAMINHO_DO_TIPO_DA_OBRIGATORIEDADE,
      CAMINHO_DO_PREDICADO_DA_OBRIGATORIEDADE,
    ]);
  }

  protected trocarObrigatorioQuando(condicoes: readonly CondicaoEmClausula[]): void {
    this.condicoesDaObrigatoriedade.set(condicoes);
    const { regras } = this.item();
    const obrigatoriedade = { ...regras.obrigatoriedade, predicado: paraPredicado(condicoes) };
    this.trocar({ regras: { ...regras, obrigatoriedade } }, [
      CAMINHO_DO_PREDICADO_DA_OBRIGATORIEDADE,
    ]);
  }

  protected trocarExibicao(condicoes: readonly CondicaoEmClausula[]): void {
    this.condicoesDaExibicao.set(condicoes);
    const regras = { ...this.item().regras, exibicao: paraPredicado(condicoes) };
    this.trocar({ regras }, [CAMINHO_DA_EXIBICAO]);
  }
}
