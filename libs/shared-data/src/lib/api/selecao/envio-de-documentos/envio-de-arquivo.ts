import {
  isApiOk,
  type ProblemDetails,
  destinoExpirado,
  exigirEtagDoEnvio,
  type EnvioComEtag,
  type EnvioFalhou,
  falhaDoArmazenamento,
  ProblemI18nService,
  enviarAoStorage,
  type SignedUploadClient,
} from '@uniplus/shared-core/http';

import type { IniciarEnvioDoDocumentoAPublicarDto } from '@uniplus/shared-data/selecao';
import type { PedidosDoArquivo } from './rotas-do-envio';
import { estadoPelaSituacao } from './situacao-do-documento-a-publicar';

/**
 * Fase do envio de um arquivo, na ordem em que a API a executa: registro com URL pré-assinada
 * (`iniciando`), arquivo direto ao storage (`enviando`), leitura do objeto para validar e selar
 * (`confirmando`) e verificação do conteúdo (`verificando`). Guardar a fase permite retomar do
 * ponto certo depois de uma falha.
 */
export type FaseUpload =
  | 'iniciando'
  | 'enviando'
  | 'confirmando'
  | 'verificando'
  | 'confirmado'
  | 'erro';

/** O que o envio de um arquivo lê e escreve no item que a tela exibe. */
export interface EstadoDoEnvio {
  fase: FaseUpload;
  progress: number;
  /** Id do registro criado na iniciação — necessário para confirmar. */
  documentoAPublicarId?: string;
  /** Instante em que a URL pré-assinada deixa de valer. */
  expiraEm?: string;
  /**
   * O arquivo já chegou ao storage. No caso "subiu e a confirmação não concluiu", repetir o PUT
   * é desperdício e pode esbarrar na URL expirada; repetir só a confirmação recupera o replay.
   */
  etag?: string;
  /**
   * A confirmação ficou sem resposta definitiva e o documento pode já estar selado e imutável:
   * trocar o arquivo criaria um segundo documento, então só a retentativa da mesma confirmação
   * resolve.
   */
  confirmacaoIndefinida?: boolean;
  mensagem?: string;
}

/** Onde o envio guarda o que acontece com o arquivo: o item da lista de quem o escolheu. */
export interface AlvoDoEnvio {
  /** O estado atual do item; `undefined` quando o item já saiu da lista. */
  estado(): EstadoDoEnvio | undefined;
  atualizar(alteracao: Partial<EstadoDoEnvio>): void;
}

export interface OpcoesDoEnvioDeArquivo {
  readonly pedidos: PedidosDoArquivo;
  /** Leva os bytes ao armazenamento: o PUT é igual seja qual for a rota que o autorizou. */
  readonly upload: SignedUploadClient;
  readonly arquivo: File;
  /** O tipo de mídia que o envio declara; `null` quando o formato não serve a este uso. */
  readonly tipoDeMidia: string | null;
  /** O que dizer quando o formato do arquivo não é aceito. */
  readonly recusaDoFormato: string;
  /** O texto da recusa do servidor, resolvido pelo mecanismo padrão de mensagens. */
  readonly explicar: (problema: ProblemDetails) => string;
  /**
   * Se o envio ainda interessa a quem o pediu. A tela do editor sobrevive à troca de processo, e a
   * resposta de um envio disparado para o anterior não pode escrever no atual.
   */
  readonly vale: () => boolean;
}

/**
 * O envio de UM arquivo ao storage, nas três fases (iniciar, PUT direto, confirmar), guardando no
 * item a fase que falhou para a nova tentativa recomeçar do ponto certo.
 *
 * Quem escolhe o arquivo decide onde o estado vive (o rascunho de um processo, o formulário
 * de um ato); aqui só se sabe como o envio avança. Os bytes e a URL pré-assinada ficam na instância,
 * nunca no item: a URL é credencial de acesso ao storage.
 */
export class EnvioDeArquivo {
  private destino: IniciarEnvioDoDocumentoAPublicarDto | null = null;
  private emCurso = false;
  private entregueParaVerificacao = false;

  constructor(private readonly opcoes: OpcoesDoEnvioDeArquivo) {}

  get arquivo(): File {
    return this.opcoes.arquivo;
  }

  /** A confirmação foi aceita e os bytes não precisam mais ficar na memória. */
  get foiEntregueParaVerificacao(): boolean {
    return this.entregueParaVerificacao;
  }

  private get vale(): boolean {
    return this.opcoes.vale();
  }

  async executar(alvo: AlvoDoEnvio): Promise<void> {
    if (this.emCurso) return;

    this.emCurso = true;
    try {
      await this.percorrer(alvo);
    } finally {
      this.emCurso = false;
    }
  }

  private async percorrer(alvo: AlvoDoEnvio): Promise<void> {
    const atual = alvo.estado();
    if (atual === undefined) return;

    if (soFaltaConfirmar(atual) && atual.documentoAPublicarId !== undefined) {
      await this.confirmar(alvo, atual.documentoAPublicarId);
      return;
    }

    const destino = await this.destinoVigente(alvo);
    if (destino === null) return;
    if (!(await this.transferir(alvo, destino))) return;
    await this.confirmar(alvo, destino.documentoAPublicarId);
  }

  /** O destino que o envio já tem ou, vencido ou ausente, um novo pedido à API; `null` quando falhou ou deixou de valer. */
  private async destinoVigente(
    alvo: AlvoDoEnvio,
  ): Promise<IniciarEnvioDoDocumentoAPublicarDto | null> {
    const guardado = this.destino;
    if (guardado !== null && !destinoExpirado(guardado)) return guardado;

    if (this.opcoes.tipoDeMidia === null) {
      this.falhar(alvo, this.opcoes.recusaDoFormato);
      return null;
    }

    return this.iniciarEnvio(alvo, this.opcoes.tipoDeMidia);
  }

  private async iniciarEnvio(
    alvo: AlvoDoEnvio,
    tipoDeMidia: string,
  ): Promise<IniciarEnvioDoDocumentoAPublicarDto | null> {
    this.atualizar(alvo, { fase: 'iniciando', progress: 0, mensagem: undefined });
    const { resultado } = await this.opcoes.pedidos.iniciar({
      nomeArquivo: this.opcoes.arquivo.name,
      tipoDeMidia,
    });
    if (!this.vale) return null;
    return this.receberDestino(alvo, resultado);
  }

  private receberDestino(
    alvo: AlvoDoEnvio,
    resultado: Awaited<ReturnType<PedidosDoArquivo['iniciar']>>['resultado'],
  ): IniciarEnvioDoDocumentoAPublicarDto | null {
    if (!isApiOk(resultado)) {
      this.falhar(alvo, this.opcoes.explicar(resultado.problem));
      return null;
    }
    this.guardarDestino(alvo, resultado.data);
    return resultado.data;
  }

  private guardarDestino(alvo: AlvoDoEnvio, destino: IniciarEnvioDoDocumentoAPublicarDto): void {
    this.destino = destino;
    this.atualizar(alvo, {
      documentoAPublicarId: destino.documentoAPublicarId,
      expiraEm: destino.expiraEm,
    });
  }

  /** O PUT direto ao storage; `false` quando falhou ou o envio deixou de valer. */
  private async transferir(
    alvo: AlvoDoEnvio,
    destino: IniciarEnvioDoDocumentoAPublicarDto,
  ): Promise<boolean> {
    this.atualizar(alvo, { fase: 'enviando' });
    const { upload, arquivo } = this.opcoes;
    const envio = exigirEtagDoEnvio(
      await enviarAoStorage(upload, destino, arquivo, (progress) =>
        this.atualizar(alvo, { progress }),
      ),
    );
    if (!this.vale) return false;
    return this.receberEnvio(alvo, envio);
  }

  private receberEnvio(alvo: AlvoDoEnvio, envio: EnvioComEtag): boolean {
    if (envio.ok) {
      this.registrarEnvioAoStorage(alvo, envio.etag);
      return true;
    }
    this.informarFalhaNoStorage(alvo, envio);
    return false;
  }

  private registrarEnvioAoStorage(alvo: AlvoDoEnvio, etag: string): void {
    this.atualizar(alvo, { etag, progress: 100 });
    this.destino = null;
  }

  private informarFalhaNoStorage(alvo: AlvoDoEnvio, falha: EnvioFalhou): void {
    if (falha.expirada) this.descartarDestinoVencido(alvo);
    this.falhar(alvo, falhaDoArmazenamento(falha, new ProblemI18nService()).mensagem);
  }

  /** A assinatura recusada não volta a valer: a retentativa pede outra URL. */
  private descartarDestinoVencido(alvo: AlvoDoEnvio): void {
    this.destino = null;
    this.atualizar(alvo, { documentoAPublicarId: undefined, expiraEm: undefined });
  }

  private async confirmar(alvo: AlvoDoEnvio, documentoAPublicarId: string): Promise<void> {
    const etag = alvo.estado()?.etag;
    if (etag === undefined) return;
    this.atualizar(alvo, { fase: 'confirmando', progress: 100 });
    const resposta = await this.opcoes.pedidos.confirmar(documentoAPublicarId, etag);
    if (!this.vale) return;
    this.receberConfirmacao(alvo, resposta);
  }

  private receberConfirmacao(
    alvo: AlvoDoEnvio,
    { resultado, inconclusiva }: Awaited<ReturnType<PedidosDoArquivo['confirmar']>>,
  ): void {
    if (isApiOk(resultado)) this.registrarConfirmacao(alvo, resultado.data);
    else this.informarFalhaNaConfirmacao(alvo, resultado.problem, inconclusiva);
  }

  private registrarConfirmacao(
    alvo: AlvoDoEnvio,
    documento: Parameters<typeof estadoPelaSituacao>[0],
  ): void {
    this.atualizar(alvo, estadoPelaSituacao(documento));
    this.entregueParaVerificacao = true;
  }

  private informarFalhaNaConfirmacao(
    alvo: AlvoDoEnvio,
    problema: ProblemDetails,
    inconclusiva: boolean,
  ): void {
    const mensagem = this.opcoes.explicar(problema);
    this.atualizar(alvo, { confirmacaoIndefinida: inconclusiva });
    this.falhar(
      alvo,
      inconclusiva
        ? `${mensagem} Não é possível saber se o arquivo foi registrado; use "Tentar novamente" para repetir a mesma confirmação.`
        : mensagem,
    );
  }

  /** Funil de toda escrita: só escreve enquanto o envio ainda interessa a quem o pediu. */
  private atualizar(alvo: AlvoDoEnvio, alteracao: Partial<EstadoDoEnvio>): void {
    if (!this.vale) return;
    alvo.atualizar(alteracao);
  }

  private falhar(alvo: AlvoDoEnvio, mensagem: string): void {
    this.atualizar(alvo, { fase: 'erro', mensagem: mensagem });
  }
}

/** O arquivo já chegou ao storage: da tentativa só resta a confirmação, que não usa os bytes. */
export function soFaltaConfirmar(
  estado: Pick<EstadoDoEnvio, 'etag' | 'documentoAPublicarId'>,
): boolean {
  return estado.etag !== undefined && estado.documentoAPublicarId !== undefined;
}
