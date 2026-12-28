import { ErrorHandler, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  EMPTY,
  type Observable,
  Subject,
  catchError,
  forkJoin,
  map,
  of,
  startWith,
  switchMap,
} from 'rxjs';
import { UserContextService } from '@uniplus/shared-auth/bootstrap';
import {
  type ApiResult,
  type ProblemDetails,
  ProblemI18nService,
  STATUS_HTTP,
  ehFalhaDoCliente,
} from '@uniplus/shared-core/http';
import {
  type ConvocacaoDaInscricaoDto,
  type ConsultaDeVinculoDto,
  ConvocacoesApi,
  type DocumentosDaInscricaoDto,
  type FormularioDaConvocacaoDto,
  type FormularioDaConvocacaoResumoDto,
  type IdentificacaoDoFormularioDaConvocacao,
} from '@uniplus/shared-data/selecao';
import type { ValorJson } from '@uniplus/shared-inscricao/formulario';
import { LEITURA_DE_MUNICIPIO_POR_CODIGO, NomesDeMunicipios } from '@uniplus/shared-ui/components';
import { conteudoIgualSemOrdemDeChaves } from '@uniplus/shared-utils';

import type { CargaDosFormularios } from '../formulario/acompanhamento-do-dia';
import {
  type FormularioCarregado,
  formularioCarregado,
} from '../formulario/formularios-da-inscricao';
import {
  type ContextoDaReaplicacao,
  reaplicarFormulario,
} from '../formulario/reaplicacao-do-formulario';
import type { EdicaoDoFormulario } from '../formulario/tipos-das-edicoes-nao-salvas';
import { type SituacaoDoEnvio, foiEnviado, situacaoDoEnvio } from './situacao-do-envio';
import { tituloDoFormulario } from './titulo-do-formulario';
import type { RecusaDaVerificacao } from './textos-do-aviso-de-vinculo';
import {
  VINCULO_NAO_LIDO,
  type VinculoNaPagina,
  vinculoDoFormulario,
  vinculoVerificado,
} from './vinculo-na-pagina';

/** O que a recusa definitiva da verificação deixa permitido. */
const SEM_SALVAR_NEM_ENVIAR = { aceitaRascunho: false, aceitaEnvio: false } as const;

/** O que só a pessoa grava; enviar ou remover um documento não muda nada disso. */
type ConteudoGravado = Pick<
  FormularioDaConvocacaoDto,
  'formulario' | 'respostas' | 'grupos' | 'aceites'
>;

/** Um formulário da convocação como chegou do servidor, e o que se tira dele. */
export interface ConvocacaoCarregada {
  readonly identificacao: IdentificacaoDoFormularioDaConvocacao;
  readonly convocacao: ConvocacaoDaInscricaoDto;
  /** A pessoa foi convocada mais de uma vez: o mesmo arquivo vale para todas as convocações. */
  readonly temOutraConvocacao: boolean;
  readonly titulo: string;
  /** O formulário como a API o resume: prazo, envio e itens pedidos de volta. */
  readonly resumo: FormularioDaConvocacaoResumoDto;
  readonly situacao: SituacaoDoEnvio;
  readonly aceitaRascunho: boolean;
  /** O prazo está aberto e a verificação do vínculo não foi recusada: vale também para os documentos. */
  readonly aceitaEnvio: boolean;
  /** Enviado nesta convocação ou em outra da mesma inscrição: não há mais rascunho. */
  readonly jaEnviado: boolean;
  /** Vale só o envio desta convocação, e não o de outra da mesma inscrição. */
  readonly enviado: boolean;
  /** Desta convocação; nulo se ela nunca enviou o formulário. */
  readonly numeroDoUltimoComprovante: number | null;
  /** Há documento acrescentado ou retirado depois do último envio. */
  readonly alteracaoNaoEnviada: boolean;
  /** Depois de aparecer, o formulário fica na tela com o que a pessoa digitou, ainda que o prazo termine. */
  readonly mostraFormulario: boolean;
  /** De onde o formulário da tela partiu: trocá-lo recomeça o preenchimento. */
  readonly formulario: FormularioCarregado;
  /** O que o servidor tem do formulário: contra ele se vê o que ainda não foi salvo. */
  readonly gravado: FormularioCarregado;
  /** O mesmo gravado, como veio da API, para ver se outra janela o mudou. */
  readonly conteudo: ConteudoGravado;
  readonly eTag: string;
  /** Os documentos pedidos com as respostas gravadas, e os arquivos já enviados de cada um. */
  readonly documentos: DocumentosDaInscricaoDto;
  /** O que o formulário usa sem perguntar, como a modalidade; vem pronto da API. */
  readonly dadosConhecidos: Readonly<Record<string, ValorJson>>;
  readonly confirmacaoDoEmail: Pick<FormularioDaConvocacaoDto, 'confirmacaoDoEmail' | 'respostas'>;
  readonly vinculo: VinculoNaPagina;
}

export type EstadoDaLeitura =
  | { readonly tipo: 'carregando' }
  | { readonly tipo: 'pronto'; readonly carga: ConvocacaoCarregada }
  /** A convocação ou o formulário não existe para esta pessoa: repetir a leitura não muda a resposta. */
  | { readonly tipo: 'inexistente'; readonly mensagem: string }
  | { readonly tipo: 'falha'; readonly mensagem: string };

/**
 * O formulário de uma convocação e a convocação a que ele pertence, como o servidor os tem. O curso, a
 * modalidade e o número da chamada só vêm na lista, por isso as duas leituras andam juntas: sem eles,
 * quem tem duas convocações não saberia qual está preenchendo. Uma nova leitura cancela a anterior.
 * Aqui nada se grava: quem grava adota a resposta. Provida pela página.
 */
@Injectable()
export class LeituraDaConvocacao implements CargaDosFormularios {
  private readonly api = inject(ConvocacoesApi);
  private readonly problemas = inject(ProblemI18nService);
  private readonly usuario = inject(UserContextService);
  private readonly nomes = inject(NomesDeMunicipios);
  private readonly lerMunicipio = inject(LEITURA_DE_MUNICIPIO_POR_CODIGO);
  private readonly erros = inject(ErrorHandler);
  private readonly pedidos = new Subject<IdentificacaoDoFormularioDaConvocacao>();
  private readonly andamento = new Subject<EstadoDaLeitura>();
  private readonly atual = signal<EstadoDaLeitura>({ tipo: 'carregando' });

  readonly estado = this.atual.asReadonly();
  /** Do começo ao fim de cada leitura, sem as trocas feitas depois na mesma abertura. */
  readonly andamentoDaLeitura = this.andamento.asObservable();
  readonly carregada = computed(() => {
    const estado = this.atual();
    return estado.tipo === 'pronto' ? estado.carga : null;
  });
  readonly formularios = computed(() => {
    const carga = this.carregada();
    return carga ? [carga.formulario] : [];
  });

  constructor() {
    this.pedidos
      .pipe(
        switchMap((pedido) => this.ler(pedido)),
        takeUntilDestroyed(),
      )
      .subscribe((estado) => {
        this.atual.set(estado);
        this.andamento.next(estado);
      });
  }

  abrir(pedido: IdentificacaoDoFormularioDaConvocacao): void {
    this.pedidos.next(pedido);
  }

  /** Pede de novo o formulário à API sem mexer na tela: quem pediu diz o que fazer com a resposta. */
  reler(): Observable<ApiResult<FormularioDaConvocacaoDto>> {
    const carga = this.carregada();
    return carga ? this.api.obterFormulario(carga.identificacao) : EMPTY;
  }

  /** O que a API tem depois de salvar ou enviar passa a ser o gravado, e o preenchimento segue de onde está. */
  adotarSalvo(aberto: FormularioDaConvocacaoDto): void {
    const gravado = this.formularioDe(aberto);
    this.trocar({ ...this.doServidor(aberto), ...daRevisao(aberto), gravado });
  }

  /** Lê de novo e adota só a situação; a leitura que falha deixa a tela como está. */
  relerSituacao(): Observable<void> {
    return this.reler().pipe(
      map((relido) => {
        if (relido.ok) this.adotarSituacao(relido.data);
      }),
    );
  }

  /**
   * Troca só a situação do envio, a do vínculo e o que elas permitem fazer com os documentos. A versão
   * gravada fica a que a pessoa viu: adotar a nova sem mostrar o que mudou deixaria o próximo salvamento
   * apagar a mudança.
   */
  adotarSituacao(aberto: FormularioDaConvocacaoDto): void {
    this.trocar({ ...this.doServidor(aberto), documentos: aberto.documentos });
  }

  adotarConsultaDeVinculo(consulta: ConsultaDeVinculoDto): void {
    this.trocar({ vinculo: vinculoVerificado(this.vinculoAtual(), consulta) });
  }

  /** O que a pessoa digitou fica na tela, mas nada mais se salva nem se envia nesta abertura. */
  adotarRecusaDaVerificacao(recusa: RecusaDaVerificacao): void {
    const vinculo = { ...this.vinculoAtual(), recusa };
    this.trocar({ vinculo, ...SEM_SALVAR_NEM_ENVIAR });
  }

  /**
   * O formulário lido de novo depois de enviar ou remover um documento. Se o que a pessoa gravou é o
   * mesmo, só a versão e os documentos mudam, e devolve nulo; se outra janela o mudou, recomeça o
   * formulário e devolve o que conferir.
   */
  adotarRelido(
    aberto: FormularioDaConvocacaoDto,
    edicao: EdicaoDoFormulario,
  ): ContextoDaReaplicacao | null {
    if (!this.mesmoConteudoGravado(aberto)) return this.recomecarCom(aberto, edicao);
    this.trocar({ ...this.doServidor(aberto), ...daRevisao(aberto) });
    return null;
  }

  /** O formulário deixou de existir para a pessoa: a página diz isso em vez de repetir a leitura. */
  adotarInexistencia(problema: ProblemDetails): boolean {
    const estado = this.recusa(problema);
    if (estado.tipo !== 'inexistente') return false;
    this.atual.set(estado);
    return true;
  }

  /**
   * Recomeça o formulário pelo que o servidor tem agora, com o que a pessoa ainda não salvou por cima.
   * Devolve o que não coube no formulário de agora e o que também mudou no servidor.
   */
  recomecarCom(
    aberto: FormularioDaConvocacaoDto,
    edicao: EdicaoDoFormulario,
  ): ContextoDaReaplicacao {
    const gravado = this.formularioDe(aberto);
    const avisos: ContextoDaReaplicacao = { naoReaplicadas: [], divergentes: [] };
    const formulario = reaplicarFormulario(edicao, gravado, avisos) ?? gravado;
    this.nomearMunicipios(gravado);
    this.trocar({ ...this.doServidor(aberto), ...daRevisao(aberto), gravado, formulario });
    return avisos;
  }

  private ler(pedido: IdentificacaoDoFormularioDaConvocacao): Observable<EstadoDaLeitura> {
    return forkJoin([
      this.api.obterFormulario(pedido),
      this.api.listar(pedido.processoSeletivoId),
    ]).pipe(
      map(([aberto, lista]) => this.estadoDe(pedido, aberto, lista)),
      catchError(() => of(this.respostaIlegivel())),
      startWith<EstadoDaLeitura>({ tipo: 'carregando' }),
    );
  }

  private estadoDe(
    pedido: IdentificacaoDoFormularioDaConvocacao,
    aberto: ApiResult<FormularioDaConvocacaoDto>,
    lista: ApiResult<readonly ConvocacaoDaInscricaoDto[]>,
  ): EstadoDaLeitura {
    if (!aberto.ok) return this.recusa(aberto.problem);
    if (!lista.ok) return this.recusa(lista.problem);
    const convocacao = lista.data.find((c) => c.id === pedido.convocacaoId);
    if (!convocacao) return this.respostaIlegivel();
    const temOutraConvocacao = lista.data.length > 1;
    const carga = { ...this.montar(pedido, convocacao, aberto.data), temOutraConvocacao };
    return { tipo: 'pronto', carga };
  }

  private recusa(problema: ProblemDetails): EstadoDaLeitura {
    const inexistente =
      problema.status === STATUS_HTTP.NAO_ENCONTRADO && !ehFalhaDoCliente(problema);
    const mensagem = this.problemas.resolve(problema).title;
    return { tipo: inexistente ? 'inexistente' : 'falha', mensagem };
  }

  /** O erro registrado não leva a resposta nem a causa: as duas podem trazer dado pessoal. */
  private respostaIlegivel(): EstadoDaLeitura {
    this.erros.handleError(new Error('Não foi possível montar o formulário da convocação.'));
    return { tipo: 'falha', mensagem: this.problemas.semResposta().title };
  }

  private montar(
    identificacao: IdentificacaoDoFormularioDaConvocacao,
    convocacao: ConvocacaoDaInscricaoDto,
    aberto: FormularioDaConvocacaoDto,
  ): Omit<ConvocacaoCarregada, 'temOutraConvocacao'> {
    const gravado = this.formularioDe(aberto);
    const envio = doEnvio(aberto);
    const { mostraFormulario } = envio.situacao;
    if (mostraFormulario) this.nomearMunicipios(gravado);
    const vinculo = vinculoDoFormulario(VINCULO_NAO_LIDO, aberto.consultaDeVinculo);
    const formulario = comSugestaoDeEmail(gravado, aberto);
    const partida = { mostraFormulario, formulario, gravado, vinculo };
    return { identificacao, convocacao, ...envio, ...partida, ...daRevisao(aberto) };
  }

  private mesmoConteudoGravado(aberto: FormularioDaConvocacaoDto): boolean {
    return conteudoIgualSemOrdemDeChaves(this.carregada()?.conteudo, conteudoDe(aberto));
  }

  /** Recusada a verificação, o que se lê depois não volta a permitir salvar nem enviar. */
  private doServidor(aberto: FormularioDaConvocacaoDto) {
    const envio = doEnvio(aberto);
    const vinculo = vinculoDoFormulario(this.vinculoAtual(), aberto.consultaDeVinculo);
    if (vinculo.recusa === null) return { ...envio, vinculo };
    return { ...envio, vinculo, ...SEM_SALVAR_NEM_ENVIAR };
  }

  private vinculoAtual(): VinculoNaPagina {
    return this.carregada()?.vinculo ?? VINCULO_NAO_LIDO;
  }

  private formularioDe(aberto: FormularioDaConvocacaoDto): FormularioCarregado {
    return formularioCarregado(aberto.formulario, aberto, this.usuario.user());
  }

  private nomearMunicipios(formulario: FormularioCarregado): void {
    this.nomes.carregar(formulario.municipiosSemNome, this.lerMunicipio);
  }

  private trocar(mudanca: Partial<ConvocacaoCarregada>): void {
    this.atual.update((estado) =>
      estado.tipo === 'pronto' ? { ...estado, carga: { ...estado.carga, ...mudanca } } : estado,
    );
  }
}

const CONFIRMACAO_INDISPONIVEL = {
  dadoCodigo: 'EMAIL_GOOGLE_BANCA',
  pedidoDeConfirmacao: { codigo: 'INDISPONIVEL', rotulo: 'Indisponível' },
  situacao: { codigo: 'NAO_INFORMADO', rotulo: 'Não informado' },
  ultimoPedido: null,
  enderecoSugerido: null,
  novoCodigoAPartirDe: null,
  segundosParaNovoCodigo: null,
  alteravelAte: null,
};

function confirmacaoNaLeitura(aberto: FormularioDaConvocacaoDto) {
  const { respostas, confirmacaoDoEmail } = aberto;
  if (confirmacaoDoEmail !== undefined) return { confirmacaoDoEmail, respostas };
  const itens = aberto.formulario.formulario.coleta.itens;
  const confirmacao = itens.some((item) => item.dadoCodigo === 'EMAIL_GOOGLE_BANCA')
    ? CONFIRMACAO_INDISPONIVEL
    : null;
  return { confirmacaoDoEmail: confirmacao, respostas };
}

function doEnvio(aberto: FormularioDaConvocacaoDto) {
  const situacao = situacaoDoEnvio(aberto.resumo);
  return {
    titulo: tituloDoFormulario(aberto.resumo),
    resumo: aberto.resumo,
    situacao,
    aceitaRascunho: aberto.resumo.aceitaRascunho,
    aceitaEnvio: situacao.mostraFormulario,
    jaEnviado: aberto.resumo.jaEnviado,
    enviado: foiEnviado(aberto.resumo),
    numeroDoUltimoComprovante: aberto.resumo.numeroDoUltimoComprovante,
    alteracaoNaoEnviada: aberto.resumo.alteracaoNaoEnviada,
    confirmacaoDoEmail: confirmacaoNaLeitura(aberto),
  };
}

function comSugestaoDeEmail(formulario: FormularioCarregado, aberto: FormularioDaConvocacaoDto) {
  const confirmacao = aberto.confirmacaoDoEmail;
  if (!confirmacao?.enderecoSugerido || Object.hasOwn(aberto.respostas, confirmacao.dadoCodigo)) {
    return formulario;
  }
  const inicial = formulario.inicial;
  return {
    ...formulario,
    inicial: {
      ...inicial,
      respostas: { ...inicial.respostas, [confirmacao.dadoCodigo]: confirmacao.enderecoSugerido },
    },
  };
}

function daRevisao(aberto: FormularioDaConvocacaoDto) {
  return {
    eTag: aberto.eTag,
    dadosConhecidos: aberto.dadosConhecidos as ConvocacaoCarregada['dadosConhecidos'],
    documentos: aberto.documentos,
    conteudo: conteudoDe(aberto),
  };
}

function conteudoDe(aberto: FormularioDaConvocacaoDto): ConteudoGravado {
  const { formulario, respostas, grupos, aceites } = aberto;
  return { formulario, respostas, grupos, aceites };
}
