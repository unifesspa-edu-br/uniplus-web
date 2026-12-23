import { Injectable, type Signal, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import {
  type ProblemDetails,
  type ApiFailure,
  ProblemI18nService,
  type EnvioComEtag,
  ENDERECO_DE_ENVIO_VENCIDO,
  SignedUploadClient,
  baixarPeloAcesso,
  enviarAoStorage,
  exigirEtagDoEnvio,
  isApiOk,
  ehFalhaDoCliente,
  paginaDoProblema,
} from '@uniplus/shared-core/http';
import { InscricoesApi } from '@uniplus/shared-data/selecao';
import {
  type AlvoDoEnvio,
  type ArquivoEnviado,
  type DesfechoDaRemocao,
  type DesfechoDoDownload,
  type DesfechoDoEnvio,
  type EnvioDeDocumentos,
  tipoDeMidiaDoArquivo,
} from '@uniplus/shared-inscricao/formulario';

import { ComandosDoEnvio } from './comandos-do-envio';
import { type DestinoDoArquivo, TentativaDeEnvio } from './tentativa-de-envio';

type RecusaDoEnvio = Extract<DesfechoDoEnvio, { readonly ok: false }>;

const FORMATO_RECUSADO: RecusaDoEnvio = {
  ok: false,
  mensagem: 'O formato do arquivo não é aceito.',
  podeTentarDeNovo: false,
};
const ENDERECO_VENCIDO: RecusaDoEnvio = {
  ok: false,
  mensagem: ENDERECO_DE_ENVIO_VENCIDO,
  podeTentarDeNovo: true,
};
const STATUS_DE_SERVIDOR = 500;
const NAO_ENCONTRADO = 404;
const CONFLITO = 409;
/** Outra gravação da inscrição passou na frente; repetir o mesmo pedido depois dela dá certo. */
const INSCRICAO_ALTERADA = 'uniplus.selecao.documento_da_inscricao.inscricao_alterada';
/** O pedido falhou sem resposta, por exemplo quando a rede está fora do ar. */
const SEM_RESPOSTA = 0;
const CORRECAO_PENDENTE_NAO_ENCONTRADA =
  'uniplus.selecao.inscricao.correcao_pendente_nao_encontrada';

export type DesfechoDoDescarte = { ok: true } | { ok: false; mensagem: string };
export type EnvioDeDocumentosDoProcesso = EnvioDeDocumentos & {
  descartarAlteracoes(): Promise<DesfechoDoDescarte>;
  esquecerOQueFoiEnviado(): void;
};

type AoAndar = Parameters<EnvioDeDocumentos['enviar']>[2];

/**
 * O envio dos documentos exigidos da inscrição ao armazenamento: a API registra o arquivo pendente, o
 * navegador envia os bytes direto à URL pré-assinada e a API confirma lendo o objeto.
 */
@Injectable()
export class EnvioDeDocumentosDaInscricao {
  private readonly api = inject(InscricoesApi);
  private readonly upload = inject(SignedUploadClient);
  private readonly problemas = inject(ProblemI18nService);

  /** O envio dos documentos da inscrição do candidato neste processo. */
  paraOProcesso(processoId: string): EnvioDeDocumentosDoProcesso {
    return new EnvioNoProcesso(processoId, this.api, this.upload, (problema) =>
      this.mensagemDe(problema),
    );
  }

  private mensagemDe(problema?: ProblemDetails): string {
    return problema ? this.problemas.resolve(problema).title : this.problemas.semResposta().title;
  }
}

/**
 * Repetir só adianta quando a recusa do armazenamento não é do arquivo: o armazenamento que recusa o
 * conteúdo (400, 413) recusará de novo; falha de rede e de servidor passam. Nulo quando os bytes chegaram.
 */
function recusaDoArmazenamento(armazenado: EnvioComEtag, mensagem: string): DesfechoDoEnvio | null {
  const falha = { ok: false as const, mensagem, podeTentarDeNovo: true };
  if (armazenado.ok) return null;
  if (armazenado.expirada) return ENDERECO_VENCIDO;
  return { ...falha, podeTentarDeNovo: semRespostaOuErroDoServidor(armazenado.status) };
}

function semRespostaOuErroDoServidor(status: number): boolean {
  return status === SEM_RESPOSTA || status >= STATUS_DE_SERVIDOR;
}

function correcaoJaEncerrada(resultado: ApiFailure): boolean {
  return (
    resultado.status === NAO_ENCONTRADO &&
    resultado.problem.code === CORRECAO_PENDENTE_NAO_ENCONTRADA
  );
}

class EnvioNoProcesso implements EnvioDeDocumentosDoProcesso {
  private readonly confirmados = signal<readonly ArquivoEnviado[]>([]);
  readonly arquivos: Signal<readonly ArquivoEnviado[]> = this.confirmados.asReadonly();
  private readonly contagemDeMudancas = signal(0);
  private readonly emAndamento = signal(0);
  readonly ocupado: Signal<boolean> = computed(() => this.emAndamento() > 0);
  readonly mudancas: Signal<number> = this.contagemDeMudancas.asReadonly();
  /** Uma tentativa por arquivo escolhido: repetir o mesmo `File` retoma dela. */
  private tentativas = new WeakMap<File, TentativaDeEnvio>();
  private readonly comandos: ComandosDoEnvio;

  constructor(
    private readonly processoId: string,
    private readonly api: InscricoesApi,
    private readonly upload: SignedUploadClient,
    private readonly explicar: (problema?: ProblemDetails) => string,
  ) {
    this.comandos = new ComandosDoEnvio(processoId, api);
  }

  enviar(alvo: AlvoDoEnvio, arquivo: File, aoAndar: AoAndar): Promise<DesfechoDoEnvio> {
    return this.contando(() => this.enviarArquivo(alvo, arquivo, aoAndar));
  }

  remover(arquivoId: string): Promise<DesfechoDaRemocao> {
    return this.contando(() => this.removerArquivo(arquivoId));
  }

  descartarAlteracoes(): Promise<DesfechoDoDescarte> {
    return this.contando(() => this.descartarArquivos());
  }

  private async descartarArquivos(): Promise<DesfechoDoDescarte> {
    const resultado = await this.comandos.naFila(() =>
      firstValueFrom(this.api.descartarAlteracoesDeArquivos(this.processoId)),
    );
    if (resultado.ok || correcaoJaEncerrada(resultado)) {
      this.esquecerOQueFoiEnviado();
      this.revisaoAvancou();
      return { ok: true };
    }
    if (resultado.status === CONFLITO || semRespostaOuErroDoServidor(resultado.status)) {
      this.revisaoAvancou();
    }
    return { ok: false, mensagem: this.explicar(resultado.problem) };
  }

  esquecerOQueFoiEnviado(): void {
    this.confirmados.set([]);
    this.tentativas = new WeakMap();
    this.comandos.esquecerRemocoesInconclusivas();
  }

  async baixar(arquivoId: string): Promise<DesfechoDoDownload> {
    const desfecho = await baixarPeloAcesso(() =>
      firstValueFrom(this.api.obterAcessoDoArquivo(this.processoId, arquivoId)),
    );
    switch (desfecho.situacao) {
      case 'iniciado':
        return { ok: true };
      case 'recusado':
        return { ok: false, mensagem: this.explicar(desfecho.problem) };
    }
  }

  private async contando<T>(operacao: () => Promise<T>): Promise<T> {
    this.emAndamento.update((n) => n + 1);
    try {
      return await operacao();
    } finally {
      this.emAndamento.update((n) => n - 1);
    }
  }

  private async enviarArquivo(
    alvo: AlvoDoEnvio,
    arquivo: File,
    aoAndar: AoAndar,
  ): Promise<DesfechoDoEnvio> {
    const tentativa = this.tentativaDe(arquivo, alvo);
    if (tentativa === null) return FORMATO_RECUSADO;
    if (!tentativa.bytesEnviados) {
      const recusa = await this.levarOsBytes(arquivo, tentativa, aoAndar);
      if (recusa !== null) return recusa;
    }
    return this.confirmarOEnvio(arquivo, tentativa, aoAndar);
  }

  /** Nulo quando os bytes chegaram ao armazenamento; senão, o desfecho que encerra o envio. */
  private async levarOsBytes(
    arquivo: File,
    tentativa: TentativaDeEnvio,
    aoAndar: AoAndar,
  ): Promise<DesfechoDoEnvio | null> {
    const obtido = await this.destinoDoEnvio(tentativa, aoAndar);
    if ('recusa' in obtido) return obtido.recusa;

    const armazenado = await this.armazenar(obtido.destino, arquivo, aoAndar);
    tentativa.registrarArmazenamento(armazenado);
    return recusaDoArmazenamento(armazenado, this.explicar());
  }

  private async armazenar(
    destino: DestinoDoArquivo,
    arquivo: File,
    aoAndar: AoAndar,
  ): Promise<EnvioComEtag> {
    aoAndar('enviando', 0);
    return exigirEtagDoEnvio(
      await enviarAoStorage(this.upload, destino, arquivo, (progresso) =>
        aoAndar('enviando', progresso),
      ),
    );
  }

  /**
   * O destino já pedido à API, ou um novo quando não há ou venceu. Iniciar já avança a revisão da
   * inscrição, mesmo que o envio não chegue ao fim.
   */
  private async destinoDoEnvio(
    tentativa: TentativaDeEnvio,
    aoAndar: AoAndar,
  ): Promise<{ destino: DestinoDoArquivo } | { recusa: DesfechoDoEnvio }> {
    const vigente = tentativa.destinoValido();
    if (vigente !== null) return { destino: vigente };
    aoAndar('iniciando', 0);
    const { resultado, inconclusiva } = await this.comandos.iniciar(tentativa);
    if (!isApiOk(resultado)) {
      return { recusa: this.recusa(resultado.problem, inconclusiva) };
    }
    tentativa.registrarDestino(resultado.data);
    this.revisaoAvancou();
    return { destino: resultado.data };
  }

  /** A URL cumpriu o papel: a confirmação só precisa do id do arquivo e do ETag que o PUT devolveu. */
  private async confirmarOEnvio(
    arquivo: File,
    tentativa: TentativaDeEnvio,
    aoAndar: AoAndar,
  ): Promise<DesfechoDoEnvio> {
    const arquivoId = tentativa.arquivoId;
    const pedido = tentativa.pedidoDeConfirmacao();
    if (arquivoId === null || pedido === null) {
      return { ok: false, mensagem: this.explicar(), podeTentarDeNovo: true };
    }
    aoAndar('confirmando', 100);
    const { resultado, inconclusiva } = await this.comandos.confirmar(arquivoId, tentativa, pedido);
    if (!isApiOk(resultado)) return this.recusa(resultado.problem, inconclusiva);
    return this.aceitarConfirmado(arquivo, tentativa, resultado.data);
  }

  private aceitarConfirmado(
    arquivo: File,
    tentativa: TentativaDeEnvio,
    dados: Parameters<TentativaDeEnvio['arquivoConfirmado']>[0],
  ): DesfechoDoEnvio {
    this.tentativas.delete(arquivo);
    const confirmado = tentativa.arquivoConfirmado(dados);
    this.incluirConfirmado(confirmado);
    return { ok: true, arquivo: confirmado };
  }

  private async removerArquivo(arquivoId: string): Promise<DesfechoDaRemocao> {
    const { resultado, inconclusiva } = await this.comandos.remover(arquivoId);
    if (isApiOk(resultado)) {
      this.retirarConfirmado(arquivoId);
      return { ok: true };
    }
    if (inconclusiva) this.revisaoAvancou();
    return this.recusaDaRemocao(resultado.problem);
  }

  private recusaDaRemocao(problem: ProblemDetails): DesfechoDaRemocao {
    const semResposta = ehFalhaDoCliente(problem);
    return {
      ok: false,
      recusa: {
        codigo: semResposta ? '' : problem.code,
        mensagem: this.explicar(problem),
        pagina: semResposta ? null : paginaDoProblema(problem),
      },
    };
  }

  private incluirConfirmado(arquivo: ArquivoEnviado): void {
    this.confirmados.update((lista) => [...lista, arquivo]);
    this.revisaoAvancou();
  }

  private retirarConfirmado(arquivoId: string): void {
    this.confirmados.update((lista) => lista.filter((a) => a.arquivoId !== arquivoId));
    this.revisaoAvancou();
  }

  /**
   * A página relê a revisão da inscrição para não salvar sobre a antiga: o comando a avançou ou, sem
   * resposta conclusiva, o servidor pode tê-la avançado.
   */
  private revisaoAvancou(): void {
    this.contagemDeMudancas.update((n) => n + 1);
  }

  private tentativaDe(arquivo: File, alvo: AlvoDoEnvio): TentativaDeEnvio | null {
    const tipoDeMidia = tipoDeMidiaDoArquivo(arquivo.name);
    if (tipoDeMidia === null) return null;
    const existente = this.tentativas.get(arquivo);
    if (existente?.serveAo(alvo)) return existente;
    const nova = new TentativaDeEnvio(alvo, arquivo.size, tipoDeMidia);
    this.tentativas.set(arquivo, nova);
    return nova;
  }

  /**
   * Repetir só adianta quando a recusa não é do arquivo: falha de rede ou do servidor, inclusive o
   * antivírus fora do ar. Um arquivo recusado pelo conteúdo ou pela exigência precisa ser trocado.
   */
  private recusa(problema: ProblemDetails, inconclusiva: boolean): DesfechoDoEnvio {
    if (inconclusiva) this.revisaoAvancou();
    return {
      ok: false,
      mensagem: this.explicar(problema),
      podeTentarDeNovo: inconclusiva || problema.code === INSCRICAO_ALTERADA,
    };
  }
}
