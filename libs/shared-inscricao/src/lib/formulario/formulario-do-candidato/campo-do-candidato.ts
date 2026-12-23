import { FORMATO_TELEFONE } from '../codigos-do-contrato';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  input,
  linkedSignal,
  output,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { digitosDoTelefone, formatarTelefone, idsDeDescricao } from '@uniplus/shared-utils';

import { DadoRevelavelComponent } from '@uniplus/shared-ui/components';
import { ValorDeMunicipioComponent } from '@uniplus/shared-ui/components';
import { EnderecoGeoComponent } from '@uniplus/shared-ui/components';
import type { EnderecoEstruturado } from '@uniplus/shared-ui/components';
import { pedeConfirmacao } from './confirmacao-do-campo';
import { enderecoDa, respostaDoEndereco } from './endereco-do-campo';
import { problemasDoCampo } from './problemas-do-campo';
import { entradaDoCampo, numeroNaoReconhecido, respostaDoTexto, textoDa } from './texto-do-campo';
import { type CampoNoPasso } from './passos-do-formulario';
import { type ControleDoCampo, controleDoTipo } from './controle-do-campo';
import { dadoDaUf } from './regras-do-campo';
import { limitesDaFaixaDeData, textoDosLimitesDeData } from './mensagens-das-restricoes';
import { opcoesDoCampo, semValoresConhecidos, type OpcaoDoCampo } from './opcoes-do-campo';
import { type ProblemaDaConfirmacao } from './pendencias-do-passo';
import { type RespostaFixa } from './formulario-do-candidato.model';
import { codigosDa, estaVazia } from './interpretador/logica';
import type { ValorJson } from './interpretador/regras-do-formulario';
import { problemasDasEscolhas } from './validacao-das-escolhas';

/**
 * Um campo do formulário como o candidato o vê: o controle pelo tipo de renderização, a ajuda, a
 * marca de obrigatório e, ao lado dele, a mensagem de cada regra que a resposta viola e do
 * impedimento. Não decide regra nenhuma: tudo vem da avaliação que o interpretador fez das regras.
 */
@Component({
  selector: 'insc-campo-do-candidato',
  standalone: true,
  imports: [
    DadoRevelavelComponent,
    ValorDeMunicipioComponent,
    EnderecoGeoComponent,
    ReactiveFormsModule,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'field',
    '[attr.tabindex]': 'nomeSocialFixo() ? -1 : null',
    '[attr.role]': "nomeSocialFixo() ? 'group' : null",
    '[attr.aria-labelledby]': "nomeSocialFixo() ? id() + '-rotulo' : null",
    '[attr.aria-describedby]': 'nomeSocialFixo() ? idsDeDescricao(descritoPor(), id()) : null',
  },
  templateUrl: './campo-do-candidato.html',
})
export class CampoDoCandidatoComponent {
  protected readonly idsDeDescricao = idsDeDescricao;
  readonly noPasso = input.required<CampoNoPasso>();
  readonly resposta = input<ValorJson | undefined>(undefined);
  /** A resposta à UF de que o campo de município depende. */
  readonly respostaDaUf = input<ValorJson | undefined>(undefined);
  /** O id do controle, único na tela. */
  readonly id = input.required<string>();
  /** A seção foi dada como concluída: o obrigatório sem resposta passa a mostrar a pendência. */
  readonly mostrarPendencia = input<boolean>(false);
  /** O nome gravado do município respondido, com a UF; nulo sem nome gravado ou com outro código. */
  readonly rotuloGravado = input<string | null>(null);
  /** A resposta que o candidato não altera; o campo só a mostra. */
  readonly fixa = input<RespostaFixa | null>(null);
  /** A recusa do servidor a esta resposta, até o candidato mudá-la. */
  readonly erroDoServidor = input<string | null>(null);
  readonly erroBairro = input<string | null>(null);
  readonly erroLogradouro = input<string | null>(null);
  /** O dia do envio, `AAAA-MM-DD`, contra o qual contam os limites de data; nulo quando não se sabe. */
  readonly diaDoEnvio = input<string | null>(null);
  /** Os ids dos textos, na tela de quem hospeda, que também descrevem o campo. */
  readonly descricaoDeQuemHospeda = input<string | null>(null);

  /** O que o candidato digitou na confirmação, quando o campo a pede; quem hospeda a guarda. */
  readonly confirmacao = input<string>('');
  /** O que há de errado na confirmação, segundo quem hospeda; nulo quando está certa ou não é exigida. */
  readonly problemaDaConfirmacao = input<ProblemaDaConfirmacao | null>(null);

  readonly respondida = output<ValorJson | undefined>();
  /**
   * O que está no campo ainda não forma resposta, como um número não reconhecido ou um CEP por
   * resolver: a resposta vem indefinida sem que a pessoa a tenha apagado.
   */
  readonly incompleta = output<boolean>();
  readonly confirmada = output<string>();

  protected readonly campo = computed(() => this.noPasso().campo);
  protected readonly nomeSocialFixo = computed(
    () => this.fixa() !== null && this.campo().dadoCodigo === 'NOME_SOCIAL',
  );
  protected readonly ajudaDaOpcaoSim = computed(() => {
    const ajuda = this.campo().ajudaDaOpcaoSim;
    return ajuda?.trim() ? ajuda : null;
  });
  protected readonly apresentacao = computed(() => this.campo().apresentacao);
  protected readonly obrigatorio = computed(
    () => this.noPasso().avaliado.regras.obrigatorio === 'VERDADEIRO',
  );
  protected readonly opcoes = computed(() =>
    opcoesDoCampo(this.campo(), this.noPasso().avaliado, codigosDa(this.resposta()) ?? []),
  );
  protected readonly multipla = computed(
    () => this.apresentacao().tipoDeCampo.codigo === 'ESCOLHA_MULTIPLA',
  );
  protected readonly vazia = computed(() => estaVazia(this.resposta()));
  /** O telefone vai à API só com os dígitos e aparece com a máscara (formato do catálogo). */
  private readonly deTelefone = computed(() => this.campo().formato?.codigo === FORMATO_TELEFONE);
  protected readonly entrada = computed(() =>
    entradaDoCampo(this.campo().formato?.codigo, this.controle()),
  );

  /**
   * A escolha que não tem valores no campo nem opções limitadas pelas regras: só resta escrever o
   * código. A que as regras limitam continua escolha, mesmo quando nenhuma opção vale no momento.
   */
  private readonly semValoresConhecidos = computed(() =>
    semValoresConhecidos(this.campo(), this.noPasso().avaliado),
  );

  protected readonly dicaDasEscolhas = computed(() => {
    const minimo = this.campo().quantidadeMinimaDeEscolhas;
    const maximo = this.campo().quantidadeMaximaDeEscolhas;
    if (minimo == null && maximo == null) return null;
    const textoMinimo = minimo == null ? '' : `Mínimo de escolhas: ${minimo}. `;
    return `${textoMinimo}Máximo de escolhas: ${maximo ?? 'sem limite'}.`;
  });

  /** O controle pelo tipo de renderização; a escolha sem valores conhecidos vira entrada de código. */
  protected readonly controle = computed<ControleDoCampo>(() =>
    this.fixa()
      ? 'fixa'
      : controleDoTipo(this.apresentacao().tipoDeCampo.codigo, {
          semValoresConhecidos: this.semValoresConhecidos(),
          opcoes: this.opcoes().length,
        }),
  );

  /**
   * O que o controle de texto mostra: o que se digitou enquanto ele corresponde à resposta — o número
   * pela metade, como "1,", não vira resposta e não pode ser apagado —, ou a resposta recebida.
   */
  protected readonly texto = linkedSignal<ValorJson | undefined, string>({
    source: this.resposta,
    computation: (resposta, anterior) =>
      anterior !== undefined &&
      JSON.stringify(this.respostaDoTexto(anterior.value)) === JSON.stringify(resposta)
        ? anterior.value
        : this.textoDaResposta(resposta),
  });
  /** O número digitado que não se reconhece: não vira resposta. */
  private readonly numeroInvalido = signal(false);
  /** O endereço do campo de endereço: composto no Geo, pelo CEP ou pela cidade. */
  protected readonly endereco = new FormControl<EnderecoEstruturado | null>(null);
  protected readonly confirmando = computed(() =>
    pedeConfirmacao(this.campo(), this.fixa() !== null),
  );
  /**
   * A mensagem da confirmação. A que não confere aparece na hora; a que falta, só depois de a seção ser
   * dada como concluída, como a pendência da resposta.
   */
  protected readonly erroDaConfirmacao = computed(() => {
    switch (this.problemaDaConfirmacao()) {
      case 'diverge':
        return 'A confirmação não confere com a resposta.';
      case 'em-branco':
        return this.mostrarPendencia()
          ? `Confirme ${this.apresentacao().rotulo} digitando o mesmo valor.`
          : null;
      default:
        return null;
    }
  });

  protected readonly uf = computed(() => {
    const uf = this.respostaDaUf();
    return dadoDaUf(this.noPasso().regra) !== null && typeof uf === 'string' && uf !== ''
      ? uf
      : null;
  });
  /** O município que depende da UF respondida antes espera por ela; sem essa regra, vale qualquer um. */
  protected readonly esperaAUf = computed(
    () => dadoDaUf(this.noPasso().regra) !== null && this.uf() === null,
  );
  protected readonly municipios = computed(() =>
    typeof this.resposta() === 'string' ? [this.resposta() as string] : [],
  );
  protected readonly rotulosGravados = computed<Readonly<Record<string, string>>>(() => {
    const [codigo] = this.municipios();
    const rotulo = this.rotuloGravado();
    return codigo !== undefined && rotulo !== null ? { [codigo]: rotulo } : {};
  });

  /** Os limites da faixa de data do campo no dia do envio, quando ele a declara. */
  private readonly limitesDeData = computed(() =>
    limitesDaFaixaDeData(this.noPasso().regra, this.diaDoEnvio()),
  );
  /**
   * O que o calendário admite: os limites da faixa, e sempre um ano de quatro dígitos, que o controle
   * nativo deixaria passar.
   */
  protected readonly calendario = computed(() => ({
    minimo: this.limitesDeData()?.minimo ?? '0001-01-01',
    maximo: this.limitesDeData()?.maximo ?? '9999-12-31',
  }));
  /** A dica dos limites, que aparece antes de qualquer erro. */
  protected readonly dicaDaData = computed(() =>
    this.controle() === 'data' ? textoDosLimitesDeData(this.limitesDeData()) : null,
  );
  /**
   * O candidato saiu do campo de data depois de escrever: só então a data fora dos limites é erro, para
   * a mensagem não piscar enquanto o ano está sendo digitado.
   */
  protected readonly saiu = signal(false);

  /** O obrigatório sem resposta, com a pendência aberta, ainda deve ser respondido. */
  private readonly faltaResponder = computed(
    () =>
      this.mostrarPendencia() &&
      this.obrigatorio() &&
      this.vazia() &&
      !this.numeroInvalido() &&
      !this.fixa(),
  );

  private readonly problemasDasEscolhas = computed(() =>
    problemasDasEscolhas(
      this.campo(),
      this.noPasso().avaliado,
      this.resposta(),
      this.mostrarPendencia() && (this.obrigatorio() || !this.vazia()),
    ),
  );

  /** As mensagens ao lado do campo: pendência, número não reconhecido, regras violadas e impedimento. */
  protected readonly problemas = computed(() => [
    ...problemasDoCampo({
      noPasso: this.noPasso(),
      diaDoEnvio: this.diaDoEnvio(),
      faltaResponder: this.faltaResponder(),
      numeroInvalido: this.numeroInvalido(),
      dataConferida: this.saiu() || this.mostrarPendencia(),
      erroDoServidor: this.erroDoServidor(),
    }),
    ...this.problemasDasEscolhas(),
  ]);

  protected readonly descricaoDaConfirmacao = computed(() =>
    idsDeDescricao(
      this.descricaoDeQuemHospeda(),
      this.erroDaConfirmacao() ? `${this.id()}-confirmacao-erro` : null,
    ),
  );

  protected readonly descritoPor = computed(() =>
    idsDeDescricao(
      this.descricaoDeQuemHospeda(),
      this.apresentacao().ajuda ? `${this.id()}-ajuda` : null,
      this.controle() === 'fixa' ? `${this.id()}-fixa` : null,
      this.controle() === 'municipio' && this.esperaAUf() ? `${this.id()}-uf` : null,
      this.dicaDaData() ? `${this.id()}-faixa` : null,
      this.dicaDasEscolhas() ? `${this.id()}-escolhas` : null,
      this.problemas().length > 0 ? `${this.id()}-erro` : null,
    ),
  );

  /** A última resposta que o endereço deu, para reconhecer a que volta dela. */
  private respostaDoEnderecoDada: string | undefined;

  constructor() {
    this.acompanharAResposta();
    this.acompanharOEndereco();
  }

  /**
   * A resposta recebida chega ao endereço só quando não é a que ele mesmo deu: reescrevê-lo com ela
   * desfaria o modo sem CEP e a correção do CEP em curso.
   */
  private acompanharAResposta(): void {
    effect(() => {
      const resposta = this.resposta();
      if (JSON.stringify(resposta) !== this.respostaDoEnderecoDada) {
        this.endereco.setValue(enderecoDa(resposta), { emitEvent: false });
      }
    });
  }

  /** O endereço com o CEP digitado e ainda não resolvido não é resposta: o obrigatório segue pendente. */
  private acompanharOEndereco(): void {
    this.endereco.valueChanges.pipe(takeUntilDestroyed()).subscribe((endereco) => {
      const resposta =
        endereco === null || this.endereco.invalid ? undefined : respostaDoEndereco(endereco);
      this.respostaDoEnderecoDada = JSON.stringify(resposta);
      this.responder(resposta);
      this.incompleta.emit(this.endereco.invalid);
    });
  }

  protected rotuloDa(opcao: OpcaoDoCampo): string {
    const rotulo = opcao.descricao?.trim() || opcao.codigo;
    return opcao.foraDasOpcoes ? `${rotulo} (não vale com as respostas dadas)` : rotulo;
  }

  /** O id da orientação da opção, que descreve o controle dela. */
  protected idDaOrientacao(codigo: string): string {
    return `${this.id()}-${codigo}-orientacao`;
  }

  protected descricaoDaOpcao(codigo: string, orientacao: string | null | undefined): string | null {
    return idsDeDescricao(this.descritoPor(), orientacao ? this.idDaOrientacao(codigo) : null);
  }

  protected escolhido(codigo: string): boolean {
    const resposta = this.resposta();
    return Array.isArray(resposta) ? resposta.includes(codigo) : resposta === codigo;
  }

  protected valorDe(evento: Event): string {
    return (evento.target as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement).value;
  }

  protected escolher(codigo: string, evento: Event): void {
    if (!this.multipla()) {
      this.responder(codigo);
      return;
    }
    const marcado = (evento.target as HTMLInputElement).checked;
    const atual = Array.isArray(this.resposta()) ? (this.resposta() as readonly string[]) : [];
    const escolhidos = marcado ? [...atual, codigo] : atual.filter((c) => c !== codigo);
    this.responder(escolhidos.length === 0 ? undefined : escolhidos);
  }

  protected digitar(texto: string): void {
    this.texto.set(texto);
    this.saiu.set(false);
    this.numeroInvalido.set(this.controle() === 'numero' && numeroNaoReconhecido(texto));
    const resposta = this.respostaDoTexto(texto);
    this.responder(resposta);
    this.incompleta.emit(resposta === undefined && texto.trim() !== '');
  }

  private respostaDoTexto(texto: string): ValorJson | undefined {
    return respostaDoTexto(this.controle(), this.campo(), texto);
  }

  /** O texto que a resposta mostra no campo: o telefone, com a máscara. */
  private textoDaResposta(resposta: ValorJson | undefined): string {
    return this.deTelefone() && typeof resposta === 'string'
      ? formatarTelefone(resposta)
      : textoDa(resposta);
  }

  /** Ao sair do campo, a data fora da faixa vira erro e o telefone válido ganha a máscara. */
  protected sair(): void {
    this.saiu.set(true);
    const resposta = this.resposta();
    if (this.deTelefone() && typeof resposta === 'string' && digitosDoTelefone(resposta) !== null) {
      this.texto.set(formatarTelefone(resposta));
    }
  }

  protected responderTexto(texto: string): void {
    this.responder(texto.trim() === '' ? undefined : texto);
  }

  protected responder(valor: ValorJson | undefined): void {
    this.respondida.emit(valor);
  }
}
