import type { LugarDaCitacao } from '../../editor-de-condicoes/condicoes/citacao-de-dado-calculado';
import type { ModalidadesOferecidas } from '../../editor-de-condicoes/condicoes/valores-de-modalidade';
import { camposNaParte, type CamposEditadosDoFormulario } from '../modelo/campos-editados';
import {
  ChangeDetectionStrategy,
  Component,
  Injector,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';

import { dadoEscolhivel } from '../../editor-de-condicoes/condicoes/dados-escolhiveis';
import { focarDepois } from '../foco';
import { ItemDoFormularioComponent } from '../item-do-formulario';
import { dadosDeMembroParaAcrescentar } from '../modelo/catalogo-de-campos';
import { dadosOferecidos, predicadosSobreRespostasAnteriores } from '../modelo/citacoes';
import { LIMITES_DO_FORMULARIO } from '../modelo/constantes';
import {
  DADO_PARENTESCO,
  MAXIMO_DE_CAMPOS_DO_GRUPO,
  acrescentarCampoAoGrupo,
  camposDoGrupo,
  camposAnterioresDoCampoDoGrupo,
  comCampoDoGrupo,
  moverCampoNoGrupo,
  quantidadeNoTeto,
  removerCampoDoGrupo,
  dadosCitaveisPeloCampoDoGrupo,
} from '../modelo/grupos';
import { type RecusaDaRestricao } from '../modelo/recusas';
import { fontesDasOpcoes } from '../modelo/restricoes-de-valor';
import {
  SEM_TIPOS_DE_RESTRICAO,
  type TiposDeRestricaoDoEditor,
} from '../modelo/tipos-de-restricao';
import {
  type ConteudoDoFormulario,
  type DadoDoFormulario,
  type GrupoDoFormulario,
  type ItemDoFormulario,
  type ResultadoDoGrupo,
  type TipoDeCampoDoVocabulario,
} from '../modelo/tipos';

/**
 * Os campos de cada ocorrência de um grupo repetível — a lista, o que cada campo pode citar e o
 * acréscimo de campo. Devolve o grupo inteiro a cada mudança; a recusa e o efeito vão como anúncio.
 */
@Component({
  selector: 'insc-campos-do-grupo',
  standalone: true,
  imports: [ItemDoFormularioComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: '../anfitriao.css',
  template: `
    <ol
      class="editor-formulario__itens"
      [attr.aria-label]="'Campos de cada ocorrência de ' + nome()"
    >
      @for (campo of campos(); track campo.dadoCodigo; let indice = $index) {
        <li>
          <insc-item-do-formulario
            [item]="campo"
            [posicao]="indice + 1"
            [nivelDoTitulo]="5"
            [dados]="dadosDoCampo().get(campo.dadoCodigo) ?? []"
            [idBase]="idDoCampo(campo.dadoCodigo)"
            [exigeResposta]="exigemResposta().has(campo.dadoCodigo)"
            [dadoDesativado]="desativados().has(campo.dadoCodigo)"
            [podeSubir]="indice > 0"
            [podeDescer]="indice < campos().length - 1"
            [disabled]="disabled()"
            [erros]="errosPorCampo().get(campo.dadoCodigo) ?? []"
            [valoresConhecidos]="valoresConhecidos().get(campo.dadoCodigo) ?? []"
            [fontesDeOpcoes]="fontesDeOpcoes().get(campo.dadoCodigo) ?? []"
            [tiposDeRestricao]="tiposDeRestricao()"
            [recusasDasRestricoes]="recusasDasRestricoes().get(campo.dadoCodigo) ?? []"
            [travadoPor]="travaDo(campo)"
            [remocaoTravadaPor]="remocoesTravadas().get(campo.dadoCodigo) ?? null"
            [tiposDeCampo]="tiposDeCampo()"
            (camposEditados)="registrarCampo(campo.dadoCodigo, $event)"
            (itemChange)="grupoChange.emit(comCampoDoGrupo(grupo(), $event))"
            (mover)="moverOCampo(campo, $event)"
            (remover)="removerOCampo(campo)"
          />
        </li>
      }
    </ol>

    <div class="editor-formulario__acrescentar">
      <div class="field">
        <label class="field__label" [for]="idBase() + '-acrescentar'"
          >Campo a acrescentar em {{ nome() }}</label
        >
        <select
          class="select"
          [id]="idBase() + '-acrescentar'"
          [disabled]="disabled() || paraAcrescentar().length === 0 || noTeto()"
          (change)="escolhido.set(valorDe($event))"
        >
          <option value="" [selected]="escolha() === ''">Escolha o dado do membro</option>
          @for (dado of paraAcrescentar(); track dado.codigo) {
            <option [value]="dado.codigo" [selected]="escolha() === dado.codigo">
              {{ dado.nome }}
            </option>
          }
        </select>
      </div>
      <button
        class="btn btn--secondary btn--sm"
        type="button"
        [disabled]="disabled() || escolha() === '' || noTeto()"
        (click)="acrescentarOCampo()"
      >
        <i class="pi pi-plus" aria-hidden="true"></i> Acrescentar campo ao grupo
      </button>
    </div>
  `,
})
export class CamposDoGrupoComponent {
  private readonly injector = inject(Injector);

  readonly grupo = input.required<GrupoDoFormulario>();
  /** O conteúdo inteiro: o que os campos do grupo podem citar depende do que vem antes. */
  readonly conteudo = input.required<ConteudoDoFormulario>();
  readonly catalogo = input.required<readonly DadoDoFormulario[]>();
  readonly modalidades = input<ModalidadesOferecidas | null>(null);
  readonly lugar = input<LugarDaCitacao | null>(null);
  readonly idBase = input.required<string>();
  readonly exigemResposta = input<ReadonlySet<string>>(new Set());
  readonly disabled = input<boolean>(false);
  /** As recusas da API que apontam cada campo do grupo, pelo dado do campo. */
  readonly errosPorCampo = input<ReadonlyMap<string, readonly string[]>>(new Map());
  readonly recusasDasRestricoes = input<ReadonlyMap<string, readonly RecusaDaRestricao[]>>(
    new Map(),
  );
  /** Os campos que não podem sair, com o motivo. */
  readonly remocoesTravadas = input<ReadonlyMap<string, string>>(new Map());
  /** Os dados de outra finalidade, que não podem entrar neste formulário. */
  readonly dadosIndisponiveis = input<readonly string[]>([]);
  readonly tiposDeCampo = input<readonly TipoDeCampoDoVocabulario[]>([]);
  readonly tiposDeRestricao = input<TiposDeRestricaoDoEditor>(SEM_TIPOS_DE_RESTRICAO);

  readonly grupoChange = output<GrupoDoFormulario>();
  /** O que anunciar na região de status do editor: o acréscimo, o movimento ou a recusa. */
  readonly camposEditados = output<CamposEditadosDoFormulario>();
  readonly anuncio = output<string>();

  protected registrarCampo(codigo: string, campos: CamposEditadosDoFormulario): void {
    this.camposEditados.emit(camposNaParte(['subitens', codigo], campos));
  }

  protected readonly escolhido = signal('');
  protected readonly nome = computed(() => this.grupo().rotulo.trim() || this.grupo().codigo);
  protected readonly campos = computed(() => camposDoGrupo(this.grupo()));
  protected readonly desativados = computed(
    () =>
      new Set(
        this.catalogo()
          .filter((dado) => !dado.ativo)
          .map((dado) => dado.codigo),
      ),
  );

  protected readonly paraAcrescentar = computed(() =>
    dadosDeMembroParaAcrescentar(this.conteudo(), this.catalogo(), this.dadosIndisponiveis()),
  );
  protected readonly noTeto = computed(
    () =>
      quantidadeNoTeto(this.conteudo()) >= LIMITES_DO_FORMULARIO.itens ||
      this.grupo().subitens.length >= MAXIMO_DE_CAMPOS_DO_GRUPO,
  );
  protected readonly escolha = computed(() =>
    this.paraAcrescentar().some((dado) => dado.codigo === this.escolhido()) ? this.escolhido() : '',
  );

  private readonly valoresDaTela = computed(() => ({
    comMunicipios: false,
    modalidades: this.modalidades(),
    lugar: this.lugar() ?? undefined,
  }));

  protected readonly dadosDoCampo = computed(
    () => new Map(this.campos().map((campo) => [campo.dadoCodigo, this.dadosParaCampo(campo)])),
  );

  private dadosParaCampo(campo: ItemDoFormulario) {
    return dadosOferecidos(
      this.catalogo(),
      dadosCitaveisPeloCampoDoGrupo(this.conteudo(), this.grupo(), campo.dadoCodigo),
      predicadosSobreRespostasAnteriores(campo),
      {
        ...this.valoresDaTela(),
        camposAnterioresDoGrupo: camposAnterioresDoCampoDoGrupo(this.grupo(), campo.dadoCodigo),
      },
    );
  }

  /** Os campos de onde as opções de cada campo podem vir: os citáveis por ele cujas opções cabem nas dele. */
  protected readonly fontesDeOpcoes = computed(
    () =>
      new Map(
        this.campos().map((campo) => [
          campo.dadoCodigo,
          fontesDasOpcoes(
            this.catalogo(),
            dadosCitaveisPeloCampoDoGrupo(this.conteudo(), this.grupo(), campo.dadoCodigo),
            campo.dadoCodigo,
          ).map((fonte) => ({ codigo: fonte.codigo, nome: fonte.nome })),
        ]),
      ),
  );

  protected readonly valoresConhecidos = computed(() => {
    const porCodigo = new Map(this.catalogo().map((dado) => [dado.codigo, dado]));
    return new Map(
      this.campos().map((campo) => {
        const dado = porCodigo.get(campo.dadoCodigo);
        const escolhivel = dado === undefined ? null : dadoEscolhivel(dado);
        return [
          campo.dadoCodigo,
          escolhivel?.tipoDominio === 'CATEGORICO_ESTATICO' ? escolhivel.valores : [],
        ] as const;
      }),
    );
  });

  protected readonly comCampoDoGrupo = comCampoDoGrupo;

  protected idDoCampo(dadoCodigo: string): string {
    return `${this.idBase()}-campo-${dadoCodigo}`;
  }

  protected valorDe(evento: Event): string {
    return (evento.target as HTMLInputElement | HTMLSelectElement).value;
  }

  /** O parentesco do grupo que inclui o candidato é sempre exibido e obrigatório: é por ele que a ocorrência do candidato se reconhece. */
  protected travaDo(campo: ItemDoFormulario): string | null {
    return this.grupo().ocorrencias.incluiCandidato && campo.dadoCodigo === DADO_PARENTESCO
      ? 'Sempre exibido e obrigatório: o grupo inclui o candidato, e é pelo parentesco que a ocorrência dele se reconhece.'
      : null;
  }

  protected acrescentarOCampo(): void {
    const dado = this.paraAcrescentar().find((f) => f.codigo === this.escolha());
    if (dado === undefined) return;
    this.aplicar(acrescentarCampoAoGrupo(this.conteudo(), this.grupo(), dado), () => {
      this.escolhido.set('');
      focarDepois(this.injector, `${this.idDoCampo(dado.codigo)}-rotulo`);
      return `Campo “${dado.nome}” acrescentado ao fim de ${this.nome()}.`;
    });
  }

  protected moverOCampo(campo: ItemDoFormulario, direcao: -1 | 1): void {
    this.aplicar(
      moverCampoNoGrupo(this.grupo(), campo.dadoCodigo, direcao, this.catalogo()),
      (grupo) => {
        const posicao =
          camposDoGrupo(grupo).findIndex((c) => c.dadoCodigo === campo.dadoCodigo) + 1;
        this.focarMovimento(campo, direcao);
        return `“${campo.apresentacao.rotulo}” movido para a posição ${posicao} de ${grupo.subitens.length} em ${this.nome()}.`;
      },
    );
  }

  private focarMovimento(campo: ItemDoFormulario, direcao: -1 | 1): void {
    const prefixo = this.idDoCampo(campo.dadoCodigo);
    focarDepois(
      this.injector,
      `${prefixo}-${direcao < 0 ? 'subir' : 'descer'}`,
      `${prefixo}-${direcao < 0 ? 'descer' : 'subir'}`,
    );
  }

  protected removerOCampo(campo: ItemDoFormulario): void {
    const travado = this.remocoesTravadas().get(campo.dadoCodigo);
    if (travado !== undefined) {
      this.anuncio.emit(travado);
      return;
    }
    this.aplicar(removerCampoDoGrupo(this.grupo(), campo.dadoCodigo, this.catalogo()), () => {
      focarDepois(this.injector, `${this.idBase()}-acrescentar`);
      return `Campo “${campo.apresentacao.rotulo}” removido de ${this.nome()}.`;
    });
  }

  /** Aplica a edição aceita e anuncia o efeito, ou anuncia a recusa sem mexer no grupo. */
  private aplicar(resultado: ResultadoDoGrupo, depois: (grupo: GrupoDoFormulario) => string): void {
    if (!resultado.ok) {
      this.anuncio.emit(resultado.recusa);
      return;
    }
    this.grupoChange.emit(resultado.grupo);
    this.anuncio.emit(depois(resultado.grupo));
  }
}
