import {
  isApiOk,
  type ProblemDetails,
  destinoExpirado,
  ProblemI18nService,
} from '@uniplus/shared-core/http';
import type {
  FinalidadeDoDocumentoCodigo,
  IniciarEnvioDoDocumentoAPublicarDto,
} from '@uniplus/shared-data/selecao';

import type { UploadItem } from '../processo-seletivo.models';
import type { EnvioDoAnexo } from './anexos-do-edital/envio-do-anexo.service';
import { estadoPelaSituacao } from './situacao-do-documento-a-publicar';

/** O que o envio de um arquivo lê e escreve no item que a tela exibe. */
export type EstadoDoEnvio = Pick<
  UploadItem,
  | 'fase'
  | 'progress'
  | 'documentoAPublicarId'
  | 'expiraEm'
  | 'etag'
  | 'confirmacaoIndefinida'
  | 'mensagem'
>;

/** Onde o envio guarda o que acontece com o arquivo: o item da lista de quem o escolheu. */
export interface AlvoDoEnvio {
  /** O estado atual do item; `undefined` quando o item já saiu da lista. */
  estado(): EstadoDoEnvio | undefined;
  atualizar(alteracao: Partial<EstadoDoEnvio>): void;
}

export interface OpcoesDoEnvioDeArquivo {
  readonly envio: EnvioDoAnexo;
  readonly arquivo: File;
  readonly finalidade: FinalidadeDoDocumentoCodigo;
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
 * Quem escolhe o arquivo decide onde o estado vive (o rascunho do wizard, o formulário de um
 * ato); aqui só se sabe como o envio avança. Os bytes e a URL pré-assinada ficam na instância,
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

  async executar(processoId: string, alvo: AlvoDoEnvio): Promise<void> {
    if (this.emCurso) return;

    this.emCurso = true;
    try {
      await this.percorrer(processoId, alvo);
    } finally {
      this.emCurso = false;
    }
  }

  private async percorrer(processoId: string, alvo: AlvoDoEnvio): Promise<void> {
    const atual = alvo.estado();
    if (atual === undefined) return;

    if (soFaltaConfirmar(atual) && atual.documentoAPublicarId !== undefined) {
      await this.confirmar(processoId, alvo, atual.documentoAPublicarId);
      return;
    }

    const destino = await this.destinoVigente(processoId, alvo);
    if (destino === null) return;
    if (!(await this.enviarAoStorage(alvo, destino))) return;
    await this.confirmar(processoId, alvo, destino.documentoAPublicarId);
  }

  /** O destino que o envio já tem ou, vencido ou ausente, um novo pedido à API; `null` quando falhou ou deixou de valer. */
  private async destinoVigente(
    processoId: string,
    alvo: AlvoDoEnvio,
  ): Promise<IniciarEnvioDoDocumentoAPublicarDto | null> {
    const guardado = this.destino;
    if (guardado !== null && !destinoExpirado(guardado)) return guardado;

    if (this.opcoes.tipoDeMidia === null) {
      this.falhar(alvo, this.opcoes.recusaDoFormato);
      return null;
    }

    return this.iniciarEnvio(processoId, alvo, this.opcoes.tipoDeMidia);
  }

  private async iniciarEnvio(
    processoId: string,
    alvo: AlvoDoEnvio,
    tipoDeMidia: string,
  ): Promise<IniciarEnvioDoDocumentoAPublicarDto | null> {
    this.atualizar(alvo, { fase: 'iniciando', progress: 0, mensagem: undefined });
    const { resultado } = await this.opcoes.envio.iniciar(
      processoId,
      this.dadosDoArquivo(tipoDeMidia),
    );
    if (!this.vale) return null;
    return this.receberDestino(alvo, resultado);
  }

  private receberDestino(
    alvo: AlvoDoEnvio,
    resultado: Awaited<ReturnType<EnvioDoAnexo['iniciar']>>['resultado'],
  ): IniciarEnvioDoDocumentoAPublicarDto | null {
    if (!isApiOk(resultado)) {
      this.falhar(alvo, this.opcoes.explicar(resultado.problem));
      return null;
    }
    this.guardarDestino(alvo, resultado.data);
    return resultado.data;
  }

  private dadosDoArquivo(tipoDeMidia: string) {
    return {
      finalidade: this.opcoes.finalidade,
      nomeArquivo: this.opcoes.arquivo.name,
      tipoDeMidia,
    };
  }

  private guardarDestino(alvo: AlvoDoEnvio, destino: IniciarEnvioDoDocumentoAPublicarDto): void {
    this.destino = destino;
    this.atualizar(alvo, {
      documentoAPublicarId: destino.documentoAPublicarId,
      expiraEm: destino.expiraEm,
    });
  }

  /** O PUT direto ao storage; `false` quando falhou ou o envio deixou de valer. */
  private async enviarAoStorage(
    alvo: AlvoDoEnvio,
    destino: IniciarEnvioDoDocumentoAPublicarDto,
  ): Promise<boolean> {
    this.atualizar(alvo, { fase: 'enviando' });
    const envio = await this.opcoes.envio.enviarArquivo(destino, this.opcoes.arquivo, (progress) =>
      this.atualizar(alvo, { progress }),
    );
    if (!this.vale) return false;
    return this.receberEnvio(alvo, envio);
  }

  private receberEnvio(
    alvo: AlvoDoEnvio,
    envio: Awaited<ReturnType<EnvioDoAnexo['enviarArquivo']>>,
  ): boolean {
    if (envio.ok && envio.etag !== null && envio.etag !== '') {
      this.registrarEnvioAoStorage(alvo, envio.etag);
      return true;
    }
    this.informarFalhaNoStorage(alvo, !envio.ok && envio.expirada);
    return false;
  }

  private registrarEnvioAoStorage(alvo: AlvoDoEnvio, etag: string): void {
    this.atualizar(alvo, { etag, progress: 100 });
    this.destino = null;
  }

  private informarFalhaNoStorage(alvo: AlvoDoEnvio, expirada: boolean): void {
    if (expirada) {
      this.descartarDestinoVencido(alvo);
      this.falhar(
        alvo,
        'O endereço de envio não é mais válido. Tente novamente para obter um novo.',
      );
    } else {
      this.falhar(alvo, new ProblemI18nService().mensagemDaFalha(null));
    }
  }

  /** A assinatura recusada não volta a valer: a retentativa pede outra URL. */
  private descartarDestinoVencido(alvo: AlvoDoEnvio): void {
    this.destino = null;
    this.atualizar(alvo, { documentoAPublicarId: undefined, expiraEm: undefined });
  }

  private async confirmar(
    processoId: string,
    alvo: AlvoDoEnvio,
    documentoAPublicarId: string,
  ): Promise<void> {
    const etag = alvo.estado()?.etag;
    if (etag === undefined) return;
    this.atualizar(alvo, { fase: 'confirmando', progress: 100 });
    const envio = this.opcoes.envio;
    const resposta = await envio.confirmar(processoId, documentoAPublicarId, etag);
    if (!this.vale) return;
    this.receberConfirmacao(alvo, resposta);
  }

  private receberConfirmacao(
    alvo: AlvoDoEnvio,
    { resultado, inconclusiva }: Awaited<ReturnType<EnvioDoAnexo['confirmar']>>,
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
