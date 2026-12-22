import { type HttpContext } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import type { Observable } from 'rxjs';
import {
  type ApiFailure,
  type ApiResult,
  ChaveDeSubstituicao,
  type RespostaDoComando,
  comChave,
} from '@uniplus/shared-core/http';
import { CODIGO_ESPERA_ESGOTADA } from '@uniplus/shared-core/idempotency';
import {
  type IdentificacaoDoRecurso,
  type ReciboDoRecursoDto,
  type RecursoRequest,
  RecursosDaInscricaoApi,
} from '@uniplus/shared-data/selecao';
import type { ErroDoServidor } from '@uniplus/shared-inscricao/formulario';
import { AnunciadorAoLeitorDeTela } from '@uniplus/shared-ui/components';

import type { RecusaGeral } from '../formulario/gravacao-da-inscricao.tipo';
import { juntarTextos } from '../formulario/recusas-da-inscricao';
import { type PreenchimentoDoRecurso, corpoDoRecurso } from './corpo-do-recurso';
import { decisoesDoEnvio, nomeDaDecisao } from './decisoes-do-recurso';
import { LeituraDoRecurso } from './leitura-do-recurso';
import {
  type ConteudoEnviado,
  RECUSAS_POR_VERSAO_ANTERIOR,
  type RecusasDoRecurso,
  recusasDoRecurso,
} from './recusas-do-recurso';
import {
  AVISO_SEM_CONFERENCIA,
  type EnvioRecebido,
  RECUSA_POR_OUTRA_OPERACAO,
  RECUSA_SEM_RECURSO_GRAVADO,
  TEXTO_NAO_ENVIADO,
  anuncioDasRecusas,
  avisoDaVersaoEncontrada,
  recusaComMotivo,
  recusaSemConfirmacao,
  textoDoEnvioRecebido,
} from './textos-do-envio-do-recurso';

export type OperacaoDoRecurso = 'enviando' | 'conferindo';

/**
 * O que a tela precisa dizer sobre a situação do recurso depois de um envio que não foi gravado:
 * há outra versão gravada; não deu para conferir qual é a última; ou não cabe mais envio.
 */
export type AvisoDoEnvio =
  | { readonly tipo: 'versaoGravada'; readonly texto: string; readonly versao: number }
  | { readonly tipo: 'semConferencia'; readonly texto: string }
  | {
      readonly tipo: 'encerrado';
      readonly texto: string;
      readonly outrasRecusas: readonly string[];
    };

const MOTIVOS_DE_ESPERA: Readonly<Record<OperacaoDoRecurso, string>> = {
  enviando: 'O recurso está sendo enviado.',
  conferindo: 'Estamos conferindo a última versão enviada.',
};

interface PedidoDeEnvio {
  readonly identificacao: IdentificacaoDoRecurso;
  readonly corpo: RecursoRequest;
  /** O ETag da última versão; nulo na apresentação. */
  readonly eTag: string | null;
  readonly enviado: ConteudoEnviado;
}

/**
 * O envio do recurso, na apresentação e na alteração. Nada do que a pessoa escreveu sai da memória da
 * página nem é trocado por aqui: a recusa e a falha deixam o preenchimento como está. Provido pela página.
 */
@Injectable()
export class EnvioDoRecurso {
  private readonly api = inject(RecursosDaInscricaoApi);
  private readonly leitura = inject(LeituraDoRecurso);
  /**
   * A chave acompanha o processo, o prazo, o corpo e a versão: repetir o mesmo envio depois de uma
   * resposta perdida não cria outra versão.
   */
  private readonly chave = new ChaveDeSubstituicao();
  private envioSemResposta = false;

  readonly anuncio = new AnunciadorAoLeitorDeTela();
  readonly operacao = signal<OperacaoDoRecurso | null>(null);
  readonly aviso = signal<AvisoDoEnvio | null>(null);
  readonly recusaGeral = signal<RecusaGeral | null>(null);
  readonly recusasDasDecisoes = signal<readonly string[]>([]);
  readonly errosDoServidor = signal<readonly ErroDoServidor[]>([]);
  readonly recebido = signal<EnvioRecebido | null>(null);

  /** Se cabe mostrar o botão de enviar. Ele pode estar indisponível por um motivo passageiro. */
  readonly aceitaEnvio = computed(
    () =>
      this.leitura.partida() !== null &&
      this.leitura.modo() !== 'soLeitura' &&
      this.recebido() === null,
  );
  /** Por que o botão de enviar não pode ser usado agora; nulo quando pode. */
  readonly motivoDaIndisponibilidade = computed(() => {
    const operacao = this.operacao();
    if (operacao !== null) return MOTIVOS_DE_ESPERA[operacao];
    const aviso = this.aviso();
    return aviso?.tipo === 'semConferencia' ? aviso.texto : null;
  });

  async enviar(preenchimento: PreenchimentoDoRecurso): Promise<void> {
    if (!this.aceitaEnvio() || this.motivoDaIndisponibilidade() !== null) return;
    const pedido = this.montarPedido(preenchimento);
    if (pedido === null) return;
    this.recomecar();
    const resposta = await this.transmitir(pedido).catch(() => null);
    if (resposta === null) return this.tratarFaltaDeResposta(null);
    const { resultado, inconclusiva } = resposta;
    if (resultado.ok) return this.concluir(resultado.data, pedido);
    if (inconclusiva) return this.tratarFaltaDeResposta(resultado.problem.code);
    await this.tratarRecusa(resultado, pedido.enviado);
  }

  /** Confere de novo a última versão enviada, depois de a conferência ter falhado. */
  async tentarConferirDeNovo(): Promise<void> {
    if (this.aviso()?.tipo === 'semConferencia' && this.operacao() === null)
      await this.conferirVersaoGravada();
  }

  /** A pessoa mudou as decisões marcadas: a recusa das anteriores não vale mais. */
  esquecerRecusasDasDecisoes(): void {
    this.recusasDasDecisoes.set([]);
  }

  private montarPedido(preenchimento: PreenchimentoDoRecurso): PedidoDeEnvio | null {
    const identificacao = this.leitura.identificacao();
    const formulario = this.leitura.partida()?.formulario;
    if (!identificacao || !formulario) return null;
    const decisoes = this.decisoesAEnviar(preenchimento);
    const contestaveis = this.leitura.decisoesContestaveis();
    const nomesDasDecisoes = decisoes.map((d) => nomeDaDecisao(contestaveis, d));
    return {
      identificacao,
      corpo: corpoDoRecurso(formulario, preenchimento, decisoes),
      eTag: this.leitura.eTag(),
      enviado: { formulario, simulacao: preenchimento.simulacao, nomesDasDecisoes },
    };
  }

  private decisoesAEnviar({ decisoesMarcadas }: PreenchimentoDoRecurso) {
    return decisoesDoEnvio(
      this.leitura.contestadasNoGravado(),
      this.leitura.decisoesMarcaveis(),
      decisoesMarcadas,
    );
  }

  /** Começa um envio: tudo o que o anterior deixou na tela some. */
  private recomecar(): void {
    this.operacao.set('enviando');
    this.aviso.set(null);
    this.recusaGeral.set(null);
    this.recusasDasDecisoes.set([]);
    this.errosDoServidor.set([]);
    this.anuncio.dizer('');
  }

  private transmitir(pedido: PedidoDeEnvio): Promise<RespostaDoComando<ReciboDoRecursoDto>> {
    const { identificacao, corpo, eTag } = pedido;
    const { processoSeletivoId, prazoDeRecursoId } = identificacao;
    return comChave(this.chave, [processoSeletivoId, prazoDeRecursoId, corpo, eTag], (contexto) =>
      this.chamar(pedido, contexto),
    );
  }

  private chamar(
    { identificacao, corpo, eTag }: PedidoDeEnvio,
    contexto: HttpContext,
  ): Observable<ApiResult<ReciboDoRecursoDto>> {
    return eTag === null
      ? this.api.apresentar(identificacao, corpo, contexto)
      : this.api.alterar(identificacao, corpo, eTag, contexto);
  }

  /** A alteração com o mesmo conteúdo devolve a versão que já valia: nada foi alterado. */
  private concluir(recibo: ReciboDoRecursoDto, { eTag }: PedidoDeEnvio): void {
    const mesmaVersao = recibo.versao === this.leitura.versaoGravada()?.numero;
    const efeito = eTag === null ? 'apresentado' : mesmaVersao ? 'semMudanca' : 'alterado';
    const recebido: EnvioRecebido = { recibo, efeito };
    this.envioSemResposta = false;
    this.operacao.set(null);
    this.recebido.set(recebido);
    this.anuncio.dizer(textoDoEnvioRecebido(recebido));
  }

  private tratarFaltaDeResposta(codigo: string | null): void {
    this.envioSemResposta = true;
    this.operacao.set(null);
    this.mostrarRecusaGeral(recusaSemConfirmacao(codigo));
  }

  private async tratarRecusa(falha: ApiFailure, enviado: ConteudoEnviado): Promise<void> {
    if (RECUSAS_POR_VERSAO_ANTERIOR.has(falha.problem.code)) return this.conferirVersaoGravada();
    // O formulário volta a aceitar foco antes de as recusas o levarem ao campo recusado.
    this.operacao.set(null);
    if (falha.problem.code === CODIGO_ESPERA_ESGOTADA)
      return this.mostrarRecusaGeral(RECUSA_POR_OUTRA_OPERACAO);
    this.mostrarRecusas(recusasDoRecurso(falha.problem, enviado));
  }

  private mostrarRecusas(recusas: RecusasDoRecurso): void {
    if (recusas.foraDoPrazo) {
      this.leitura.encerrarPrazo();
      return this.avisarEncerramento(recusas.emTexto);
    }
    const motivo = juntarTextos(recusas.gerais);
    const geral = motivo === null ? null : recusaComMotivo(motivo);
    this.errosDoServidor.set(recusas.doFormulario);
    this.recusasDasDecisoes.set(recusas.dasDecisoes);
    this.recusaGeral.set(geral);
    const quantidade = recusas.doFormulario.length + recusas.dasDecisoes.length;
    this.anuncio.dizer(anuncioDasRecusas(quantidade, geral));
  }

  private mostrarRecusaGeral(recusa: RecusaGeral): void {
    this.recusaGeral.set(recusa);
    this.anuncio.dizer(anuncioDasRecusas(0, recusa));
  }

  private async conferirVersaoGravada(): Promise<void> {
    const conhecida = this.leitura.versaoGravada()?.numero ?? null;
    this.operacao.set('conferindo');
    this.aviso.set(null);
    const conferida = await this.leitura.relerGravado();
    this.operacao.set(null);
    if (conferida) this.avisarVersaoGravada(conhecida);
    else this.avisar({ tipo: 'semConferencia', texto: AVISO_SEM_CONFERENCIA });
  }

  private avisarVersaoGravada(conhecida: number | null): void {
    if (this.leitura.modo() === 'soLeitura') return this.avisarEncerramento([]);
    const atual = this.leitura.versaoGravada();
    if (atual === null) return this.mostrarRecusaGeral(RECUSA_SEM_RECURSO_GRAVADO);
    const mudou = atual.numero !== conhecida;
    const podeSerDestaPagina = this.envioSemResposta;
    this.envioSemResposta = false;
    const texto = avisoDaVersaoEncontrada({ atual, mudou, podeSerDestaPagina });
    this.avisar({ tipo: 'versaoGravada', texto, versao: atual.numero });
  }

  /**
   * O botão de enviar sai da tela, e a página leva o foco ao aviso: é o foco que faz o leitor de tela o
   * ler, e um anúncio repetiria o texto.
   */
  private avisarEncerramento(outrasRecusas: readonly string[]): void {
    const texto = juntarTextos([this.leitura.avisoDeSoLeitura(), TEXTO_NAO_ENVIADO]);
    this.aviso.set({ tipo: 'encerrado', texto: texto ?? TEXTO_NAO_ENVIADO, outrasRecusas });
  }

  private avisar(aviso: AvisoDoEnvio): void {
    this.aviso.set(aviso);
    this.anuncio.dizer(aviso.texto);
  }
}
