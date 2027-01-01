import { type Signal, computed, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import {
  type EnvioComEtag,
  ENDERECO_DE_ENVIO_VENCIDO,
  type ProblemDetails,
  type SignedUploadClient,
  baixarPeloAcesso,
  ehFalhaDoCliente,
  ehPedidoNaoEnviado,
  enviarAoStorage,
  exigirEtagDoEnvio,
  isApiOk,
  paginaDoProblema,
} from '@uniplus/shared-core/http';
import { CODIGO_ESPERA_ESGOTADA } from '@uniplus/shared-core/idempotency';
import type { InscricoesApi } from '@uniplus/shared-data/selecao';
import {
  type AlteracoesDosArquivos,
  type AlvoDoEnvio,
  type ArquivoEnviado,
  type DesfechoDaRemocao,
  type DesfechoDoDownload,
  type DesfechoDoEnvio,
  type EnvioDeDocumentos,
  type OQueSeEnvia,
  tipoDeMidiaDoArquivo,
} from '@uniplus/shared-inscricao/formulario';

import { ComandosDoEnvio } from './comandos-do-envio';
import type { RotasDoEnvio } from './rotas-do-envio';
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
/** Outra gravação da inscrição passou na frente; repetir o mesmo pedido depois dela dá certo. */
const INSCRICAO_ALTERADA = 'uniplus.selecao.documento_da_inscricao.inscricao_alterada';
/** Recusas que passam sozinhas: a API não gravou nada e o mesmo arquivo pode ser enviado de novo. */
const CAUSAS_PASSAGEIRAS: ReadonlySet<string> = new Set([
  INSCRICAO_ALTERADA,
  CODIGO_ESPERA_ESGOTADA,
]);
/** O pedido falhou sem resposta, por exemplo quando a rede está fora do ar. */
const SEM_RESPOSTA = 0;

type AoAndar = Parameters<EnvioDeDocumentos['enviar']>[2];

/** Com o que o envio fala com a API, com o armazenamento e com a pessoa. */
export interface MeiosDoEnvio {
  readonly rotas: RotasDoEnvio;
  readonly upload: SignedUploadClient;
  /** O endereço de curta validade para baixar um arquivo já verificado. */
  readonly obterAcesso: (arquivoId: string) => ReturnType<InscricoesApi['obterAcessoDoArquivo']>;
  /** O texto que a pessoa lê sobre a recusa, ou sobre a falta de resposta quando não há problema. */
  readonly explicar: (problema?: ProblemDetails) => string;
  readonly avisoAntesDeRemover?: string | null;
  readonly oQueSeEnvia: OQueSeEnvia;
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

export function semRespostaOuErroDoServidor(status: number): boolean {
  return status === SEM_RESPOSTA || status >= STATUS_DE_SERVIDOR;
}

/**
 * O caminho de um arquivo até a API: ela registra o arquivo pendente, o navegador envia os bytes direto à
 * URL pré-assinada e ela confirma lendo o objeto. Não conhece a inscrição nem a convocação.
 */
export class EnvioDeArquivos implements EnvioDeDocumentos {
  private readonly confirmados = signal<readonly ArquivoEnviado[]>([]);
  readonly arquivos: Signal<readonly ArquivoEnviado[]> = this.confirmados.asReadonly();
  /** Só em memória: o nome do arquivo pode trazer dado pessoal e não sai desta página. */
  private readonly escolhidos = signal<ReadonlyMap<string, string>>(new Map());
  readonly nomesEscolhidos: Signal<ReadonlyMap<string, string>> = this.escolhidos.asReadonly();
  private readonly alterados = signal<AlteracoesDosArquivos>(new Map());
  readonly alteracoes: Signal<AlteracoesDosArquivos> = this.alterados.asReadonly();
  private readonly contagemDeMudancas = signal(0);
  /** Ids que esta aba enviou ou removeu. */
  private readonly alteradosNestaAba = signal<ReadonlySet<string>>(new Set());
  /** Envios cujo início ficou sem resposta: o servidor pode ter criado um arquivo de id desconhecido. */
  private readonly iniciosSemResposta = signal<ReadonlySet<TentativaDeEnvio>>(new Set());
  /** Para o aviso de saída: algo enviado, removido ou iniciado sem resposta nesta aba. */
  readonly alterouArquivosNestaAba: Signal<boolean> = computed(
    () => this.alteradosNestaAba().size > 0 || this.iniciosSemResposta().size > 0,
  );
  private readonly emAndamento = signal(0);
  private readonly contagemDeEncerradas = signal(0);
  readonly ocupado: Signal<boolean> = computed(() => this.emAndamento() > 0);
  readonly mudancas: Signal<number> = this.contagemDeMudancas.asReadonly();
  /**
   * Quantos envios e remoções já terminaram, com ou sem sucesso. A recusa também conta: a etapa anterior
   * do mesmo envio pode ter mudado a versão do formulário no servidor.
   */
  readonly encerradas: Signal<number> = this.contagemDeEncerradas.asReadonly();
  /** Uma tentativa por arquivo escolhido: repetir o mesmo `File` retoma dela. */
  private tentativas = new WeakMap<File, TentativaDeEnvio>();
  protected readonly comandos: ComandosDoEnvio;
  readonly avisoAntesDeRemover: string | null;
  readonly oQueSeEnvia: OQueSeEnvia;

  constructor(private readonly meios: MeiosDoEnvio) {
    this.comandos = new ComandosDoEnvio(meios.rotas);
    this.avisoAntesDeRemover = meios.avisoAntesDeRemover ?? null;
    this.oQueSeEnvia = meios.oQueSeEnvia;
  }

  enviar(alvo: AlvoDoEnvio, arquivo: File, aoAndar: AoAndar): Promise<DesfechoDoEnvio> {
    return this.contando(() => this.enviarArquivo(alvo, arquivo, aoAndar));
  }

  remover(arquivoId: string): Promise<DesfechoDaRemocao> {
    return this.contando(() => this.removerArquivo(arquivoId));
  }

  async baixar(arquivoId: string): Promise<DesfechoDoDownload> {
    const desfecho = await baixarPeloAcesso(() =>
      firstValueFrom(this.meios.obterAcesso(arquivoId)),
    );
    switch (desfecho.situacao) {
      case 'iniciado':
        return { ok: true };
      case 'recusado':
        return { ok: false, mensagem: this.explicar(desfecho.problem) };
    }
  }

  esquecerOQueFoiEnviado(): void {
    this.confirmados.set([]);
    this.alterados.set(new Map());
    this.alteradosNestaAba.set(new Set());
    this.iniciosSemResposta.set(new Set());
    this.escolhidos.set(new Map());
    this.tentativas = new WeakMap();
    this.comandos.esquecerRemocoesInconclusivas();
  }

  adotarDocumentosDoServidor(): void {
    this.confirmados.set([]);
    this.alterados.set(new Map());
  }

  /**
   * Tira da lista o que a leitura trouxe como retirado. Devolve os ids cuja remoção ficou sem
   * resposta nesta aba, que continuam contando como alteração daqui.
   */
  retirarArquivos(ids: readonly string[]): ReadonlySet<string> {
    const retirados = new Set(ids);
    const destaAba = new Set(ids.filter((id) => this.comandos.remocaoSemResposta(id)));
    this.confirmados.update((lista) => lista.filter((a) => !retirados.has(a.arquivoId)));
    this.alterados.update((atual) => this.comRetirados(atual, retirados));
    this.alteradosNestaAba.update((atual) => this.semRetiradosDeFora(atual, retirados, destaAba));
    return destaAba;
  }

  private semRetiradosDeFora(
    atual: ReadonlySet<string>,
    retirados: ReadonlySet<string>,
    destaAba: ReadonlySet<string>,
  ): ReadonlySet<string> {
    const mantidos = new Set([...atual].filter((id) => !retirados.has(id)));
    destaAba.forEach((id) => mantidos.add(id));
    return mantidos;
  }

  private comRetirados(
    atual: AlteracoesDosArquivos,
    retirados: ReadonlySet<string>,
  ): AlteracoesDosArquivos {
    const novo = new Map(atual);
    retirados.forEach((id) => novo.set(id, { tipo: 'RETIRADO' }));
    return novo;
  }

  protected explicar(problema?: ProblemDetails): string {
    return this.meios.explicar(problema);
  }

  protected async contando<T>(operacao: () => Promise<T>): Promise<T> {
    this.emAndamento.update((n) => n + 1);
    try {
      return await operacao();
    } finally {
      this.contagemDeEncerradas.update((n) => n + 1);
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
    this.lembrarNome(obtido.destino.arquivoId, arquivo.name);

    const armazenado = await this.armazenar(obtido.destino, arquivo, aoAndar);
    tentativa.registrarArmazenamento(armazenado);
    return recusaDoArmazenamento(armazenado, this.explicar());
  }

  private lembrarNome(arquivoId: string, nome: string): void {
    this.escolhidos.update((nomes) => new Map(nomes).set(arquivoId, nome));
  }

  private async armazenar(
    destino: DestinoDoArquivo,
    arquivo: File,
    aoAndar: AoAndar,
  ): Promise<EnvioComEtag> {
    aoAndar('enviando', 0);
    return exigirEtagDoEnvio(
      await enviarAoStorage(this.meios.upload, destino, arquivo, (progresso) =>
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
    this.anotarInicio(tentativa, inconclusiva);
    if (!isApiOk(resultado)) {
      return { recusa: this.recusa(resultado.problem, inconclusiva) };
    }
    this.aceitarDestino(tentativa, resultado.data);
    return { destino: resultado.data };
  }

  /** Só a falta de resposta deixa o início em aberto; o destino e a recusa conclusiva o encerram. */
  private anotarInicio(tentativa: TentativaDeEnvio, semResposta: boolean): void {
    this.iniciosSemResposta.update((atual) => {
      const novo = new Set(atual);
      if (semResposta) novo.add(tentativa);
      else novo.delete(tentativa);
      return novo;
    });
  }

  private aceitarDestino(tentativa: TentativaDeEnvio, destino: DestinoDoArquivo): void {
    tentativa.registrarDestino(destino);
    this.lembrarAlteracao(destino.arquivoId);
    this.revisaoAvancou();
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
    if (isApiOk(resultado)) return this.aceitarRemocao(arquivoId);
    if (inconclusiva) {
      this.lembrarAlteracao(arquivoId);
      this.revisaoAvancou();
    }
    return this.recusaDaRemocao(resultado.problem);
  }

  private aceitarRemocao(arquivoId: string): DesfechoDaRemocao {
    this.retirarConfirmado(arquivoId);
    this.lembrarAlteracao(arquivoId);
    return { ok: true };
  }

  private lembrarAlteracao(arquivoId: string): void {
    this.alteradosNestaAba.update((atual) => new Set(atual).add(arquivoId));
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
    this.alterados.update((atual) => new Map(atual).set(arquivo.arquivoId, { tipo: 'CONFIRMADO' }));
    this.revisaoAvancou();
  }

  private retirarConfirmado(arquivoId: string): void {
    this.confirmados.update((lista) => lista.filter((a) => a.arquivoId !== arquivoId));
    this.alterados.update((atual) => new Map(atual).set(arquivoId, { tipo: 'RETIRADO' }));
    this.revisaoAvancou();
  }

  /**
   * A página relê a revisão para não salvar sobre a antiga: o comando a avançou ou, sem
   * resposta conclusiva, o servidor pode tê-la avançado.
   */
  protected revisaoAvancou(): void {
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
      podeTentarDeNovo:
        inconclusiva || ehPedidoNaoEnviado(problema) || CAUSAS_PASSAGEIRAS.has(problema.code),
    };
  }
}
