import { DOCUMENT, DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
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
  DocumentosEAtosDoProcessoApi,
  SituacaoDoDocumentoDoResultadoCodigo,
  type DocumentoDoResultadoDto,
  type ImpedimentosDaPublicacaoDto,
  type ItemDoResultado,
} from '@uniplus/shared-data/selecao';
import { firstValueFrom } from 'rxjs';

import { LeiturasEmOrdem } from '../../leitura';
import { itensDaConsulta, nomeDoProduto } from '../previstos-do-edital';

/** A espera antes de cada releitura do documento em geração, e quando desistir de esperar. */
const RITMO_DA_GERACAO = {
  esperasEmMs: [5000, 10_000, 15_000, 30_000],
  limiteDeReleituras: 40,
  limiteDeFalhasSeguidas: 3,
};

/** Repetir a conferência não muda a resposta: sem acesso, item inexistente ou que não se aplica. */
const RECUSAS_DEFINITIVAS: readonly number[] = [403, 404, 422];

/**
 * O que a tela do resultado sabe de um item: o que impede publicá-lo e o documento que o sistema
 * gera para ele. Quem decide o que se pode fazer é a API; aqui só se lê, pede e acompanha.
 */
@Injectable()
export class SituacaoDoResultado {
  private readonly api = inject(DocumentoDoResultadoApi);
  private readonly processos = inject(DocumentosEAtosDoProcessoApi);
  private readonly problemI18n = inject(ProblemI18nService);
  private readonly conferencias = new LeiturasEmOrdem();
  private readonly leiturasDoDocumento = new LeiturasEmOrdem();
  /** Uma por item: a resposta atrasada do item anterior não mexe na chave do que está aberto. */
  private chave = new ChaveDeSubstituicao();
  private readonly releitura = new ReleituraEnquantoProcessa(
    () => void this.lerDocumento(),
    inject(DOCUMENT),
    inject(DestroyRef),
    RITMO_DA_GERACAO,
  );
  private item: ItemDoResultado | null = null;
  private documentoId: string | null = null;

  private readonly conferido = signal<ImpedimentosDaPublicacaoDto | null>(null);
  private readonly emConferencia = signal(false);
  private readonly falhaAoConferir = signal<string | null>(null);
  private readonly recusaAoConferir = signal<string | null>(null);
  private readonly ultimoDocumento = signal<DocumentoDoResultadoDto | null>(null);
  private readonly emPedido = signal(false);
  private readonly emLeitura = signal(false);
  private readonly recusa = signal<ProblemDetails | null>(null);
  private readonly falha = signal<string | null>(null);
  private readonly nome = signal<string | null>(null);

  /** A última conferência lida; continua na tela enquanto se confere de novo. */
  readonly impedimentos = this.conferido.asReadonly();
  readonly conferindo = this.emConferencia.asReadonly();
  readonly falhaDaConferencia = this.falhaAoConferir.asReadonly();
  readonly recusaDaConferencia = this.recusaAoConferir.asReadonly();
  readonly documento = this.ultimoDocumento.asReadonly();
  /** A geração foi pedida e a resposta ainda não chegou. */
  readonly pedindo = this.emPedido.asReadonly();
  readonly lendoDocumento = this.emLeitura.asReadonly();
  readonly recusaDaGeracao = this.recusa.asReadonly();
  readonly falhaDoDocumento = this.falha.asReadonly();
  readonly nomeDoItem = this.nome.asReadonly();
  readonly parouDeAcompanhar = this.releitura.parou;
  /** Uma conferência e um pedido de geração não correm juntos. */
  readonly ocupado = computed(() => this.emPedido() || this.emConferencia());

  /** Há um documento pedido que a tela ainda não leu. */
  readonly documentoPorLer = computed(
    () => this.ultimoDocumento() === null && (this.conferido()?.documento ?? null) !== null,
  );

  /** A conferência não vale mais: a geração foi recusada ou o documento mudou depois dela. */
  readonly conferenciaVencida = computed(() => {
    if (this.recusa() !== null) return true;
    const documento = this.ultimoDocumento();
    const conferencia = this.conferido();
    if (conferencia === null || documento === null) return false;
    if (documento.situacao.codigo === SituacaoDoDocumentoDoResultadoCodigo.EM_GERACAO) return false;
    const visto = conferencia.documento;
    return visto?.id !== documento.id || visto.situacao.codigo !== documento.situacao.codigo;
  });

  constructor() {
    // Uma resposta que chega depois de a tela sair não agenda outra releitura.
    inject(DestroyRef).onDestroy(() => {
      this.conferencias.descartar();
      this.leiturasDoDocumento.descartar();
    });
  }

  async abrir(item: ItemDoResultado): Promise<void> {
    this.item = item;
    this.conferencias.descartar();
    this.esquecerDocumento();
    this.chave = new ChaveDeSubstituicao();
    this.conferido.set(null);
    this.emConferencia.set(false);
    this.emPedido.set(false);
    this.recusa.set(null);
    this.nome.set(null);
    await Promise.all([this.conferir(), this.lerNomeDoItem(item)]);
  }

  async conferir(): Promise<void> {
    const item = this.item;
    if (item === null || this.ocupado()) return;
    const aindaVale = this.comecarConferencia();
    const resposta = await firstValueFrom(this.api.consultarImpedimentos(item));
    if (!aindaVale()) return;
    this.emConferencia.set(false);
    if (!isApiOk(resposta)) return this.recusarConferencia(resposta.problem);
    this.receberConferencia(resposta.data);
    await this.lerDocumento();
  }

  async gerar(): Promise<void> {
    const item = this.item;
    if (item === null || this.ocupado()) return;
    const aindaVale = this.comecarPedido();
    const { resultado } = await comChave(this.chave, item, (contexto) =>
      this.api.pedirGeracao(item, contexto),
    );
    if (!aindaVale()) return;
    this.emPedido.set(false);
    this.acompanharPedido(resultado);
  }

  /** A pessoa pede a situação: a consulta falhou, ou a tela desistiu de esperar. */
  async atualizarDocumento(): Promise<void> {
    this.falha.set(null);
    this.releitura.recomecar();
    await this.lerDocumento();
  }

  private comecarConferencia(): () => boolean {
    this.emConferencia.set(true);
    this.falhaAoConferir.set(null);
    this.recusaAoConferir.set(null);
    this.recusa.set(null);
    return this.conferencias.iniciar();
  }

  private comecarPedido(): () => boolean {
    this.emPedido.set(true);
    this.emLeitura.set(false);
    this.recusa.set(null);
    return this.leiturasDoDocumento.iniciar();
  }

  private receberConferencia(dados: ImpedimentosDaPublicacaoDto): void {
    this.conferido.set(dados);
    const documentoId = dados.documento?.id ?? null;
    if (documentoId !== this.documentoId) this.esquecerDocumento();
    this.documentoId = documentoId;
  }

  private recusarConferencia(problema: ProblemDetails): void {
    const mensagem = this.problemI18n.resolve(problema).title;
    if (!RECUSAS_DEFINITIVAS.includes(problema.status)) return this.falhaAoConferir.set(mensagem);
    // Sem poder conferir, o que já estava na tela não serve de base para ação alguma.
    this.conferido.set(null);
    this.esquecerDocumento();
    this.recusaAoConferir.set(mensagem);
  }

  private esquecerDocumento(): void {
    this.documentoId = null;
    this.releitura.parar();
    this.leiturasDoDocumento.descartar();
    this.ultimoDocumento.set(null);
    this.falha.set(null);
    this.emLeitura.set(false);
  }

  private async lerDocumento(): Promise<void> {
    const item = this.item;
    const documentoId = this.documentoId;
    if (item === null || documentoId === null || this.emPedido()) return;
    const aindaVale = this.leiturasDoDocumento.iniciar();
    this.emLeitura.set(true);
    const resposta = await firstValueFrom(this.api.consultar(item, documentoId));
    if (!aindaVale()) return;
    this.receber(resposta);
    this.emLeitura.set(false);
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
    this.releitura.aoTerminarALeitura({ tipo: recusada ? 'recusada' : 'falhou' });
  }

  /** Só dá nome à página: sem ele, o resto da tela continua valendo. */
  private async lerNomeDoItem(item: ItemDoResultado): Promise<void> {
    const resposta = await firstValueFrom(
      this.processos.obterProdutosPrevistos(item.processoSeletivoId),
    );
    if (this.item !== item || !isApiOk(resposta)) return;
    const previsto = itensDaConsulta(resposta.data).find(({ id }) => id === item.produtoId);
    this.nome.set(previsto === undefined ? null : nomeDoProduto(previsto));
  }
}
