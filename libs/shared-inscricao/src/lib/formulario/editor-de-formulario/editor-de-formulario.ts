import type { ModalidadesOferecidas } from '../editor-de-condicoes/condicoes/valores-de-modalidade';
import type { CamposEditadosDoFormulario, EdicaoDoFormulario } from './modelo/campos-editados';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';

import { ValorLegivelDirective } from '@uniplus/shared-ui/components';
import { BUSCA_DE_MUNICIPIOS } from '@uniplus/shared-ui/components';
import {
  proximoAviso,
  RegiaoDeAvisoComponent,
  type AvisoAoLeitorDeTela,
} from '../aviso-ao-leitor-de-tela';
import { AcrescentarNoFimComponent } from './editor/acrescentar-no-fim';
import { PaginaDoFormularioComponent } from './editor/pagina-do-formulario';
import { PressupostosDoFormularioComponent } from './editor/pressupostos-do-formulario';
import { idDaPagina } from './ids';
import { LIMITES_DO_FORMULARIO } from './modelo/constantes';
import { pontosConhecidosDaInscricao } from './modelo/pontos-conhecidos-da-inscricao';
import { contextoDoEditor } from './modelo/contexto-do-editor';
import { paginasEmOrdem } from './modelo/ordem-das-entradas';
import { type RecusasDoConteudo } from './modelo/recusas';
import { type TiposDeRestricaoDoEditor } from './modelo/tipos-de-restricao';
import {
  type ConteudoDoFormulario,
  type PaginaDoFormulario,
  type DadoDoFormulario,
  type TermoDisponivel,
  type TipoDeCampoDoVocabulario,
} from './modelo/tipos';

/**
 * O editor de um formulário por finalidade (ADR-0136): páginas e blocos, os campos de cada seção,
 * quando cada um é obrigatório e exibido, e a ordem — com a recusa explicada do movimento que
 * poria uma condição antes do campo que ela cita. Serve ao modelo, na Configuração, e ao
 * formulário do processo, na Seleção.
 *
 * Não guarda o conteúdo: recebe e devolve o conteúdo inteiro a cada mudança. Edita também os
 * termos, os pressupostos, os grupos repetíveis, as restrições — inclusive as opções condicionadas
 * a respostas anteriores e as formadas por elas — e o impedimento de cada campo.
 *
 * Acessibilidade: cada página é uma região nomeada pelo título; mover, acrescentar e remover são
 * anunciados numa região de status visível, que também mostra a recusa; o foco volta ao botão
 * que moveu o campo, ou vai ao campo acrescentado.
 */
@Component({
  selector: 'insc-editor-de-formulario',
  standalone: true,
  imports: [
    ValorLegivelDirective,
    RegiaoDeAvisoComponent,
    PressupostosDoFormularioComponent,
    PaginaDoFormularioComponent,
    AcrescentarNoFimComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'editor-formulario' },
  template: `
    <div class="field">
      <label class="field__label" [for]="idBase() + '-titulo'">Título do formulário</label>
      <input
        class="input"
        type="text"
        [id]="idBase() + '-titulo'"
        [value]="conteudo().titulo ?? ''"
        [maxLength]="limites.tituloDoFormulario"
        [disabled]="disabled()"
        [attr.aria-describedby]="idBase() + '-titulo-nota'"
        (input)="trocarTitulo($event)"
      />
      <span class="field__hint" [id]="idBase() + '-titulo-nota'"
        >O que o candidato lê no topo do formulário.</span
      >
    </div>

    @if (contexto().tiposDeRestricao.erro; as aviso) {
      <p class="field__error" role="alert">{{ aviso }}</p>
    }

    <insc-regiao-de-aviso [aviso]="anuncio()" />
    <p
      class="editor-formulario__anuncio"
      aria-hidden="true"
      [class.is-vazio]="anuncio().texto === ''"
    >
      {{ anuncio().texto }}
    </p>

    <p role="status">
      {{ contexto().tiposDeRestricao.carregando ? 'Carregando os tipos de restrição.' : '' }}
    </p>

    <insc-pressupostos-do-formulario
      [contexto]="contexto()"
      (conteudoChange)="emitir($event)"
      (anuncio)="dizer($event)"
    />

    @for (pagina of paginas(); track pagina.codigo; let posicao = $index) {
      <insc-pagina-do-formulario
        [contexto]="contexto()"
        [pagina]="pagina"
        [posicao]="posicao + 1"
        [aberta]="paginaAberta(pagina)"
        (alternar)="alternarPagina(pagina)"
        (camposEditados)="camposEditados = $event"
        (conteudoChange)="emitir($event)"
        (anuncio)="dizer($event)"
      />
    }

    @if (contexto().noTeto) {
      <p class="field__hint" [id]="idBase() + '-teto'">
        O formulário chegou a {{ limites.itens }} campos, contando os dados básicos: é o máximo.
      </p>
    }

    <insc-acrescentar-no-fim
      [contexto]="contexto()"
      (conteudoChange)="emitir($event)"
      (anuncio)="dizer($event)"
    />
  `,
})
export class EditorDeFormularioComponent {
  private readonly injector = inject(Injector);
  private readonly raiz = inject<ElementRef<HTMLElement>>(ElementRef);
  /** As condições citam município só quando o hospedeiro provê a busca de onde sai o valor. */
  private readonly comMunicipios = inject(BUSCA_DE_MUNICIPIOS, { optional: true }) !== null;

  readonly conteudo = input.required<ConteudoDoFormulario>();
  /** O catálogo de dados inteiro, desativados inclusive — os itens que já os usam precisam do nome. */
  readonly catalogo = input.required<readonly DadoDoFormulario[]>();
  readonly modalidades = input<ModalidadesOferecidas | null>(null);
  readonly pontosConhecidos = input<ReadonlySet<string> | null>(null);
  readonly dadosCalculadosPeloProcesso = input<ReadonlySet<string> | undefined>();
  readonly tiposDeFase = input<
    readonly { readonly codigo: string; readonly coletaInscricao: boolean }[]
  >([]);
  /** A finalidade decide os blocos admitidos. */
  readonly finalidade = input.required<string>();
  /** Prefixo dos ids — único na tela. */
  readonly idBase = input<string>('formulario');
  readonly disabled = input<boolean>(false);
  /** As recusas da última gravação, já distribuídas por item e página. */
  readonly recusas = input<RecusasDoConteudo | null>(null);
  /** Os termos de consentimento que o formulário pode exigir, com as versões promovidas. */
  readonly termosDisponiveis = input<readonly TermoDisponivel[]>([]);
  /**
   * No processo, os dados coletados pela inscrição: as outras finalidades os citam como conhecidos
   * antes, e a seção de pressupostos não aparece. Nulo no modelo, que declara os pressupostos.
   */
  readonly dadosDaInscricao = input<readonly string[] | null>(null);
  /** Os dados coletados por outra finalidade: um dado tem um formulário só que o coleta. */
  readonly dadosIndisponiveis = input<readonly string[]>([]);
  /**
   * Os dados deste formulário que uma regra de OUTRO formulário cita por negação ou com impedimento:
   * precisam ser obrigatórios aqui, e este editor não vê aquela regra (UNI-REQ-0074).
   */
  readonly dadosQueExigemRespostaPorFora = input<readonly string[]>([]);
  /** Os campos que não podem sair, com o motivo — uma exigência ou outra regra do processo os cita. */
  readonly remocoesTravadas = input<ReadonlyMap<string, string>>(new Map());
  /**
   * Os tipos de restrição que a API oferece, uma lista por tipo de campo, e o estado da leitura.
   * A página hospedeira os lê do vocabulário e os passa: a biblioteca não busca dados.
   */
  readonly tiposDeRestricao = input.required<TiposDeRestricaoDoEditor>();

  /** Os tipos de campo do vocabulário da API: o cartão do item mostra o texto do código. */
  readonly tiposDeCampo = input<readonly TipoDeCampoDoVocabulario[]>([]);

  readonly conteudoChange = output<ConteudoDoFormulario>();
  readonly edicao = output<EdicaoDoFormulario>();
  protected camposEditados: CamposEditadosDoFormulario = [];

  protected readonly limites = LIMITES_DO_FORMULARIO;
  protected readonly anuncio = signal<AvisoAoLeitorDeTela>(proximoAviso(''));
  /** As páginas que o usuário recolheu, pelo código — que acompanha a página quando ela é movida. */
  private readonly paginasRecolhidas = signal<ReadonlySet<string>>(new Set());

  protected readonly paginas = computed(() => paginasEmOrdem(this.conteudo()));
  private readonly entradasDoFormulario = computed(() => ({
    conteudo: this.conteudo(),
    catalogo: this.catalogo(),
    finalidade: this.finalidade(),
    idBase: this.idBase(),
    disabled: this.disabled(),
    recusas: this.recusas(),
    termosDisponiveis: this.termosDisponiveis(),
    tiposDeCampo: this.tiposDeCampo(),
  }));
  protected readonly contexto = computed(() =>
    contextoDoEditor({
      ...this.entradasDoFormulario(),
      dadosDaInscricao: this.dadosDaInscricao(),
      dadosIndisponiveis: this.dadosIndisponiveis(),
      dadosQueExigemRespostaPorFora: this.dadosQueExigemRespostaPorFora(),
      remocoesTravadas: this.remocoesTravadas(),
      valores: this.valoresDaTela(),
      tiposDeRestricao: this.tiposDeRestricao(),
    }),
  );

  private valoresDaTela() {
    return {
      comMunicipios: this.comMunicipios,
      modalidades: this.modalidades(),
      lugar: {
        pontosConhecidos: this.pontosDaCitacao(),
        dadosCalculadosPeloProcesso: this.dadosCalculadosPeloProcesso(),
      },
    };
  }

  private pontosDaCitacao(): ReadonlySet<string> | null {
    if (this.pontosConhecidos() !== null) return this.pontosConhecidos();
    return pontosConhecidosDaInscricao(this.finalidade(), this.tiposDeFase());
  }

  protected dizer(texto: string): void {
    this.anuncio.update((atual) => proximoAviso(texto, atual));
  }

  protected emitir(conteudo: ConteudoDoFormulario): void {
    const camposEditados = this.camposEditados;
    this.camposEditados = [];
    this.edicao.emit({ conteudo, camposEditados });
    this.conteudoChange.emit(conteudo);
  }

  protected trocarTitulo(evento: Event): void {
    const titulo = (evento.target as HTMLInputElement).value;
    this.camposEditados = [['titulo']];
    this.emitir({ ...this.conteudo(), titulo: titulo.trim() === '' ? null : titulo });
  }

  protected paginaAberta(pagina: Pick<PaginaDoFormulario, 'codigo'>): boolean {
    return !this.paginasRecolhidas().has(pagina.codigo);
  }

  protected alternarPagina(pagina: Pick<PaginaDoFormulario, 'codigo'>): void {
    this.paginasRecolhidas.update((recolhidas) => {
      const proximas = new Set(recolhidas);
      if (!proximas.delete(pagina.codigo)) proximas.add(pagina.codigo);
      return proximas;
    });
  }

  /**
   * Leva o foco ao primeiro campo marcado como inválido, para quem tentou gravar saber por onde
   * começar. A seção recolhida que o guarda é aberta antes. Resolve para `true` só quando o foco
   * chegou ao campo; o desabilitado fica de fora, porque não recebe foco.
   */
  focarPrimeiroCampoInvalido(): Promise<boolean> {
    const campo = this.primeiroCampoInvalido();
    if (campo === null) return Promise.resolve(false);
    const corpo = campo.closest<HTMLElement>('.editor-formulario__corpo[hidden]');
    if (corpo === null) {
      campo.focus();
      return Promise.resolve(document.activeElement === campo);
    }
    const pagina = this.paginas().find(
      (candidata) => `${idDaPagina(this.idBase(), candidata.codigo)}-corpo` === corpo.id,
    );
    if (pagina !== undefined) this.alternarPagina(pagina);
    return this.focarAposAbrirPagina();
  }

  private focarAposAbrirPagina(): Promise<boolean> {
    return new Promise((resolve) => {
      afterNextRender(
        () => {
          const aberto = this.primeiroCampoInvalido();
          aberto?.focus();
          resolve(aberto !== null && document.activeElement === aberto);
        },
        { injector: this.injector },
      );
    });
  }

  private primeiroCampoInvalido(): HTMLElement | null {
    return this.raiz.nativeElement.querySelector<HTMLElement>(
      '[aria-invalid="true"]:not(:disabled)',
    );
  }
}
