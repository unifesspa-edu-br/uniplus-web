import { DOCUMENT, DestroyRef, Injectable, inject, signal } from '@angular/core';
import {
  ProblemI18nService,
  ReleituraEnquantoProcessa,
  SignedUploadClient,
  isApiOk,
  type ApiFailure,
  type ProblemDetails,
} from '@uniplus/shared-core/http';
import {
  comSituacaoConsultada,
  estadoPelaSituacao,
  EnvioDeArquivo,
  tipoDeMidiaDoPdf,
  type EstadoDoEnvio,
} from '@uniplus/shared-data/envio-de-documentos';
import {
  ArquivoAssinadoApi,
  DocumentoDoResultadoApi,
  StatusArquivoEnviadoCodigo,
  type ArquivoGeradoDoResultado,
  type DocumentoDoResultadoDto,
  type OrigemDoDocumento,
} from '@uniplus/shared-data/selecao';
import { firstValueFrom } from 'rxjs';
import { PedidosDoAssinado } from './pedidos-do-assinado';

const RITMO = {
  esperasEmMs: [5000, 10_000, 15_000, 30_000],
  limiteDeReleituras: 40,
  limiteDeFalhasSeguidas: 3,
};
const SITUACOES_CONCLUSIVAS = [
  StatusArquivoEnviadoCodigo.EM_VERIFICACAO,
  StatusArquivoEnviadoCodigo.CONFIRMADO,
  StatusArquivoEnviadoCodigo.RECUSADO,
];

/** No item do edital, o envio só é oferecido a quem abre os arquivos; na chamada, a quem vê a lista. */
export const envioExigeAbrir = (origem: OrigemDoDocumento): boolean => !('chamadaId' in origem);

/** A recusa de um envio que vale para o documento inteiro, e não só para o arquivo enviado. */
export type FimDoEnvio = 'documento-desatualizado' | 'resultado-publicado';

const RECUSA_DO_DOCUMENTO = 'uniplus.selecao.documento_do_resultado.';
const FINS_DO_ENVIO: ReadonlyMap<string, FimDoEnvio> = new Map([
  [`${RECUSA_DO_DOCUMENTO}documento_desatualizado`, 'documento-desatualizado'],
  [`${RECUSA_DO_DOCUMENTO}resultado_ja_publicado`, 'resultado-publicado'],
]);

export interface EstadoDoAssinado extends EstadoDoEnvio {
  readonly recusa?: ProblemDetails;
  readonly outroEnvioRegistrado?: boolean;
}

@Injectable()
export class EnvioDoAssinado {
  private readonly api = inject(ArquivoAssinadoApi);
  private readonly documentos = inject(DocumentoDoResultadoApi);
  private readonly upload = inject(SignedUploadClient);
  private readonly problemas = inject(ProblemI18nService);
  private readonly releitura = new ReleituraEnquantoProcessa(
    () => void this.reler(),
    inject(DOCUMENT),
    inject(DestroyRef),
    RITMO,
  );
  private geracao = 0;
  private leitura = 0;
  private origem: OrigemDoDocumento | null = null;
  private documentoId: string | null = null;
  private documentoRecebido: DocumentoDoResultadoDto | null = null;
  private readonly envios = new Map<string, EnvioDeArquivo>();
  private readonly pedidos = new Map<string, PedidosDoAssinado>();
  private emTransferencia: string | null = null;
  private readonly atual = signal<DocumentoDoResultadoDto | null>(null);
  private readonly estadoAtual = signal<ReadonlyMap<string, EstadoDoAssinado>>(new Map());
  private readonly semAcesso = signal<ApiFailure | null>(null);
  private readonly fim = signal<{ readonly motivo: FimDoEnvio } | null>(null);
  readonly documento = this.atual.asReadonly();
  /** A consulta do documento recusada com 403 ou 404. */
  readonly acessoRecusado = this.semAcesso.asReadonly();
  /** Um objeto novo a cada recusa, para a mesma recusa repetida também avisar. */
  readonly envioEncerrado = this.fim.asReadonly();
  readonly estado = this.estadoAtual.asReadonly();
  readonly parouDeAcompanhar = this.releitura.parou;

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.geracao++;
    });
  }

  abrir(origem: OrigemDoDocumento, documento: DocumentoDoResultadoDto): void {
    this.geracao++;
    this.releitura.parar();
    this.origem = origem;
    this.documentoId = documento.id;
    this.documentoRecebido = documento;
    this.atual.set(documento);
    this.semAcesso.set(null);
    this.fim.set(null);
    this.descartarEnvios();
    this.acompanhar(documento);
  }

  atualizarDocumento(documento: DocumentoDoResultadoDto): void {
    if (this.documentoId !== documento.id || this.documentoRecebido === documento) return;
    this.documentoRecebido = documento;
    if (documento.contaPodeAbrirArquivos === false) {
      this.atual.update((atual) => (atual ? { ...atual, contaPodeAbrirArquivos: false } : atual));
    }
    void this.reler();
  }

  async enviar(arquivoId: string, arquivo: File): Promise<void> {
    const documento = this.atual();
    const origem = this.origem;
    if (!documento || !origem || !this.podeEnviar(documento, arquivoId)) return;
    this.estadoAtual.update((estados) =>
      new Map(estados).set(arquivoId, { fase: 'iniciando', progress: 0 }),
    );
    this.envios.set(
      arquivoId,
      this.prepararEnvio({ origem, documentoId: documento.id, arquivoId }, arquivo),
    );
    await this.retomar(arquivoId);
  }

  private podeEnviar(documento: DocumentoDoResultadoDto, arquivoId: string): boolean {
    return (
      !this.semAcessoParaEnviar(documento) &&
      !this.emTransferencia &&
      !this.estadoAtual().get(arquivoId)?.confirmacaoIndefinida
    );
  }

  private semAcessoParaEnviar({ contaPodeAbrirArquivos }: DocumentoDoResultadoDto): boolean {
    const origem = this.origem;
    return contaPodeAbrirArquivos === false && origem !== null && envioExigeAbrir(origem);
  }

  private prepararEnvio(gerado: ArquivoGeradoDoResultado, arquivo: File): EnvioDeArquivo {
    const geracao = this.geracao;
    const pedidos = this.pedidos.get(gerado.arquivoId) ?? new PedidosDoAssinado(this.api, gerado);
    this.pedidos.set(gerado.arquivoId, pedidos);
    const envio: EnvioDeArquivo = new EnvioDeArquivo({
      pedidos,
      upload: this.upload,
      arquivo,
      tipoDeMidia: tipoDeMidiaDoPdf(arquivo.name),
      recusaDoFormato: 'O arquivo assinado precisa ser um PDF.',
      explicar: (problema) => this.explicarRecusa(gerado.arquivoId, problema),
      vale: () => this.geracao === geracao && this.envios.get(gerado.arquivoId) === envio,
    });
    return envio;
  }

  private explicarRecusa(arquivoId: string, problema: ProblemDetails): string {
    this.atualizarEstado(arquivoId, { recusa: problema });
    const motivo = FINS_DO_ENVIO.get(problema.code);
    if (motivo) this.fim.set({ motivo });
    return this.problemas.resolve(problema).title;
  }

  async retomar(arquivoId: string): Promise<void> {
    const envio = this.envios.get(arquivoId);
    const geracao = this.geracao;
    if (!envio || this.emTransferencia) return;
    this.emTransferencia = arquivoId;
    this.atualizarEstado(arquivoId, { recusa: undefined });
    await envio.executar({
      estado: () => this.estadoAtual().get(arquivoId),
      atualizar: (mudanca) => this.atualizarEstado(arquivoId, mudanca),
    });
    if (this.geracao === geracao) this.emTransferencia = null;
    if (this.geracao === geracao && envio.foiEntregueParaVerificacao)
      this.releitura.aoTerminarALeitura({ tipo: 'lida', emProcessamento: true });
    if (this.geracao === geracao) await this.reler();
  }

  descartarTentativa(arquivoId: string): void {
    if (this.emTransferencia || !this.estadoAtual().get(arquivoId)?.outroEnvioRegistrado) return;
    this.descartarEnvio(arquivoId);
  }

  private descartarEnvio(arquivoId: string): void {
    this.envios.delete(arquivoId);
    this.estadoAtual.update((atuais) => {
      const restantes = new Map(atuais);
      restantes.delete(arquivoId);
      return restantes;
    });
  }

  private atualizarEstado(arquivoId: string, mudanca: Partial<EstadoDoAssinado>): void {
    this.estadoAtual.update((atuais) => {
      const atual = atuais.get(arquivoId);
      return atual ? new Map(atuais).set(arquivoId, { ...atual, ...mudanca }) : atuais;
    });
  }

  async reler(): Promise<void> {
    const origem = this.origem;
    const documentoId = this.documentoId;
    if (!origem || !documentoId) return;
    const geracao = this.geracao;
    const leitura = ++this.leitura;
    const resposta = await firstValueFrom(this.documentos.consultar(origem, documentoId));
    if (geracao !== this.geracao || leitura !== this.leitura) return;
    if (!isApiOk(resposta)) return this.falharLeitura(resposta);
    this.semAcesso.set(null);
    this.atual.set(resposta.data);
    this.acompanhar(resposta.data);
  }

  consultarDeNovo(): void {
    this.releitura.recomecar();
    void this.reler();
  }

  private falharLeitura(falha: ApiFailure): void {
    const { status } = falha.problem;
    const recusada = status === 403 || status === 404;
    if (recusada) {
      this.geracao++;
      this.atual.set(null);
      this.descartarEnvios();
      this.semAcesso.set(falha);
    }
    this.releitura.aoTerminarALeitura({ tipo: recusada ? 'recusada' : 'falhou' });
  }

  private acompanhar(documento: DocumentoDoResultadoDto): void {
    if (this.retirarSemAcesso(documento)) return;
    for (const arquivo of documento.arquivos) this.atualizarPelaParte(arquivo);
    const emProcessamento = documento.arquivos.some(
      (parte) => parte.assinado?.situacao.codigo === StatusArquivoEnviadoCodigo.EM_VERIFICACAO,
    );
    this.releitura.aoTerminarALeitura({ tipo: 'lida', emProcessamento });
  }

  private retirarSemAcesso(documento: DocumentoDoResultadoDto): boolean {
    if (!this.semAcessoParaEnviar(documento)) return false;
    this.descartarEnvios();
    this.releitura.aoTerminarALeitura({ tipo: 'recusada' });
    return true;
  }

  private atualizarPelaParte(arquivo: DocumentoDoResultadoDto['arquivos'][number]): void {
    if (this.emTransferencia === arquivo.id) return;
    const estado = this.estadoAtual().get(arquivo.id);
    const assinado = arquivo.assinado;
    if (!estado || !assinado) return;
    if (this.tratarSubstituicao(arquivo, estado)) return;
    if (this.reconciliarConfirmacao(arquivo.id, estado, assinado)) return;
    const { situacao: status, mensagem } = assinado;
    this.estadoAtual.update((atuais) =>
      new Map(atuais).set(
        arquivo.id,
        comSituacaoConsultada(estado, [{ id: assinado.id, status, mensagem }]),
      ),
    );
  }

  private reconciliarConfirmacao(
    arquivoId: string,
    estado: EstadoDoAssinado,
    assinado: NonNullable<DocumentoDoResultadoDto['arquivos'][number]['assinado']>,
  ): boolean {
    if (!this.situacaoEncerraConfirmacaoIndefinida(estado, assinado)) return false;
    this.envios.delete(arquivoId);
    this.atualizarEstado(arquivoId, {
      ...estadoPelaSituacao({ status: assinado.situacao, mensagem: assinado.mensagem }),
      recusa: undefined,
      outroEnvioRegistrado: false,
    });
    return true;
  }

  private situacaoEncerraConfirmacaoIndefinida(
    estado: EstadoDoAssinado,
    assinado: NonNullable<DocumentoDoResultadoDto['arquivos'][number]['assinado']>,
  ): boolean {
    return (
      !!estado.confirmacaoIndefinida &&
      estado.documentoAPublicarId === assinado.id &&
      SITUACOES_CONCLUSIVAS.includes(assinado.situacao.codigo)
    );
  }

  private tratarSubstituicao(
    arquivo: DocumentoDoResultadoDto['arquivos'][number],
    estado: EstadoDoAssinado,
  ): boolean {
    if (!this.foiSubstituido(arquivo, estado)) return false;
    if (estado.confirmacaoIndefinida) {
      this.atualizarEstado(arquivo.id, { outroEnvioRegistrado: true });
      return true;
    }
    this.descartarEnvio(arquivo.id);
    return true;
  }

  private foiSubstituido(
    arquivo: DocumentoDoResultadoDto['arquivos'][number],
    estado: EstadoDoAssinado,
  ): boolean {
    const id = estado.documentoAPublicarId;
    return (
      !!id &&
      !!arquivo.assinado &&
      arquivo.assinado.id !== id &&
      arquivo.assinadoConfirmado?.id !== id
    );
  }

  private descartarEnvios(): void {
    this.geracao++;
    this.envios.clear();
    this.pedidos.clear();
    this.emTransferencia = null;
    this.estadoAtual.set(new Map());
  }
}
