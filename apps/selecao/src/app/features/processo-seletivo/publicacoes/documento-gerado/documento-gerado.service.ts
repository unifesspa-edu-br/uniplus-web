import { DOCUMENT, DestroyRef, Injectable, inject, signal } from '@angular/core';
import {
  ChaveDeSubstituicao,
  ProblemI18nService,
  ReleituraEnquantoProcessa,
  STATUS_HTTP,
  comChave,
  isApiOk,
  type ApiFailure,
  type ApiResult,
  type ProblemDetails,
  type RespostaDoComando,
} from '@uniplus/shared-core/http';
import {
  DocumentoDoResultadoApi,
  SituacaoDoDocumentoDoResultadoCodigo,
  type DocumentoDoResultadoDto,
  type OrigemDoDocumento,
} from '@uniplus/shared-data/selecao';
import { firstValueFrom } from 'rxjs';

import { LeiturasEmOrdem } from '../../leitura';

/** A espera antes de cada releitura do documento em geração, e quando desistir de esperar. */
const RITMO_DA_GERACAO = {
  esperasEmMs: [5000, 10_000, 15_000, 30_000],
  limiteDeReleituras: 40,
  limiteDeFalhasSeguidas: 3,
};

/** O documento que o sistema gera: pede a geração, lê a situação e acompanha até terminar. */
@Injectable()
export class DocumentoGerado {
  private readonly api = inject(DocumentoDoResultadoApi);
  private readonly problemI18n = inject(ProblemI18nService);
  private readonly leituras = new LeiturasEmOrdem();
  /** Uma por origem: a resposta atrasada da anterior não mexe na chave da que está aberta. */
  private chave = new ChaveDeSubstituicao();
  private readonly releitura = new ReleituraEnquantoProcessa(
    () => void this.ler(),
    inject(DOCUMENT),
    inject(DestroyRef),
    RITMO_DA_GERACAO,
  );
  private origem: OrigemDoDocumento | null = null;
  private documentoId: string | null = null;
  /** Do pedido que ficou sem confirmação: o documento que a tela seguia quando ele saiu. */
  private pedidoSemConfirmacao: { readonly documentoSeguido: string | null } | null = null;

  private readonly ultimoDocumento = signal<DocumentoDoResultadoDto | null>(null);
  private readonly emPedido = signal(false);
  private readonly emLeitura = signal(false);
  private readonly recusa = signal<ProblemDetails | null>(null);
  private readonly falha = signal<string | null>(null);
  private readonly semAcesso = signal<ApiFailure | null>(null);

  readonly documento = this.ultimoDocumento.asReadonly();
  /** A geração foi pedida e a resposta ainda não chegou. */
  readonly pedindo = this.emPedido.asReadonly();
  readonly lendoDocumento = this.emLeitura.asReadonly();
  readonly recusaDaGeracao = this.recusa.asReadonly();
  readonly falhaDoDocumento = this.falha.asReadonly();
  /** O pedido ou a consulta recusados com 403 ou 404: a conta deixou de ver o documento. */
  readonly acessoRecusado = this.semAcesso.asReadonly();
  readonly parouDeAcompanhar = this.releitura.parou;

  constructor() {
    // Uma resposta que chega depois de a tela sair não agenda outra releitura.
    inject(DestroyRef).onDestroy(() => this.leituras.descartar());
  }

  abrir(origem: OrigemDoDocumento): void {
    this.origem = origem;
    this.esquecer();
    this.chave = new ChaveDeSubstituicao();
    this.pedidoSemConfirmacao = null;
    this.emPedido.set(false);
    this.recusa.set(null);
  }

  /** Passa a mostrar o documento informado; o de outro identificador sai da tela. */
  seguir(documentoId: string | null): void {
    if (documentoId !== this.documentoId) this.esquecer();
    this.documentoId = documentoId;
    this.confirmarOPedidoPelo(documentoId);
  }

  /**
   * Mostra o documento que veio junto com outra consulta, e segue a geração dele. Com um pedido em
   * curso não vale; a leitura que já corria é anterior a esta resposta.
   */
  mostrar(documento: DocumentoDoResultadoDto | null): void {
    if (this.emPedido() || this.voltariaAGeracao(documento)) return;
    this.leituras.descartar();
    this.emLeitura.set(false);
    this.seguir(documento?.id ?? null);
    if (documento !== null) this.adotar(documento);
  }

  esquecer(): void {
    this.documentoId = null;
    this.releitura.parar();
    this.leituras.descartar();
    this.ultimoDocumento.set(null);
    this.falha.set(null);
    this.semAcesso.set(null);
    this.emLeitura.set(false);
  }

  esquecerRecusa(): void {
    this.recusa.set(null);
  }

  async ler(): Promise<void> {
    const origem = this.origem;
    const documentoId = this.documentoId;
    if (origem === null || documentoId === null || this.emPedido()) return;
    const aindaVale = this.leituras.iniciar();
    this.emLeitura.set(true);
    const resposta = await firstValueFrom(this.api.consultar(origem, documentoId));
    if (!aindaVale()) return;
    this.receber(resposta);
    this.emLeitura.set(false);
  }

  /** @returns a resposta do pedido; `null` quando ele não foi feito ou já não interessa. */
  async gerar(): Promise<RespostaDoComando<DocumentoDoResultadoDto> | null> {
    const origem = this.origem;
    if (origem === null || this.emPedido()) return null;
    const aindaVale = this.comecarPedido();
    const documentoSeguido = this.documentoId;
    const resposta = await comChave(this.chave, origem, (contexto) =>
      this.api.pedirGeracao(origem, contexto),
    );
    if (!aindaVale()) return null;
    this.emPedido.set(false);
    this.pedidoSemConfirmacao = resposta.inconclusiva ? { documentoSeguido } : null;
    this.acompanharPedido(resposta.resultado);
    return resposta;
  }

  /** A pessoa pede a situação: a consulta falhou, ou a tela desistiu de esperar. */
  async atualizarDocumento(): Promise<void> {
    this.falha.set(null);
    this.releitura.recomecar();
    await this.ler();
  }

  /** O documento que saiu da geração não volta a ela: a resposta que o diz em geração é anterior. */
  private voltariaAGeracao(recebido: DocumentoDoResultadoDto | null): boolean {
    const atual = this.ultimoDocumento();
    if (atual === null || atual.id !== recebido?.id) return false;
    const { EM_GERACAO } = SituacaoDoDocumentoDoResultadoCodigo;
    return atual.situacao.codigo !== EM_GERACAO && recebido.situacao.codigo === EM_GERACAO;
  }

  /**
   * Um documento que não existia quando o pedido saiu é a confirmação que faltou: com a mesma
   * chave, a API repetiria a resposta dele em vez de gerar outro.
   */
  private confirmarOPedidoPelo(documentoId: string | null): void {
    const pedido = this.pedidoSemConfirmacao;
    if (pedido === null || documentoId === null || documentoId === pedido.documentoSeguido) return;
    this.pedidoSemConfirmacao = null;
    this.chave.renovar();
  }

  private comecarPedido(): () => boolean {
    this.emPedido.set(true);
    this.emLeitura.set(false);
    this.recusa.set(null);
    this.semAcesso.set(null);
    return this.leituras.iniciar();
  }

  private acompanharPedido(resultado: ApiResult<DocumentoDoResultadoDto>): void {
    if (!isApiOk(resultado)) return this.recusarPedido(resultado);
    this.releitura.recomecar();
    this.documentoId = resultado.data.id;
    this.receber(resultado);
  }

  private recusarPedido(resposta: ApiFailure): void {
    this.recusa.set(resposta.problem);
    if (semAcessoAoDocumento(resposta.problem)) this.semAcesso.set(resposta);
  }

  private receber(resposta: ApiResult<DocumentoDoResultadoDto>): void {
    if (!isApiOk(resposta)) return this.falharDocumento(resposta);
    this.adotar(resposta.data);
  }

  private adotar(documento: DocumentoDoResultadoDto): void {
    this.falha.set(null);
    this.ultimoDocumento.set(documento);
    const emGeracao = SituacaoDoDocumentoDoResultadoCodigo.EM_GERACAO;
    const emProcessamento = documento.situacao.codigo === emGeracao;
    this.releitura.aoTerminarALeitura({ tipo: 'lida', emProcessamento });
  }

  private falharDocumento(resposta: ApiFailure): void {
    this.falha.set(this.problemI18n.resolve(resposta.problem).title);
    const recusada = semAcessoAoDocumento(resposta.problem);
    if (recusada) {
      this.ultimoDocumento.set(null);
      this.semAcesso.set(resposta);
    }
    this.releitura.aoTerminarALeitura({ tipo: recusada ? 'recusada' : 'falhou' });
  }
}

function semAcessoAoDocumento({ status }: ProblemDetails): boolean {
  return status === STATUS_HTTP.SEM_PERMISSAO || status === STATUS_HTTP.NAO_ENCONTRADO;
}
