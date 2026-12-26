import { computed, signal } from '@angular/core';
import {
  EnvioComDesfecho,
  type ApiResult,
  type DesfechoDoComando,
  type OperacaoEnviada,
  type ProblemDetails,
} from '@uniplus/shared-core/http';

import { ehRecusaDeAcesso } from '../../acesso/recusa-de-acesso';

/** O que a consulta mostra sobre o que foi enviado. */
export type ConclusaoDaConsulta = 'registrado' | 'nao-registrado' | 'diferente';

export type RespostaDaConsulta = ConclusaoDaConsulta | 'sem-acesso' | 'sem-consulta';

/** A consulta da situação, montada por quem envia com o que a tela tinha antes do envio. */
export type ConsultaDaSituacao = () => Promise<RespostaDaConsulta>;

/** O que a leitura feita para conferir o envio permite concluir; `null` quando nem resposta houve. */
export function respostaDaConsulta<T>(
  resposta: ApiResult<T> | null,
  reconhecer: (dados: T) => ConclusaoDaConsulta,
): RespostaDaConsulta {
  if (resposta?.ok) return reconhecer(resposta.data);
  return ehRecusaDeAcesso(resposta?.problem ?? null) ? 'sem-acesso' : 'sem-consulta';
}

export type ResultadoDoEnvio = 'aceito' | 'recusado' | RespostaDaConsulta;

export type SituacaoDoEnvio = 'livre' | 'enviando' | 'consultando' | RespostaDaConsulta;

export interface OperacaoConferida<T, R> extends OperacaoEnviada<T, R> {
  /** A recusa de uma repetição que já diz que o acesso terminou; dispensa a consulta. */
  readonly recusaEncerraOAcesso?: (problema: ProblemDetails) => boolean;
}

const EM_ANDAMENTO: readonly SituacaoDoEnvio[] = ['enviando', 'consultando', 'sem-consulta'];
/** A gravação ainda pode aparecer: a mesma consulta pode ser feita outra vez. */
const CONSULTA_DE_NOVO: readonly SituacaoDoEnvio[] = ['sem-consulta', 'nao-registrado'];
/** O envio deixa de estar pendente: não há o que repetir. */
const ENCERRADAS: readonly SituacaoDoEnvio[] = ['registrado', 'diferente', 'sem-acesso'];

/**
 * Um envio cujo resultado a tela só afirma quando o sabe. Sem resposta, ou recusada a repetição,
 * a dúvida só termina com o que uma consulta mostrar, e até lá nada mais se envia. Vive com a
 * página, para o resultado valer mesmo com o formulário fora da tela.
 */
export class EnvioConferido<T, R> {
  private readonly envio: EnvioComDesfecho<T, R>;
  private readonly depoisDoEnvio = signal<Exclude<SituacaoDoEnvio, 'enviando'>>('livre');
  private consulta: ConsultaDaSituacao | null = null;
  private reacao: (resultado: ResultadoDoEnvio) => void = () => undefined;
  private acessoEncerrado = false;
  private geracao = 0;

  readonly situacao = computed<SituacaoDoEnvio>(() =>
    this.envio.enviando() ? 'enviando' : this.depoisDoEnvio(),
  );
  /** Ainda não se sabe o resultado do envio. */
  readonly emAndamento = computed(() => EM_ANDAMENTO.includes(this.situacao()));
  /** A recusa a mostrar: só a que responde o envio, nunca a falta de resposta. */
  readonly recusa = computed(() => {
    const recusa = this.envio.recusa();
    const conhecida = !this.emAndamento() && !recusa?.incerta;
    return conhecida ? recusa : null;
  });

  constructor(private readonly operacao: OperacaoConferida<T, R>) {
    this.envio = new EnvioComDesfecho(operacao);
  }

  /**
   * Do que foi enviado não se diz que não foi registrado. É um método porque, como `computed`, a
   * leitura no descarte deixaria na memória a tela que já saiu.
   */
  podeTerSidoRegistrado(): boolean {
    return this.envio.semDesfecho() || ENCERRADAS.includes(this.situacao());
  }

  /** O último comando enviado, que as recusas apontam por posição. */
  get enviado() {
    return this.envio.enviado;
  }

  /** O que a API respondeu ao envio aceito; nulo quando só a consulta o mostrou gravado. */
  resposta(): R | null {
    return this.envio.resposta();
  }

  /** O que a tela faz com cada resultado, inclusive o que chega depois de o formulário sair. */
  acompanhar(reacao: (resultado: ResultadoDoEnvio) => void): void {
    this.reacao = reacao;
  }

  /** `null` quando não há resultado a tratar: há um envio em andamento, ou houve descarte. */
  async enviar(comando: T, consulta: ConsultaDaSituacao): Promise<ResultadoDoEnvio | null> {
    if (this.emAndamento()) return null;
    this.consulta = consulta;
    this.depoisDoEnvio.set('livre');
    const desfecho = await this.envio.enviar(comando);
    return desfecho === null ? null : this.tratar(desfecho);
  }

  async consultarDeNovo(): Promise<ResultadoDoEnvio | null> {
    if (!this.consulta || this.situacao() === 'consultando') return null;
    const geracao = this.geracao;
    this.depoisDoEnvio.set('consultando');
    const resposta = await this.consulta();
    return geracao === this.geracao ? this.concluir(resposta) : null;
  }

  /** O acesso terminou; o envio em andamento ainda espera a resposta. */
  encerrarAcesso(): void {
    this.acessoEncerrado = true;
    const situacao = this.situacao();
    if (situacao === 'sem-consulta') this.concluir('sem-acesso');
    else if (!this.emAndamento() && !ENCERRADAS.includes(situacao)) this.esquecer();
  }

  /** O que estava em tela mudou: a resposta que ainda chegar já não é dele. */
  descartar(): void {
    this.acessoEncerrado = false;
    this.esquecer();
  }

  private esquecer(): void {
    this.geracao += 1;
    this.consulta = null;
    this.envio.descartar();
    this.depoisDoEnvio.set('livre');
  }

  private async tratar(desfecho: DesfechoDoComando): Promise<ResultadoDoEnvio | null> {
    if (desfecho === 'aceito') return this.aceitar();
    // A recusa do primeiro envio é resposta conhecida; a de uma repetição não é.
    if (desfecho === 'recusado' && !this.envio.semDesfecho()) return this.recusar();
    const semAcesso = this.acessoEncerrado || this.recusaDizQueOAcessoTerminou();
    return semAcesso ? this.concluir('sem-acesso') : this.consultarDeNovo();
  }

  private recusar(): ResultadoDoEnvio {
    this.consulta = null;
    const resultado = this.avisar('recusado');
    // Sem acesso, o que foi enviado não fica na memória depois de a tela saber da recusa.
    if (this.acessoEncerrado) this.envio.descartar();
    return resultado;
  }

  private aceitar(): ResultadoDoEnvio {
    this.consulta = null;
    if (!this.acessoEncerrado) return this.avisar('aceito');
    this.envio.descartar();
    this.depoisDoEnvio.set('registrado');
    return this.avisar('registrado');
  }

  private recusaDizQueOAcessoTerminou(): boolean {
    const problema = this.envio.recusa()?.problema;
    return !!problema && (this.operacao.recusaEncerraOAcesso?.(problema) ?? false);
  }

  private concluir(resposta: RespostaDaConsulta): ResultadoDoEnvio {
    const conclusao = this.acessoEncerrado && resposta !== 'registrado' ? 'sem-acesso' : resposta;
    if (ENCERRADAS.includes(conclusao)) this.envio.descartar();
    // A consulta leva o que foi enviado: só fica guardada enquanto pode ser feita de novo.
    if (!CONSULTA_DE_NOVO.includes(conclusao)) this.consulta = null;
    this.depoisDoEnvio.set(conclusao);
    return this.avisar(conclusao);
  }

  private avisar(resultado: ResultadoDoEnvio): ResultadoDoEnvio {
    this.reacao(resultado);
    return resultado;
  }
}
