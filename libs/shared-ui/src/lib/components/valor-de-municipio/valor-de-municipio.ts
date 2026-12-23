import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  Injectable,
  InjectionToken,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ProblemI18nService, type ApiResult } from '@uniplus/shared-core/http';
import { idsDeDescricao } from '@uniplus/shared-utils';
import { Subject, of, switchMap, timer, type Observable } from 'rxjs';

import { FalhaDeLeituraDoCampoComponent } from '../alerta-nova-tentativa/falha-de-leitura-do-campo';
import { acompanharLeitura } from '../alerta-nova-tentativa/leitura-acompanhada';
import {
  ComboboxComponent,
  type UiComboboxGroup,
  type UiComboboxOption,
} from '../combobox/combobox';
import { confirmaComposicao } from '../teclado/confirma-composicao';

/** Um município achado pela busca. É estrutural: o resumo de cidade do Geo satisfaz esta forma. */
export interface MunicipioEncontrado {
  readonly codigoIbge: string;
  readonly nome: string;
  readonly uf: string;
}

/** Busca os municípios cujo nome casa com o termo; com a UF, só os dela. */
export type BuscaDeMunicipios = (
  termo: string,
  uf?: string,
) => Observable<ApiResult<readonly MunicipioEncontrado[]>>;

/**
 * A busca de municípios que o editor de condições usa para declarar condição sobre dado de
 * município. A biblioteca de componentes não fala com a API: quem hospeda o editor provê a busca.
 * Sem ela, o editor não oferece dado de município, porque não teria como escolher o valor.
 */
export const BUSCA_DE_MUNICIPIOS = new InjectionToken<BuscaDeMunicipios>('BUSCA_DE_MUNICIPIOS');

/** Lê um município pelo código IBGE, com o nome e a UF. */
export type LeituraDeMunicipio = (codigoIbge: string) => Observable<ApiResult<MunicipioEncontrado>>;

/**
 * A leitura de município por código que o formulário usa para dar nome ao código do rascunho. Quem
 * hospeda o formulário a provê; sem ela, o código sem nome gravado fica sem nome.
 */
export const LEITURA_DE_MUNICIPIO_POR_CODIGO = new InjectionToken<LeituraDeMunicipio>(
  'LEITURA_DE_MUNICIPIO_POR_CODIGO',
);

/** O texto de um município cujo nome não está disponível: nunca o código sozinho como se fosse o nome. */
export function nomeDoMunicipioNaoCarregado(codigoIbge: string): string {
  return `Nome do município não carregado (código IBGE ${codigoIbge})`;
}

/** O termo mais curto que vale buscar: com menos, a busca alcançaria centenas de nomes. */
const TERMO_MINIMO = 3;
/** A espera depois da última tecla, para não buscar a cada letra. */
export const ESPERA_DA_DIGITACAO_MS = 300;

/**
 * O nome de cada município já escolhido nesta sessão, pelo código IBGE. A condição grava só o
 * código; o nome vem da busca que o achou, e é guardado fora do controle porque a linha da
 * condição é recriada quando outra condição sai da lista.
 */
@Injectable({ providedIn: 'root' })
export class NomesDeMunicipios {
  private readonly municipios = signal<ReadonlyMap<string, MunicipioEncontrado>>(new Map());
  private readonly lidos = new Set<string>();

  lembrar(municipios: readonly MunicipioEncontrado[]): void {
    this.municipios.update(
      (atual) => new Map([...atual, ...municipios.map((m) => [m.codigoIbge, m] as const)]),
    );
  }

  /** O município que a busca achou nesta sessão, com o nome e a UF; nulo quando não passou por ela. */
  municipio(codigoIbge: string): MunicipioEncontrado | null {
    return this.municipios().get(codigoIbge) ?? null;
  }

  /** O nome do município com a UF, ou o texto de nome não carregado quando ele ainda não se conhece. */
  rotulo(codigoIbge: string): string {
    const municipio = this.municipio(codigoIbge);
    return municipio
      ? nomeComUf(municipio.nome, municipio.uf)
      : nomeDoMunicipioNaoCarregado(codigoIbge);
  }

  /**
   * Dá nome aos códigos que a sessão ainda não conhece, lendo cada código uma só vez. A leitura que
   * falha libera o código para uma nova tentativa.
   */
  carregar(codigos: Iterable<string>, ler: LeituraDeMunicipio): void {
    for (const codigo of new Set(codigos)) {
      if (this.municipio(codigo) !== null || this.lidos.has(codigo)) continue;
      this.lidos.add(codigo);
      ler(codigo).subscribe((resultado) => {
        // Uma busca que passou pelo código enquanto a leitura corria tem a palavra final.
        if (resultado.ok && this.municipio(codigo) === null) this.lembrar([resultado.data]);
        else if (!resultado.ok) this.lidos.delete(codigo);
      });
    }
  }
}

/** O nome do município com a UF, "Salvador (BA)". */
export function nomeComUf(nome: string, uf: string): string {
  return `${nome} (${uf})`;
}

/**
 * O valor de uma condição sobre dado de município: um município, ou vários na comparação com
 * lista, escolhidos pela busca no Geo e gravados pelo código IBGE, que é o que a API confere.
 *
 * A lista de municípios do país é grande demais para vir inteira, então a busca é do servidor, a
 * partir de três letras. O que já está escolhido fica no topo da lista, para ser conferido e
 * desmarcado sem buscar de novo.
 *
 * Acessibilidade: é o combobox do WAI-ARIA, rotulado pelo hospedeiro, que aponta o rótulo para `campoId`; o andamento da
 * busca é dito na região de status dele e a falha é anunciada junto ao campo.
 */
@Component({
  selector: 'ui-valor-de-municipio',
  standalone: true,
  imports: [ComboboxComponent, FalhaDeLeituraDoCampoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (multiplo()) {
      <ui-combobox
        multiplo
        buscaExterna
        [class.combobox-com-aviso]="leitura.visivel()"
        [rotulo]="rotulo()"
        placeholder="Digite o nome do município"
        [textoSemBusca]="textoSemBusca()"
        [textoSemResultado]="textoSemResultado()"
        [grupos]="grupos()"
        [values]="values()"
        [disabled]="disabled()"
        [estadoDaBusca]="estadoDaBusca()"
        [invalido]="invalido()"
        [obrigatorio]="obrigatorio()"
        [descritoPor]="descricoes()"
        [contagemVisivel]="contagemVisivel()"
        (keydown.enter)="aoApertarEnterNaBusca($event)"
        (buscaChange)="buscar($event)"
        (valuesChange)="valuesChange.emit($event)"
      />
    } @else {
      <ui-combobox
        buscaExterna
        [class.combobox-com-aviso]="leitura.visivel()"
        [rotulo]="rotulo()"
        placeholder="Digite o nome do município"
        [textoSemBusca]="textoSemBusca()"
        [textoSemResultado]="textoSemResultado()"
        [grupos]="grupos()"
        [value]="values().at(0) ?? ''"
        [disabled]="disabled()"
        [estadoDaBusca]="estadoDaBusca()"
        [invalido]="invalido()"
        [obrigatorio]="obrigatorio()"
        [descritoPor]="descricoes()"
        [contagemVisivel]="contagemVisivel()"
        (buscaChange)="buscar($event)"
        (valueChange)="valuesChange.emit([$event])"
      />
    }
    <ui-falha-de-leitura-do-campo [leitura]="leitura" />
  `,
})
export class ValorDeMunicipioComponent {
  private readonly busca = inject(BUSCA_DE_MUNICIPIOS);
  private readonly nomes = inject(NomesDeMunicipios);
  private readonly problemI18n = inject(ProblemI18nService);

  /** Como a lista se chama para quem usa leitor de tela. */
  readonly rotulo = input.required<string>();
  /** Os códigos IBGE escolhidos — um só quando a comparação não é com lista. */
  readonly values = input.required<readonly string[]>();
  readonly multiplo = input<boolean>(false);
  readonly disabled = input<boolean>(false);
  readonly invalido = input<boolean>(false);
  readonly obrigatorio = input<boolean>(false);
  readonly descritoPor = input<string | null>(null);
  /** A contagem de municípios achados aparece sob o campo; sem ela, só o leitor de tela a anuncia. */
  readonly contagemVisivel = input<boolean>(true);
  /** A UF a que a busca se limita, como no campo de município da UF respondida antes. */
  readonly uf = input<string | null>(null);
  /** O nome gravado de um código escolhido, que vale no lugar do nome da busca. */
  readonly rotulosGravados = input<Readonly<Record<string, string>>>({});

  readonly valuesChange = output<readonly string[]>();

  private readonly campo = viewChild(ComboboxComponent);
  private readonly aviso = viewChild(FalhaDeLeituraDoCampoComponent);
  /** O id do campo de busca, para o rótulo do hospedeiro apontar para ele. */
  readonly campoId = computed(() => this.campo()?.campoId ?? null);

  private readonly termos = new Subject<string>();
  private readonly termo = signal('');
  private readonly buscando = signal(false);
  private readonly falha = signal<string | null>(null);
  private readonly encontrados = signal<readonly MunicipioEncontrado[]>([]);
  protected readonly leitura = acompanharLeitura({
    falha: this.falha,
    pendente: this.buscando,
    recarregar: () => this.buscar(this.termo()),
    destino: () => this.campo()?.abrirComTermo(this.termo()),
    assunto: 'municípios',
  });
  protected readonly descricoes = computed(() => {
    const ids = (this.descritoPor() ?? '').trim().split(/\s+/).filter(Boolean);
    const avisoId = this.leitura.visivel() ? this.aviso()?.id : undefined;
    if (avisoId) ids.push(avisoId);
    return idsDeDescricao(...new Set(ids));
  });

  constructor() {
    this.buscarAoMudarOTermo();
    this.refazerABuscaAoTrocarAUf();
  }

  private buscarAoMudarOTermo(): void {
    // switchMap direto sobre o termo: o termo novo cancela a busca em voo, e a resposta de um termo
    // já trocado nunca chega a substituir a do atual.
    this.termos
      .pipe(
        switchMap((termo) => this.buscaDoTermo(termo)),
        takeUntilDestroyed(inject(DestroyRef)),
      )
      .subscribe((resultado) => this.mostrar(resultado));
  }

  private refazerABuscaAoTrocarAUf(): void {
    // Trocar a UF refaz a busca do termo na UF nova: os municípios achados na anterior não ficam
    // escolhíveis.
    effect(() => {
      this.uf();
      untracked(() => this.buscar(this.termo()));
    });
  }

  private buscaDoTermo(
    termo: string,
  ): Observable<ApiResult<readonly MunicipioEncontrado[]> | null> {
    if (termo.length < TERMO_MINIMO) return of(null);
    const uf = this.uf();
    return timer(ESPERA_DA_DIGITACAO_MS).pipe(
      switchMap(() => (uf ? this.busca(termo, uf) : this.busca(termo))),
    );
  }

  private mostrar(resultado: ApiResult<readonly MunicipioEncontrado[]> | null): void {
    this.buscando.set(false);
    if (resultado === null) {
      this.encontrados.set([]);
    } else if (resultado.ok) {
      this.nomes.lembrar(resultado.data);
      this.encontrados.set(resultado.data);
    } else {
      this.encontrados.set([]);
      this.falha.set(
        `Não foi possível buscar os municípios. ${this.problemI18n.resolve(resultado.problem).title}`,
      );
    }
  }

  /** Só antes de haver termo: com resultados na lista, o que vale é a contagem deles. */
  protected readonly textoSemBusca = computed(() =>
    this.termo() === '' ? 'Digite o nome do município para buscar.' : '',
  );

  protected readonly textoSemResultado = computed(() => {
    if (this.falha() !== null) return '';
    if (this.termo().length < TERMO_MINIMO)
      return 'Digite ao menos três letras do nome do município.';
    if (this.buscando()) return 'Buscando municípios…';
    return 'Nenhum município com esse nome.';
  });

  /** O estado da busca enquanto ela não achou nada a escolher: os já escolhidos não contam. */
  protected readonly estadoDaBusca = computed(() =>
    this.encontrados().length === 0 ? this.textoSemResultado() : null,
  );

  protected readonly grupos = computed(() =>
    gruposDaLista(this.values(), this.encontrados(), (codigo) => this.rotuloDaOpcao(codigo)),
  );

  /** O nome gravado vale no lugar do nome que a busca achou. */
  private rotuloDaOpcao(codigo: string): string {
    return this.rotulosGravados()[codigo] ?? this.nomes.rotulo(codigo);
  }

  protected aoApertarEnterNaBusca(evento: Event): void {
    if (evento instanceof KeyboardEvent && confirmaComposicao(evento)) return;
    if (this.multiplo() && evento.target instanceof HTMLInputElement) evento.preventDefault();
  }

  protected buscar(termo: string): void {
    const limpo = termo.trim();
    this.termo.set(limpo);
    this.falha.set(null);
    this.buscando.set(limpo.length >= TERMO_MINIMO);
    // O resultado do termo anterior sai ao começar a busca nova: numa conexão lenta, ele seguiria
    // escolhível enquanto o operador já procura outro município.
    this.encontrados.set([]);
    this.termos.next(limpo);
  }
}

/** Os escolhidos ficam no topo, para serem conferidos e desmarcados; os achados vêm depois, sem repeti-los. */
function gruposDaLista(
  escolhidos: readonly string[],
  encontrados: readonly MunicipioEncontrado[],
  rotulo: (codigo: string) => string,
): readonly UiComboboxGroup[] {
  const opcao = (codigo: string): UiComboboxOption => ({ value: codigo, label: rotulo(codigo) });
  const achados = encontrados
    .filter((municipio) => !escolhidos.includes(municipio.codigoIbge))
    .map((municipio) => opcao(municipio.codigoIbge));
  return [
    ...grupoComOpcoes(escolhidos.length > 1 ? 'Escolhidos' : 'Escolhido', escolhidos.map(opcao)),
    ...grupoComOpcoes('Encontrados', achados),
  ];
}

/** O grupo sem opção não aparece. */
function grupoComOpcoes(
  rotulo: string,
  opcoes: readonly UiComboboxOption[],
): readonly UiComboboxGroup[] {
  return opcoes.length > 0 ? [{ label: rotulo, options: opcoes }] : [];
}
