import { camposNaParte, type CamposEditadosDoFormulario } from './modelo/campos-editados';
import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { idsDeDescricao } from '@uniplus/shared-utils';
import { type DadoEscolhivel } from '../editor-de-condicoes/condicoes/dados-escolhiveis';
import { GrupoDeOpcoesComponent } from './grupo-de-opcoes';
import {
  fontesComAsGravadas,
  ufsComAGravada,
  type CampoCitavel,
} from './modelo/campos-da-restricao';
import { problemaDaRestricao } from './modelo/problemas-da-restricao';
import {
  recusasDaRestricao,
  recusasDoGrupoDeOpcoes,
  type RecusaDaRestricao,
} from './modelo/recusas';
import {
  RESTRICAO_FAIXA_DE_DATA,
  RESTRICAO_FAIXA_NUMERICA,
  RESTRICAO_MUNICIPIOS_DA_UF,
  RESTRICAO_OPCOES_DAS_RESPOSTAS,
  RESTRICAO_OPCOES_PERMITIDAS,
  RESTRICAO_TAMANHO_TEXTO,
  entradaDeOpcoesNova,
  restricaoNova,
  restricoesParaAcrescentar,
} from './modelo/restricoes-de-valor';
import {
  type ItemDoFormulario,
  type OpcoesCondicionadas,
  type RestricaoDeValor,
} from './modelo/tipos';
import {
  rotuloDoTipoDeRestricao,
  SEM_TIPOS_DE_RESTRICAO,
  tiposOferecidosAoCampo,
  type TiposDeRestricaoDoEditor,
} from './modelo/tipos-de-restricao';
import { ErrosDaRestricaoComponent } from './restricoes/erros-da-restricao';
import { FaixaDeDatasComponent, type MudancaDeLimiteDeData } from './restricoes/faixa-de-datas';
import { FaixaDeLimitesComponent, type MudancaDeLimite } from './restricoes/faixa-de-limites';

/**
 * As restrições sobre a resposta de um campo: a faixa do número, a faixa de datas — cada limite uma
 * data fixa ou o dia do envio deslocado em anos e dias —, o tamanho do texto, as opções
 * permitidas da seleção — em grupos, cada um com a condição sobre respostas anteriores em que vale
 * —, as opções formadas pelas respostas a campos anteriores e a UF de onde vêm os municípios. Cada
 * restrição diz o que falta para ser gravada, como a API conferiria, e mostra a recusa que a aponta.
 */
@Component({
  selector: 'insc-restricoes-do-campo',
  standalone: true,
  imports: [
    GrupoDeOpcoesComponent,
    FaixaDeLimitesComponent,
    FaixaDeDatasComponent,
    ErrosDaRestricaoComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './restricoes-do-campo.html',
})
export class RestricoesDoCampoComponent {
  readonly item = input.required<ItemDoFormulario>();
  /** Os valores do domínio do próprio dado, quando conhecidos: os que as opções permitidas marcam. */
  readonly valoresConhecidos = input<readonly string[]>([]);
  /** Os dados que a condição de um grupo de opções pode citar: os anteriores ao campo. */
  readonly dados = input<readonly DadoEscolhivel[]>([]);
  /** Os campos anteriores de onde as opções podem vir: os de opções que cabem nas do campo. */
  readonly fontesDeOpcoes = input<readonly CampoCitavel[]>([]);
  /** As recusas da API que apontam uma restrição do campo, ou um grupo de opções dela. */
  readonly recusas = input<readonly RecusaDaRestricao[]>([]);
  /** Os campos de UF anteriores, de onde o município pode tirar a lista. */
  readonly ufs = input<readonly CampoCitavel[]>([]);
  /** Os tipos de restrição que a API oferece por tipo de campo: de onde saem a lista e os nomes. */
  readonly tiposDeRestricao = input<TiposDeRestricaoDoEditor>(SEM_TIPOS_DE_RESTRICAO);
  readonly idBase = input.required<string>();
  readonly disabled = input<boolean>(false);

  readonly camposEditados = output<CamposEditadosDoFormulario>();
  readonly restricoesChange = output<readonly RestricaoDeValor[] | null>();

  protected readonly faixa = RESTRICAO_FAIXA_NUMERICA;
  protected readonly faixaDeData = RESTRICAO_FAIXA_DE_DATA;
  protected readonly tamanho = RESTRICAO_TAMANHO_TEXTO;
  protected readonly opcoes = RESTRICAO_OPCOES_PERMITIDAS;
  protected readonly dasRespostas = RESTRICAO_OPCOES_DAS_RESPOSTAS;
  protected readonly municipios = RESTRICAO_MUNICIPIOS_DA_UF;
  protected readonly problema = problemaDaRestricao;

  protected readonly escolhida = signal('');
  protected readonly restricoes = computed(() => this.item().regras.restricoes ?? []);
  protected readonly nome = computed(
    () => this.item().apresentacao.rotulo.trim() || this.item().dadoCodigo,
  );
  protected readonly paraAcrescentar = computed(() =>
    restricoesParaAcrescentar(
      this.item(),
      tiposOferecidosAoCampo(this.tiposDeRestricao(), this.item().apresentacao.tipoDeCampo),
      {
        temValoresConhecidos: this.valoresConhecidos().length > 0,
        temFontesDeOpcoes: this.fontesDeOpcoes().length > 0,
      },
    ),
  );
  private readonly oferecida = computed(
    () => this.paraAcrescentar().find((opcao) => opcao.codigo === this.escolhida()) ?? null,
  );
  protected readonly escolha = computed(() => this.oferecida()?.codigo ?? '');

  /** O prefixo dos ids da restrição: um por tipo, já que o campo tem no máximo uma de cada. */
  protected idDe(restricao: RestricaoDeValor): string {
    return `${this.idBase()}-${restricao.tipo}`;
  }

  private situacaoDoTipo(tipo: string) {
    return rotuloDoTipoDeRestricao(
      this.tiposDeRestricao(),
      this.item().apresentacao.tipoDeCampo,
      tipo,
    );
  }

  protected rotuloDoTipo(tipo: string, indice: number): string {
    const resultado = this.situacaoDoTipo(tipo);
    if (resultado.estado === 'encontrado') return resultado.rotulo;
    return resultado.estado === 'ausente'
      ? 'Restrição fora da lista atual de tipos'
      : `Restrição ${indice + 1}`;
  }

  protected foraDaLista(tipo: string): boolean {
    return this.situacaoDoTipo(tipo).estado === 'ausente';
  }

  protected orientaRetirada(restricao: RestricaoDeValor): boolean {
    return restricao.tipo !== this.municipios && this.foraDaLista(restricao.tipo);
  }

  protected textoDeRemocao(tipo: string, indice: number): string {
    const resultado = this.situacaoDoTipo(tipo);
    if (resultado.estado === 'carregando' || resultado.estado === 'falha')
      return `Remover a restrição ${indice + 1}`;
    return `Remover a restrição “${this.rotuloDoTipo(tipo, indice)}”`;
  }

  protected valorDe(evento: Event): string {
    return (evento.target as HTMLInputElement | HTMLSelectElement).value;
  }

  protected recusasDaRestricao(restricao: RestricaoDeValor): readonly string[] {
    return recusasDaRestricao(this.recusas(), restricao.tipo);
  }

  protected recusasDoGrupo(grupo: OpcoesCondicionadas): readonly string[] {
    return recusasDoGrupoDeOpcoes(this.recusas(), grupo);
  }

  protected descricaoDa(restricao: RestricaoDeValor): string | null {
    return idsDeDescricao(
      this.orientaRetirada(restricao) ? `${this.idDe(restricao)}-fora-da-lista` : null,
      this.problema(restricao) === null ? null : `${this.idDe(restricao)}-erro`,
      this.recusasDaRestricao(restricao).length > 0 ? `${this.idDe(restricao)}-recusas` : null,
    );
  }

  protected fontesDaRestricao(restricao: RestricaoDeValor): readonly CampoCitavel[] {
    const nomeDe = (codigo: string) => this.dados().find((dado) => dado.codigo === codigo)?.nome;
    return fontesComAsGravadas(this.fontesDeOpcoes(), restricao.dados ?? [], nomeDe);
  }

  protected ufsDaRestricao(restricao: RestricaoDeValor): readonly CampoCitavel[] {
    return ufsComAGravada(this.ufs(), (restricao.dados ?? [])[0]);
  }

  protected trocarLimite(indice: number, mudanca: MudancaDeLimite): void {
    this.trocar(indice, { [mudanca.limite]: mudanca.valor });
  }

  protected trocarLimiteDeData(indice: number, mudanca: MudancaDeLimiteDeData): void {
    this.trocar(indice, { [mudanca.limite]: mudanca.valor });
  }

  protected registrarEntrada(
    indice: number,
    grupo: number,
    campos: CamposEditadosDoFormulario,
  ): void {
    const prefixo = ['regras', 'restricoes', String(indice), 'entradas', String(grupo)];
    this.camposEditados.emit(camposNaParte(prefixo, campos));
  }

  protected trocarEntrada(indice: number, grupo: number, entrada: OpcoesCondicionadas): void {
    this.trocar(indice, {
      entradas: this.entradasDe(indice).map((atual, posicao) =>
        posicao === grupo ? entrada : atual,
      ),
    });
  }

  protected acrescentarEntrada(indice: number): void {
    this.trocar(indice, { entradas: [...this.entradasDe(indice), entradaDeOpcoesNova()] });
  }

  protected removerEntrada(indice: number, grupo: number): void {
    this.trocar(indice, {
      entradas: this.entradasDe(indice).filter((_, posicao) => posicao !== grupo),
    });
  }

  protected alternarFonte(indice: number, codigo: string): void {
    const atual = this.restricoes()[indice]?.dados ?? [];
    this.trocar(indice, {
      dados: atual.includes(codigo) ? atual.filter((dado) => dado !== codigo) : [...atual, codigo],
    });
  }

  protected trocarUf(indice: number, evento: Event): void {
    const uf = this.valorDe(evento);
    this.trocar(indice, { dados: uf === '' ? [] : [uf] });
  }

  protected acrescentar(): void {
    const oferecida = this.oferecida();
    if (oferecida === null) return;
    this.escolhida.set('');
    this.restricoesChange.emit([...this.restricoes(), restricaoNova(oferecida.codigo)]);
  }

  protected remover(indice: number): void {
    const restantes = this.restricoes().filter((_, posicao) => posicao !== indice);
    this.restricoesChange.emit(restantes.length === 0 ? null : restantes);
  }

  private entradasDe(indice: number): readonly OpcoesCondicionadas[] {
    return this.restricoes()[indice]?.entradas ?? [];
  }

  private trocar(indice: number, mudanca: Partial<RestricaoDeValor>): void {
    this.restricoesChange.emit(
      this.restricoes().map((restricao, posicao) =>
        posicao === indice ? { ...restricao, ...mudanca } : restricao,
      ),
    );
  }
}
