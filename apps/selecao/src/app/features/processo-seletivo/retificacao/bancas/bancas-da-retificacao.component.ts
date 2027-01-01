import {
  fornecerSubclassificacoesDosMotivos,
  SUBCLASSIFICACOES_DOS_MOTIVOS,
} from '@uniplus/shared-data/selecao';
import { destinoDaRecusa, type DestinoDoCampoDaBanca } from './destino-do-campo-da-banca';
import {
  afterNextRender,
  ChangeDetectionStrategy,
  ElementRef,
  Injector,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import {
  fornecerVocabularioDeTiposDeDecisao,
  VOCABULARIO_DE_TIPOS_DE_DECISAO,
} from '@uniplus/shared-data/configuracao';
import { acompanharLeitura, FalhaDeLeituraComponent } from '@uniplus/shared-ui/components';
import { CatalogoDeBancas } from '../../wizard/passos/cronograma/catalogos/catalogo-de-bancas.service';
import { CatalogoDasConsequenciasDeIndeferimento } from '../../wizard/passos/cronograma/catalogos/catalogo-das-consequencias-de-indeferimento.service';
import { CatalogoDasOpcoesDoRecurso } from '../../wizard/passos/cronograma/catalogos/catalogo-das-opcoes-do-recurso.service';
import { recarregarAsQueFalharam } from '../../wizard/passos/cronograma/catalogos/recarregar-as-que-falharam';
import { CatalogoDeMotivos } from '../../wizard/passos/cronograma/catalogos/catalogo-de-motivos.service';
import { RetificacaoEmEdicao } from '../retificacao-em-edicao';
import type { RecusaOrdenada } from '../../wizard/shared/recusas/ordem-das-recusas';
import { ParteDeBancasDaRetificacaoComponent } from './parte-de-bancas-da-retificacao.component';
import type { DiferencaDasBancas } from './diferencas-das-bancas';

@Component({
  selector: 'sel-bancas-da-retificacao',
  imports: [FalhaDeLeituraComponent, ParteDeBancasDaRetificacaoComponent],
  providers: [
    CatalogoDasConsequenciasDeIndeferimento,
    CatalogoDasOpcoesDoRecurso,
    CatalogoDeMotivos,
    fornecerVocabularioDeTiposDeDecisao(),
    fornecerSubclassificacoesDosMotivos(),
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section aria-labelledby="retificacao-bancas-titulo">
      <div role="status" aria-live="polite">
        @if (recusasPorBanca().size) {
          Há recusas nas bancas.
        }
      </div>
      <h2 tabindex="-1" id="retificacao-bancas-titulo" class="form-section__title">
        Bancas e recurso
      </h2>
      <button
        type="button"
        class="btn btn--secondary btn--quebrar-linha"
        [attr.aria-expanded]="aberta()"
        aria-controls="retificacao-bancas-conteudo"
        (click)="alternar()"
      >
        {{ aberta() ? 'Fechar bancas e recurso' : 'Editar bancas e recurso' }}
      </button>
      <div id="retificacao-bancas-conteudo" [hidden]="!aberta()">
        @if (aberta() || (iniciou && edicao.entradasInvalidas.temAlguma())) {
          <ui-falha-de-leitura
            titulo="Não foi possível carregar todas as opções de bancas e recurso"
            [leitura]="leituraDosCatalogos"
          />
          @for (revisao of [edicao.revisaoDaEdicao()]; track 'revisao-' + revisao) {
            @for (fase of fases(); track $index) {
              <sel-parte-de-bancas-da-retificacao
                [recusasPorBanca]="recusasPorBanca()"
                [recusasPorItem]="recusasPorItem()"
                [fase]="fase"
                [catalogo]="motivos()"
                [catalogoCarregado]="motivosCarregados()"
              />
            }
            @for (etapa of etapas(); track $index) {
              <sel-parte-de-bancas-da-retificacao
                [recusasPorBanca]="recusasPorBanca()"
                [recusasPorItem]="recusasPorItem()"
                [etapa]="etapa"
                [catalogo]="motivos()"
                [catalogoCarregado]="motivosCarregados()"
              />
            }
          }
          <ui-falha-de-leitura
            titulo="Não foi possível carregar os motivos de decisão"
            [leitura]="leituraDosMotivos"
          />
        }
      </div>
    </section>
  `,
})
export class BancasDaRetificacaoComponent {
  readonly recusasPorBanca = input<ReadonlyMap<string, readonly RecusaOrdenada[]>>(new Map());
  readonly recusasPorItem = input<ReadonlyMap<string, readonly RecusaOrdenada[]>>(new Map());
  readonly focoAutomatico = input(true);
  protected readonly edicao = inject(RetificacaoEmEdicao);
  private readonly elemento = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  private readonly bancas = inject(CatalogoDeBancas);
  private readonly consequencias = inject(CatalogoDasConsequenciasDeIndeferimento);
  private readonly recursos = inject(CatalogoDasOpcoesDoRecurso);
  private readonly catalogoDeMotivos = inject(CatalogoDeMotivos);
  private readonly tiposDeDecisao = inject(VOCABULARIO_DE_TIPOS_DE_DECISAO);
  private readonly subclassificacoes = inject(SUBCLASSIFICACOES_DOS_MOTIVOS);
  protected readonly aberta = signal(false);
  private readonly catalogos = [
    this.bancas,
    this.consequencias,
    ...this.recursos.leituras,
    this.tiposDeDecisao,
    ...this.subclassificacoes.vocabularios,
  ];
  protected readonly leituraDosCatalogos = acompanharLeitura({
    falha: computed(
      () => this.catalogos.find((catalogo) => catalogo.erro() !== null)?.erro() ?? null,
    ),
    pendente: computed(() => this.catalogos.some((catalogo) => catalogo.carregando())),
    recarregar: () => recarregarAsQueFalharam(this.catalogos),
    destino: () => this.tituloDaParte(),
  });
  protected readonly leituraDosMotivos = acompanharLeitura({
    falha: this.catalogoDeMotivos.erro,
    pendente: this.catalogoDeMotivos.carregando,
    recarregar: () => this.catalogoDeMotivos.recarregar(),
    destino: () => this.tituloDaParte(),
  });
  protected readonly motivos = this.catalogoDeMotivos.motivos;
  protected readonly motivosCarregados = computed(
    () => !this.catalogoDeMotivos.carregando() && this.catalogoDeMotivos.erro() === null,
  );
  protected readonly fases = computed(() => this.edicao.documento()?.cronograma?.fases ?? []);
  protected readonly etapas = computed(() => this.edicao.documento()?.etapas ?? []);

  protected iniciou = false;

  focarEntrada(id: string): void {
    if (!this.aberta()) this.alternar();
    afterNextRender(() => this.elemento.nativeElement.ownerDocument.getElementById(id)?.focus(), {
      injector: this.injector,
    });
  }

  focarDiferenca(diferenca: DiferencaDasBancas): void {
    if (this.focarCampoDaConferencia(diferenca)) return;
    if (!this.aberta()) this.alternar();
    afterNextRender(() => this.focarDestino(diferenca), { injector: this.injector });
  }

  private focarCampoDaConferencia(diferenca: DiferencaDasBancas): boolean {
    const identificador = identificadorDaConferencia(diferenca, this.edicao.documento());
    if (!identificador) return false;
    const destino = this.elemento.nativeElement.ownerDocument.getElementById(identificador);
    destino?.focus();
    destino?.scrollIntoView({ block: 'nearest' });
    return true;
  }

  private focarDestino(diferenca: DiferencaDasBancas): void {
    const base = `retificacao-${diferenca.parte.tipo}-${diferenca.parte.chave}`;
    const documento = this.elemento.nativeElement.ownerDocument;
    const secao = documento.getElementById(`${base}-titulo`)?.parentElement;
    const destino = this.controleDaDiferenca(diferenca, base, secao);
    destino?.focus();
    destino?.scrollIntoView({ block: 'nearest' });
  }

  private controleDaDiferenca(
    diferenca: DiferencaDasBancas,
    base: string,
    secao?: HTMLElement | null,
  ): HTMLElement | null {
    const controleNovo =
      this.controleDoItem(diferenca, base) ?? this.controleDosCamposNovos(diferenca, base);
    if (controleNovo) return controleNovo;
    if (diferenca.estado === 'recurso') return controleDoRecurso(diferenca, secao);
    const sufixo =
      diferenca.banca && diferenca.estado !== 'retirada'
        ? `tipo-${diferenca.banca.chave}`
        : 'bancas-tipo';
    return this.elemento.nativeElement.ownerDocument.getElementById(`${base}-${sufixo}`);
  }

  private controleDoItem(diferenca: DiferencaDasBancas, base: string): HTMLElement | null {
    if (!diferenca.estado.startsWith('item') && diferenca.estado !== 'ordemDosItens') return null;
    const prefixo = `${base}-itens-${diferenca.banca?.chave}`;
    const sufixo =
      diferenca.itemChave && diferenca.estado !== 'itemRetirado'
        ? `texto-${diferenca.itemChave}`
        : 'novo';
    return this.elemento.nativeElement.ownerDocument.getElementById(`${prefixo}-${sufixo}`);
  }

  private controleDosCamposNovos(diferenca: DiferencaDasBancas, base: string): HTMLElement | null {
    const sufixo = sufixoDosCamposNovos(diferenca);
    return sufixo
      ? this.elemento.nativeElement.ownerDocument.getElementById(`${base}-${sufixo}`)
      : null;
  }

  constructor() {
    effect(() => {
      const recusas = this.recusasPorBanca();
      if (!recusas.size) return;
      this.aberta.set(true);
      if (!this.iniciou) {
        this.iniciou = true;
        untracked(() => this.carregarCatalogos());
      }
      if (this.focoAutomatico())
        afterNextRender(() => this.focarPrimeiraRecusa(recusas), { injector: this.injector });
    });
  }

  private focarPrimeiraRecusa(recusas: ReadonlyMap<string, readonly RecusaOrdenada[]>): void {
    const primeira = [...recusas]
      .flatMap(([chave, itens]) => itens.map((recusa) => ({ chave, recusa })))
      .sort((a, b) => a.recusa.ordem - b.recusa.ordem)[0];
    if (!primeira) return;
    const campos = this.elemento.nativeElement.querySelectorAll<HTMLElement>('select[id]');
    const tipo = [...campos].find((campo) => campo.id.endsWith(`-tipo-${primeira.chave}`));
    const grupo = tipo?.closest<HTMLElement>('[role="group"]');
    if (!grupo) return;
    const controle =
      grupo.querySelector<HTMLElement>(seletorDaRecusa(destinoDaRecusa(primeira.recusa.campo))) ??
      grupo.querySelector<HTMLElement>('select[id$="-modo"][aria-invalid="true"]') ??
      grupo;
    controle.focus();
  }

  protected alternar(): void {
    this.aberta.update((aberta) => !aberta);
    if (this.aberta() && !this.iniciou) {
      this.iniciou = true;
      this.carregarCatalogos();
    }
  }

  private carregarCatalogos(): void {
    this.bancas.carregar();
    this.consequencias.carregar();
    this.recursos.carregar();
    this.tiposDeDecisao.carregar();
    this.subclassificacoes.carregar();
    this.catalogoDeMotivos.carregar();
  }

  private tituloDaParte(): HTMLElement | null {
    return this.elemento.nativeElement.querySelector<HTMLElement>('#retificacao-bancas-titulo');
  }
}

function controleDoRecurso(
  diferenca: DiferencaDasBancas,
  secao?: HTMLElement | null,
): HTMLElement | null {
  const recursos = secao?.querySelectorAll('sel-parametros-do-recurso');
  return recursos?.[diferenca.posicaoDoRecurso ?? 0]?.querySelector('input, select') ?? null;
}

function sufixoDosCamposNovos(diferenca: DiferencaDasBancas): string {
  const sessao = sufixoDaSessao(diferenca);
  if (sessao) return sessao;
  if (diferenca.estado === 'publicacao') return `responsavel-${diferenca.posicaoDoRecurso ?? 0}`;
  if (diferenca.estado === 'divisao') return 'divisao';
  if (diferenca.estado === 'motivo') return 'motivos-titulo';
  if (
    diferenca.estado !== 'recurso' ||
    !diferenca.campos.some((campo) => campo.campo === 'formaDeAberturaDoRecurso')
  )
    return '';
  return diferenca.parte.tipo === 'fase'
    ? 'abertura'
    : `abertura-${diferenca.posicaoDoRecurso ?? 0}`;
}

function sufixoDaSessao(diferenca: DiferencaDasBancas): string {
  if (diferenca.banca && diferenca.estado === 'alterada') {
    const campo = diferenca.campos[0]?.campo;
    if (campo === 'formaDaSessao') return `sessao-${diferenca.banca.chave}-indefinida`;
    if (campo === 'dataDeLiberacao') return `sessao-${diferenca.banca.chave}-liberacao`;
  }
  return '';
}

function identificadorDaConferencia(
  diferenca: DiferencaDasBancas,
  documento: ReturnType<RetificacaoEmEdicao['documento']>,
): string {
  const partes = diferenca.parte.tipo === 'fase' ? documento?.cronograma?.fases : documento?.etapas;
  const posicao = partes?.findIndex((parte) => parte.chave === diferenca.parte.chave) ?? -1;
  if (diferenca.estado === 'origem') return `origem-conferencia-${posicao}-selecao`;
  if (diferenca.estado === 'vinculo') return `pre-analise-${diferenca.parte.tipo}-${posicao}`;
  if (diferenca.estado === 'formulario')
    return `formulario-pre-analise-${diferenca.posicaoDoFormulario}`;
  return '';
}

function seletorDaRecusa(destino: DestinoDoCampoDaBanca): string {
  if (destino === 'tipo') return 'select[id*="-tipo-"]';
  if (destino === 'banca') return 'sel-recusas-do-campo[data-chave-da-banca]';
  if (destino === 'forma') return 'input[type="radio"][name$="-forma"]:checked';
  if (destino === 'liberacao') return 'input[id$="-liberacao"]';
  if (destino === 'composicao' || destino === 'modalidades')
    return `[data-recusa-composicao="${destino}"]`;
  if (destino === 'limite') return 'input[id$="-limite"]';
  if (destino === 'atribuicao') return 'select[id$="-atribuicao"]';
  if (destino === 'consequencia') return 'sel-consequencia-da-ausencia select';
  return `[id$="-${destino.slice('deliberacao-'.length)}"]`;
}
