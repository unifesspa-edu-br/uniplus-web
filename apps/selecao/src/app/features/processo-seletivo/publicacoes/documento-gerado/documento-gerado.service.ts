import { DOCUMENT, DestroyRef, Injectable, inject, signal } from '@angular/core';
import {
  ChaveDeSubstituicao,
  ProblemI18nService,
  ReleituraEnquantoProcessa,
  comChave,
  isApiOk,
  type ApiResult,
  type ProblemDetails,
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

  private readonly ultimoDocumento = signal<DocumentoDoResultadoDto | null>(null);
  private readonly emPedido = signal(false);
  private readonly emLeitura = signal(false);
  private readonly recusa = signal<ProblemDetails | null>(null);
  private readonly falha = signal<string | null>(null);

  readonly documento = this.ultimoDocumento.asReadonly();
  /** A geração foi pedida e a resposta ainda não chegou. */
  readonly pedindo = this.emPedido.asReadonly();
  readonly lendoDocumento = this.emLeitura.asReadonly();
  readonly recusaDaGeracao = this.recusa.asReadonly();
  readonly falhaDoDocumento = this.falha.asReadonly();
  readonly parouDeAcompanhar = this.releitura.parou;

  constructor() {
    // Uma resposta que chega depois de a tela sair não agenda outra releitura.
    inject(DestroyRef).onDestroy(() => this.leituras.descartar());
  }

  abrir(origem: OrigemDoDocumento): void {
    this.origem = origem;
    this.esquecer();
    this.chave = new ChaveDeSubstituicao();
    this.emPedido.set(false);
    this.recusa.set(null);
  }

  /** Passa a mostrar o documento informado; o de outro identificador sai da tela. */
  seguir(documentoId: string | null): void {
    if (documentoId !== this.documentoId) this.esquecer();
    this.documentoId = documentoId;
  }

  esquecer(): void {
    this.documentoId = null;
    this.releitura.parar();
    this.leituras.descartar();
    this.ultimoDocumento.set(null);
    this.falha.set(null);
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

  async gerar(): Promise<void> {
    const origem = this.origem;
    if (origem === null || this.emPedido()) return;
    const aindaVale = this.comecarPedido();
    const { resultado } = await comChave(this.chave, origem, (contexto) =>
      this.api.pedirGeracao(origem, contexto),
    );
    if (!aindaVale()) return;
    this.emPedido.set(false);
    this.acompanharPedido(resultado);
  }

  /** A pessoa pede a situação: a consulta falhou, ou a tela desistiu de esperar. */
  async atualizarDocumento(): Promise<void> {
    this.falha.set(null);
    this.releitura.recomecar();
    await this.ler();
  }

  private comecarPedido(): () => boolean {
    this.emPedido.set(true);
    this.emLeitura.set(false);
    this.recusa.set(null);
    return this.leituras.iniciar();
  }

  private acompanharPedido(resultado: ApiResult<DocumentoDoResultadoDto>): void {
    if (!isApiOk(resultado)) return this.recusa.set(resultado.problem);
    this.releitura.recomecar();
    this.documentoId = resultado.data.id;
    this.receber(resultado);
  }

  private receber(resposta: ApiResult<DocumentoDoResultadoDto>): void {
    if (!isApiOk(resposta)) return this.falharDocumento(resposta.problem);
    this.falha.set(null);
    this.ultimoDocumento.set(resposta.data);
    const emGeracao = SituacaoDoDocumentoDoResultadoCodigo.EM_GERACAO;
    const emProcessamento = resposta.data.situacao.codigo === emGeracao;
    this.releitura.aoTerminarALeitura({ tipo: 'lida', emProcessamento });
  }

  private falharDocumento(problema: ProblemDetails): void {
    this.falha.set(this.problemI18n.resolve(problema).title);
    const recusada = problema.status === 403 || problema.status === 404;
    if (recusada) this.ultimoDocumento.set(null);
    this.releitura.aoTerminarALeitura({ tipo: recusada ? 'recusada' : 'falhou' });
  }
}
