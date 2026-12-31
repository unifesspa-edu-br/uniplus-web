import { acompanharFocoDoCampo } from './foco-do-campo';
import { destinoAtualDaRecusa } from './ocorrencias-na-tela';
import { emitirAoMudar } from './emitir-ao-mudar';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  Injector,
  inject,
  input,
  output,
  untracked,
  viewChild,
} from '@angular/core';

import { AlertComponent, AnteriorESeguinteComponent } from '@uniplus/shared-ui/components';
import { NomesDeMunicipios } from '@uniplus/shared-ui/components';
import {
  type DocumentoExigido,
  ListaDeDocumentosComponent,
} from '../lista-de-documentos/lista-de-documentos';
import { StepsResponsivoComponent } from '@uniplus/shared-ui/components';
import { StepsComponent } from '@uniplus/shared-ui/components';
import { anuncioDosCampos } from './anuncios-do-formulario';
import { proximoAviso, RegiaoDeAvisoComponent } from '@uniplus/shared-ui/components';
import { AvisoDaMudancaNaListaComponent } from './aviso-da-mudanca-na-lista';
import { CamposDaSecaoComponent } from './campos-da-secao';
import type { ApresentacaoDoTextoLivre } from './controle-do-campo';
import {
  ConferenciaDasSecoes,
  type AvisosDaTela,
  tituloDoQueFalta,
} from './conferencia-das-secoes';
import { documentosAnexadosPorOcorrencia } from './documentos-anexados';
import { AGUARDE_A_VERIFICACAO } from './documentos-avaliados';
import { cartaoDoDocumento } from './documento-que-recebe';
import { DocumentosDaInscricaoComponent } from './documentos-da-inscricao';
import { type EnvioDeDocumentos } from './envio-de-documentos';
import { type PedidoDeCorrecao } from './pedido-de-correcao';
import { FatorDeAtenuacaoDaInscricaoComponent } from './fator-de-atenuacao-da-inscricao';
import {
  BLOCO_COMPROVACAO_DOCUMENTAL,
  BLOCO_MODALIDADES_CALCULADAS,
  BLOCO_REVISAO_E_ACEITE,
  type ErroDoServidor,
  type FormularioDoCandidato,
  type FormularioNoProcesso,
  type PassoPrefixado,
  type RespostaFixa,
  type TermoApresentado,
} from './formulario-do-candidato.model';
import type {
  EnvioDasRespostas,
  SimulacaoDoFormulario,
  ValorJson,
} from './interpretador/regras-do-formulario';
import { type AvaliacaoNaTela } from './modalidades-avaliadas';
import { ModalidadesDaInscricaoComponent } from './modalidades-da-inscricao';
import { RecusasVigentes } from './recusas-vigentes';
import { InterpretacaoDasRespostas } from './interpretacao-das-respostas';
import { RevisaoDoFormulario } from './revisao-do-formulario';
import { DecisoesDaAvaliacao } from './decisoes-da-avaliacao';
import { IndicadorDosPassos } from './indicador-dos-passos';
import { NavegacaoDosPassos } from './navegacao-dos-passos';
import type { PermissaoDeEdicao } from './permissao-de-edicao';
import type { RespostasGravadas } from './confirmacao-do-campo';
import { contemOCampo, tituloDasRecusas } from './recusas-do-servidor';
import { RespostasDoFormulario } from './respostas-do-formulario';
import { type MunicipiosGravados } from './valor-de-municipio-gravado';

export type { PendenciaDaSecao } from './conferencia-das-secoes';

/**
 * O formulário como o candidato o vê, seção a seção, interpretando as regras que a API publica: o que
 * aparece, o que é obrigatório, as opções e as mensagens de cada campo vêm do interpretador, a cada
 * resposta, sem ida à API. Nada é gravado aqui: quem hospeda recebe a simulação a cada mudança e decide
 * o que fazer com ela — conferir com o servidor, exportar, enviar.
 *
 * Avançar dá a seção como concluída, como na inscrição: os obrigatórios sem resposta passam a mostrar a
 * pendência e os opcionais em branco passam a valer como não informados. É o mesmo formulário da
 * simulação e da inscrição do candidato.
 */
@Component({
  selector: 'insc-formulario-do-candidato',
  standalone: true,
  imports: [
    AlertComponent,
    AnteriorESeguinteComponent,
    AvisoDaMudancaNaListaComponent,
    CamposDaSecaoComponent,
    DocumentosDaInscricaoComponent,
    ListaDeDocumentosComponent,
    ModalidadesDaInscricaoComponent,
    RegiaoDeAvisoComponent,
    FatorDeAtenuacaoDaInscricaoComponent,
    StepsComponent,
    StepsResponsivoComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './formulario-do-candidato.html',
})
export class FormularioDoCandidatoComponent implements AvisosDaTela {
  private readonly injector = inject(Injector);
  private readonly municipios = inject(NomesDeMunicipios);
  private readonly elemento = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly titulo = viewChild<ElementRef<HTMLElement>>('titulo');
  readonly formulario = input.required<FormularioDoCandidato>();
  /** O que o processo acrescenta ao formulário: a fase e as dependências da avaliação; nulo fora de um processo. */
  readonly noProcesso = input<FormularioNoProcesso | null>(null);
  /** As respostas de partida, como as de um caso importado; recomeça quando muda. */
  readonly inicial = input<SimulacaoDoFormulario | null>(null);
  /** Os dados que vêm de fora do formulário — respostas de outro formulário, valores calculados. */
  readonly pressupostos = input<Readonly<Record<string, ValorJson>>>({});
  /** O nome que ficou gravado de cada município da inscrição enviada; vale enquanto o código for o gravado. */
  readonly municipiosGravados = input<MunicipiosGravados>({});
  /**
   * A lista do bloco de comprovação documental, como o certame a publica; nula quando quem hospeda não a
   * tem. Com avaliação, o bloco mostra os documentos que ela calcula.
   */
  readonly documentos = input<readonly DocumentoExigido[] | null>(null);
  /** O que o bloco de comprovação documental diz quando a lista é vazia. */
  readonly semDocumentos = input('Nenhum documento é exigido nesta fase.');
  /** O que dizer enquanto um documento obrigatório espera a verificação. */
  readonly avisoDaVerificacao = input(AGUARDE_A_VERIFICACAO);
  /**
   * Como o candidato envia os arquivos dos documentos exigidos; nulo, o bloco só lista, como na
   * simulação do administrador.
   */
  readonly envioDeDocumentos = input<EnvioDeDocumentos | null>(null);
  /** Enviar arquivo vale enquanto não há gravação em curso. */
  readonly podeEnviarDocumentos = input(true);
  /** As ocorrências de grupo que a inscrição gravada já tem; nulo, toda ocorrência vale. */
  readonly ocorrenciasGravadas = input<ReadonlySet<string> | null>(null);
  /** Depois do primeiro envio não há rascunho, e a ocorrência nova recebe arquivo para o reenvio. */
  readonly formularioJaEnviado = input(false);
  readonly idBase = input<string>('formulario-candidato');
  /** Os termos já aceitos, pelo código, como os de uma inscrição retomada; recomeçam com a partida. */
  readonly termosAceitosIniciais = input<readonly string[]>([]);
  /** As respostas que o candidato não altera, pelo dado. Entram na simulação e o campo só as mostra. */
  readonly respostasFixas = input<Readonly<Partial<Record<string, RespostaFixa>>>>({});
  /** Os motivos que a conta dá ao nome social; quem hospeda decide, o campo só mostra. */
  readonly avisosDoNomeSocial = input<readonly string[] | null>(null);
  /**
   * As recusas do servidor. Cada uma aparece ao lado do que recusou e some quando o candidato o muda;
   * uma nova resposta leva à seção da primeira e põe o foco nela.
   */
  readonly errosDoServidor = input<readonly ErroDoServidor[]>([]);
  /** O que se pode mudar, quando o formulário não está mais livre; nula, tudo se edita. */
  readonly permissao = input<PermissaoDeEdicao | null>(null);
  /** As respostas que a API tem; nulas na tela que não grava. */
  readonly gravadas = input<RespostasGravadas | null>(null);
  /** O pedido de reenvio que trouxe a pessoa a um documento. */
  readonly pedidoDeCorrecao = input<PedidoDeCorrecao | null>(null);
  /** Identifica a resposta do servidor quando a lista é redistribuída localmente. */
  readonly identidadeDasRecusas = input<unknown>(undefined);
  private readonly entregaDasRecusas = computed(
    () => this.identidadeDasRecusas() ?? this.errosDoServidor(),
  );
  /** A resposta do servidor que trouxe recusas, mesmo que este formulário só as receba depois. */
  readonly respostaDoServidor = input<unknown>(undefined);
  /**
   * A chave do passo prefixado em que quem hospeda já apontou a recusa que lhe cabe. Com ela, uma lista
   * nova de recusas não leva o candidato ao primeiro campo recusado: quem hospeda o levou ao passo.
   */
  readonly passoDaRecusa = input<string | null>(null);
  /** Quem hospeda uma ação final própria, como o envio, desliga o botão de concluir da última seção. */
  readonly concluirNaUltimaSecao = input(true);
  readonly tituloDoProximoFormulario = input<string | null>(null);
  readonly irAoProximoFormulario = output<void>();
  /**
   * Se avançar exige a seção atual sem pendência: com pendência, o candidato fica onde está, com o
   * foco na primeira. Voltar é sempre livre. A simulação do administrador deixa desligado.
   */
  readonly exigirSecaoValida = input(false);
  /**
   * O envio contra o qual contam os limites de data: o instante que quem hospeda considera e o fuso
   * que o formulário publica. Sem ele, o limite contado do envio fica indeterminado.
   */
  readonly envio = input<EnvioDasRespostas | null>(null);
  /**
   * O que a API calculou das respostas (ADR-0143). Nula, o bloco de modalidades só explica o cálculo —
   * como no simulador, que não consulta a API. Sem derivação, o bloco de modalidades não aparece.
   */
  readonly avaliacao = input<AvaliacaoNaTela | null>(null);
  /**
   * Passos que o formulário não conhece e quem hospeda preenche, antes das seções, como a escolha do
   * curso. O conteúdo de cada um é projetado quando ele é o atual (`passoPrefixadoAtual()` diz qual);
   * a conclusão, o erro e o resumo da Revisão vêm de quem hospeda.
   */
  readonly passosPrefixados = input<readonly PassoPrefixado[]>([]);
  /**
   * Como os passos se apresentam: `chips`, em linha, ou `lateral`, a coluna do assistente — que em
   * tela estreita vira a barra da seção atual e o diálogo com a lista.
   */
  readonly apresentacaoDosPassos = input<'chips' | 'lateral'>('chips');
  readonly apresentacaoDoTextoLivre = input<ApresentacaoDoTextoLivre>('uma-linha');
  /** A simulação a cada mudança: as respostas, as ocorrências, as seções concluídas e os pressupostos. */
  readonly simulacaoChange = output<SimulacaoDoFormulario>();
  /** O avanço que o passo prefixado, ainda não concluído, barrou: quem hospeda o leva ao que falta. */
  readonly avancoBarrado = output<string>();
  /** Os termos aceitos, pelo código, a cada mudança. */
  readonly termosAceitosChange = output<readonly string[]>();
  /**
   * O campo que a avaliação pede, e que este formulário não tem: as pendências da avaliação são da fase
   * inteira, então quem hospeda leva o candidato ao formulário dono do campo.
   */
  readonly campoDeOutroFormulario = output<string>();
  /** O candidato pediu para calcular de novo a avaliação depois de uma falha. */
  readonly tentarAvaliarDeNovo = output<void>();
  protected readonly BLOCO_MODALIDADES_CALCULADAS = BLOCO_MODALIDADES_CALCULADAS;
  protected readonly BLOCO_COMPROVACAO_DOCUMENTAL = BLOCO_COMPROVACAO_DOCUMENTAL;
  protected readonly BLOCO_REVISAO_E_ACEITE = BLOCO_REVISAO_E_ACEITE;
  protected readonly tituloDasRecusas = tituloDasRecusas;
  protected readonly tituloDoQueFalta = tituloDoQueFalta;
  protected readonly partida = computed(() => ({
    formulario: this.formulario(),
    inicial: this.inicial(),
    termosAceitos: this.termosAceitosIniciais(),
  }));
  protected readonly dados = new RespostasDoFormulario({
    partida: this.partida,
    inicial: this.inicial,
    termosAceitosIniciais: this.termosAceitosIniciais,
    errosDoServidor: this.errosDoServidor,
    identidadeDasRecusas: this.entregaDasRecusas,
    respostasFixas: this.respostasFixas,
  });
  private readonly interpretacao = new InterpretacaoDasRespostas({
    formulario: this.formulario,
    simulacao: () => this.simulacao(),
    concluidas: () => this.navegacao.concluidas(),
    respostasFixas: this.respostasFixas,
    semDerivacao: () => this.avaliacao()?.modalidades?.derivada === false,
  });
  protected readonly recusa = this.interpretacao.recusa;
  readonly passos = this.interpretacao.passos;
  readonly navegacao: NavegacaoDosPassos = new NavegacaoDosPassos({
    partida: this.partida,
    inicial: this.inicial,
    passos: () => this.passos(),
    passosPrefixados: this.passosPrefixados,
    injector: this.injector,
    raiz: () => this.elemento.nativeElement,
    titulo: () => this.titulo()?.nativeElement ?? null,
  });
  /** O candidato está na última seção: quem hospeda oferece o que vem depois dela. */
  readonly naUltimaSecao = this.navegacao.naUltima;
  readonly conferencia = new ConferenciaDasSecoes({
    navegacao: this.navegacao,
    respostas: this.dados,
    respostasFixas: this.respostasFixas,
    passos: () => this.passos(),
    passosPrefixados: this.passosPrefixados,
    permissao: this.permissao,
    gravadas: this.gravadas,
    exigirSecaoValida: this.exigirSecaoValida,
    documentosQueFaltam: () => this.decisoes.documentosQueFaltam(),
    aguardaVerificacaoDosDocumentos: () => this.aguardaVerificacaoDosDocumentos(),
    avisoDaVerificacao: this.avisoDaVerificacao,
    passosComPaginasConcluidas: (paginas) => this.interpretacao.passosComPaginasConcluidas(paginas),
    avisos: this,
  });
  /** O que falta responder na seção atual, depois de o candidato tentar avançar; some com a resposta. */
  protected readonly perguntasQueFaltam = computed(() => {
    const passo = this.navegacao.passoAtual();
    return passo && this.navegacao.mostraPendencia(passo)
      ? this.conferencia.perguntasQueFaltamNo(passo)
      : [];
  });

  protected readonly lateral = computed(() => this.apresentacaoDosPassos() === 'lateral');
  protected readonly indicador = new IndicadorDosPassos({
    navegacao: this.navegacao,
    passos: () => this.passos(),
    passosPrefixados: this.passosPrefixados,
    tituloDoProximoFormulario: this.tituloDoProximoFormulario,
    comPendencia: () => this.conferencia.chavesComPendencia(),
    semConclusao: () => this.conferencia.chavesSemConclusao(),
    comPerguntaSemResposta: () => this.conferencia.chavesComPerguntaSemResposta(),
    comRecusa: (passo) => this.recusas.daSecao(passo) > 0,
  });

  protected readonly revisao = new RevisaoDoFormulario({
    formulario: this.formulario,
    noProcesso: this.noProcesso,
    avaliacao: this.avaliacao,
    passos: () => this.passos(),
    passosPrefixados: this.passosPrefixados,
    respostas: this.dados.respostasComAsFixas,
    grupos: this.dados.grupos,
    respostasFixas: this.respostasFixas,
    municipiosGravados: this.municipiosGravados,
    municipios: this.municipios,
    erros: () => this.erros(),
    aceitos: () => this.dados.aceitos(),
    mostraPendencia: (passo) => this.navegacao.mostraPendencia(passo),
  });
  /** Os termos aceitos agora, pelo código — o que se lê para gravar, sem esperar a próxima emissão. */
  readonly termosAceitos = computed<readonly string[]>(() => [...this.dados.aceitos()]);
  readonly pendenciasPorSecao = this.conferencia.pendenciasPorSecao;

  protected readonly decisoes = new DecisoesDaAvaliacao({
    avaliacao: this.avaliacao,
    formulario: this.formulario,
    noProcesso: this.noProcesso,
    grupos: () => this.dados.grupos(),
    envioDeDocumentos: this.envioDeDocumentos,
    permissao: this.permissao,
  });
  /** O que a retirada de cada pessoa da lista deixaria de enviar. */
  protected readonly documentosAnexados = computed(() =>
    documentosAnexadosPorOcorrencia(this.decisoes.arquivos()),
  );
  /**
   * Há documento obrigatório com o arquivo em verificação: a inscrição só segue depois do resultado
   * (UNI-REQ-0028). Quem hospeda usa para barrar o envio.
   */
  readonly aguardaVerificacaoDosDocumentos = this.decisoes.aguardaVerificacao;
  /**
   * Algum arquivo da fase, obrigatório ou não, espera o resultado: quem hospeda segue consultando a
   * avaliação enquanto isso, sobre os mesmos documentos que barram o envio.
   */
  readonly haArquivoEmVerificacao = this.decisoes.haArquivoEmVerificacao;

  protected readonly recusas = new RecusasVigentes({
    doServidor: this.errosDoServidor,
    identidade: this.entregaDasRecusas,
    resposta: computed(() => this.respostaDoServidor() ?? this.entregaDasRecusas()),
    recebidas: this.dados.errosRecebidos,
    decisoes: this.decisoes,
    passoDaRecusa: this.passoDaRecusa,
    irAoCampo: (campo) => this.irAoCampoDaRecusa(campo, true),
  });
  protected readonly erros = this.recusas.erros;
  readonly errosVigentes = this.erros;
  /** Só julga a causa da recusa de documento; a de campo mudado já sai de `errosVigentes`. */
  readonly recusaAindaVale = (campo: string): boolean => this.recusas.vale(campo);
  irAoCampoDaRecusa(campo: string, depoisDeRenderizar = false): void {
    const { errosVigentes, passos, simulacao } = this;
    this.navegacao.irAoCampo(
      destinoAtualDaRecusa(campo, errosVigentes(), passos(), simulacao()),
      depoisDeRenderizar,
    );
  }

  /** Abre o cartão em que o arquivo do documento se troca; falso enquanto ele não está na lista. */
  irAoDocumento(campo: string): boolean {
    const cartao = cartaoDoDocumento(campo, this.decisoes.exigidasPorChave());
    return cartao !== null && untracked(() => this.navegacao.irAoDocumento(cartao, true));
  }

  readonly simulacao = computed<SimulacaoDoFormulario>(() => ({
    respostas: this.dados.respostasComAsFixas(),
    grupos: this.dados.grupos(),
    paginasConcluidas: [...this.navegacao.concluidas()],
    pressupostos: this.pressupostos(),
    datasDeReferenciaDosDados: this.formulario().pressupostos.datasDeReferenciaDosDados,
    envio: this.envio(),
  }));
  /** A chave do passo prefixado em que o candidato está, ou `null` numa seção do formulário. */
  readonly passoPrefixadoAtual = computed(() => this.navegacao.prefixadoAtual()?.chave ?? null);

  protected readonly anuncio = anuncioDosCampos(() => this.navegacao.passoAtual());

  constructor() {
    acompanharFocoDoCampo(
      this.injector,
      this.elemento,
      () => this.navegacao.passoAtual(),
      () => this.titulo()?.nativeElement ?? null,
    );
    emitirAoMudar(this.simulacao, this.simulacaoChange);
    emitirAoMudar(this.termosAceitos, this.termosAceitosChange);
  }

  protected avancar(): void {
    if (this.navegacao.naUltima()) this.irAoProximoFormulario.emit();
    else this.conferencia.avancar();
  }

  protected irAoCampoDaAvaliacao(campo: string): void {
    if (this.passos().some((passo) => contemOCampo(passo, campo))) this.navegacao.irAoCampo(campo);
    else this.campoDeOutroFormulario.emit(campo);
  }

  protected alternarAceite(termo: TermoApresentado, evento: Event): void {
    this.dados.alternarAceite(termo, (evento.target as HTMLInputElement).checked);
  }

  dizer(texto: string): void {
    this.anuncio.update((atual) => proximoAviso(texto, atual));
  }
  barrarAvanco(chavePrefixada: string): void {
    this.avancoBarrado.emit(chavePrefixada);
  }
}
