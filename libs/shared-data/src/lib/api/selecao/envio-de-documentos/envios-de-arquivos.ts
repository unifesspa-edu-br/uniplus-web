import { computed, signal } from '@angular/core';
import {
  acompanharVerificacao,
  isApiOk,
  type ApiResult,
  type ProblemDetails,
  type SignedUploadClient,
} from '@uniplus/shared-core/http';

import type { AnexoConfirmado } from './dados-do-ato';
import {
  EnvioDeArquivo,
  soFaltaConfirmar,
  type EstadoDoEnvio,
  type FaseUpload,
} from './envio-de-arquivo';
import {
  CODIGO_DE_DOCUMENTO_INEXISTENTE,
  type RecusaDaRemocao,
  type RotasDoEnvio,
} from './rotas-do-envio';
import { comSituacaoConsultada } from './situacao-do-documento-a-publicar';

const REMOCAO_SEM_RESPOSTA =
  'Não foi possível confirmar se o arquivo foi removido. Remova de novo.';

/** Um arquivo da lista do formulário: o escolhido, onde o envio parou e o nome do download. */
export interface ArquivoDoAto extends EstadoDoEnvio {
  readonly id: string;
  /** O arquivo como a pessoa o escolheu; identifica o item na lista de envio. */
  readonly nomeArquivo: string;
  /** O nome com que a pessoa recebe o arquivo no download; só os anexos o editam. */
  readonly nome: string;
  /**
   * A remoção no servidor corre ou ficou sem resposta. Enquanto isso o arquivo pode já não existir,
   * e não compõe o ato.
   */
  readonly remocao?: 'em-curso' | 'sem-resposta';
  /** Por que o servidor não removeu o arquivo. */
  readonly recusa?: RecusaDaRemocao;
}

/** Um arquivo como o componente de envio da tela o exibe. */
export interface ItemDaListaDeEnvio {
  readonly id: string;
  readonly nome: string;
  readonly fase: FaseUpload;
  /** Percentual de 0 a 100. */
  readonly progresso: number;
  /** O texto da falha ou a informação de verificação. */
  readonly mensagem?: string | null;
  readonly podeTentarDeNovo?: boolean;
  readonly podeRetirar?: boolean;
  readonly recusa?: RecusaDaRemocao;
}

export interface DependenciasDosEnvios {
  /** Sem esta dependência, a lista nunca está travada. */
  readonly travada?: () => boolean;
  /** Para onde os arquivos vão; `null` enquanto ainda não dá para enviar. */
  readonly rotas: () => RotasDoEnvio | null;
  readonly upload: SignedUploadClient;
  /** O tipo de mídia que o envio declara para o arquivo; `null` quando o formato não serve. */
  readonly tipoDeMidiaDe: (nomeArquivo: string) => string | null;
  readonly recusaDoFormato: string;
  readonly explicar: (problema: ProblemDetails) => string;
  /** Como a tela mostra, junto do arquivo, por que o servidor não o removeu. */
  readonly recusaDaRemocao: (problema: ProblemDetails) => RecusaDaRemocao;
  /** O nome com que o arquivo começa na lista, antes de a pessoa editá-lo. */
  readonly nomeInicial: (nomeArquivo: string) => string;
  /** A pessoa escolheu, retirou ou renomeou um arquivo: a lista mudou por edição dela. */
  readonly aoEditar: () => void;
}

/**
 * Uma lista de arquivos em envio ao storage: o documento principal do ato, ou os anexos dele.
 *
 * Os envios correm um de cada vez, e um que falha não impede os seguintes. Os bytes e a URL
 * pré-assinada ficam em memória; no estado vai só o que a tela exibe. Esvaziar a lista invalida os
 * envios em curso, para que a resposta tardia de um não escreva numa lista que já é outra.
 */
export class EnviosDeArquivos {
  private readonly memoria = new Map<string, EnvioDeArquivo>();
  /** A fila única dos envios: uma nova escolha entra no fim, atrás do que já corre. */
  private fila: Promise<void> = Promise.resolve();
  private geracao = 0;

  readonly arquivos = signal<readonly ArquivoDoAto[]>([]);
  /** Os arquivos que o servidor já selou, na forma da lista: com o nome que a pessoa pode editar. */
  readonly selados = computed(() =>
    this.arquivos().filter((arquivo) => arquivo.fase === 'confirmado' && !arquivo.remocao),
  );
  /** Os arquivos selados na forma que compõe o ato: só eles podem ser publicados. */
  readonly confirmados = computed<readonly AnexoConfirmado[]>(() =>
    this.selados().flatMap((arquivo) =>
      arquivo.documentoAPublicarId !== undefined
        ? [{ documentoAPublicarId: arquivo.documentoAPublicarId, nome: arquivo.nome }]
        : [],
    ),
  );
  /** Quantos arquivos da lista ainda não foram selados. */
  readonly naoConfirmados = computed(() => this.arquivos().length - this.confirmados().length);

  /** Os arquivos na forma que a lista do `ui-file-upload` exibe. */
  readonly itens = computed<readonly ItemDaListaDeEnvio[]>(() =>
    this.arquivos().map((arquivo) => ({
      id: arquivo.id,
      nome: arquivo.nomeArquivo,
      fase: arquivo.fase,
      progresso: arquivo.progress,
      mensagem: arquivo.mensagem,
      recusa: arquivo.recusa,
      podeTentarDeNovo: !this.estaTravada() && this.podeRetomar(arquivo),
      podeRetirar:
        !this.estaTravada() && !estaEmAndamento(arquivo) && arquivo.remocao !== 'em-curso',
    })),
  );

  constructor(private readonly dependencias: DependenciasDosEnvios) {
    acompanharVerificacao({
      haArquivoEmVerificacao: () =>
        this.arquivos().some((arquivo) => arquivo.fase === 'verificando'),
      consultar: () => this.consultarSituacao(),
    });
  }

  private async consultarSituacao(): Promise<void> {
    const rotas = this.dependencias.rotas();
    if (rotas === null) return;
    const ids = this.idsEmVerificacao();
    const resposta = await rotas.consultarSituacao(ids);
    if (rotas !== this.dependencias.rotas()) return;
    if (!isApiOk(resposta)) {
      if (resposta.problem.status === 403 || resposta.problem.status === 404)
        this.recusarVerificacao(ids, resposta.problem);
      return;
    }
    this.arquivos.update((atuais) =>
      atuais.map((item) => comSituacaoConsultada(item, resposta.data)),
    );
  }

  private recusarVerificacao(ids: readonly string[], problema: ProblemDetails): void {
    const mensagem = this.dependencias.explicar(problema);
    this.arquivos.update((atuais) =>
      atuais.map((item) =>
        item.fase === 'verificando' &&
        item.documentoAPublicarId !== undefined &&
        ids.includes(item.documentoAPublicarId)
          ? { ...item, fase: 'erro', mensagem }
          : item,
      ),
    );
  }

  private idsEmVerificacao(): readonly string[] {
    return this.arquivos().flatMap(({ fase, documentoAPublicarId }) =>
      fase === 'verificando' && documentoAPublicarId !== undefined ? [documentoAPublicarId] : [],
    );
  }

  /** O ui-file-upload entrega só arquivo aprovado em formato e tamanho. */
  escolher(arquivos: readonly File[]): void {
    const rotas = this.dependencias.rotas();
    if (rotas === null) return;

    const novos = arquivos.map((arquivo) => this.registrar(arquivo, rotas));
    // A lista cresce de forma síncrona: o limite do ui-file-upload conta o que já está nela.
    this.arquivos.update((atuais) => [...atuais, ...novos]);
    this.dependencias.aoEditar();
    const ids = novos.map((novo) => novo.id);
    this.fila = this.fila.then(async () => {
      for (const id of ids) await this.executar(id);
    });
  }

  /**
   * Retoma da fase que falhou, sem repetir o que já concluiu. A nova tentativa entra no fim da
   * mesma fila das escolhas: com outro arquivo enviando, as duas requisições correriam juntas.
   */
  async retomar(id: string): Promise<void> {
    if (this.estaTravada()) return;
    const arquivo = this.arquivoDe(id);
    if (arquivo === undefined || !this.podeRetomar(arquivo)) return;

    this.fila = this.fila.then(() => this.executar(id));
    await this.fila;
  }

  /** Só sai o que não está em envio. Onde a rota apaga no servidor, só sai depois de apagado. */
  retirar(id: string): void {
    const arquivo = this.arquivoDe(id);
    if (this.estaTravada() || arquivo === undefined || estaEmAndamento(arquivo)) return;
    if (arquivo.remocao === 'em-curso') return;

    const rotas = this.dependencias.rotas();
    const apagar = rotas?.remover?.bind(rotas);
    const noServidor = arquivo.documentoAPublicarId;
    if (apagar && noServidor !== undefined) {
      void this.apagarNoServidor(arquivo, () => apagar(noServidor));
    } else {
      this.tirarDaLista(id);
    }
  }

  private async apagarNoServidor(
    { id, remocao }: ArquivoDoAto,
    apagar: () => Promise<ApiResult<void>>,
  ): Promise<void> {
    const geracao = this.geracao;
    this.alterar(id, (arquivo) => ({ ...arquivo, remocao: 'em-curso', recusa: undefined }));
    this.dependencias.aoEditar();
    const resposta = await apagar();
    if (geracao !== this.geracao) return;
    if (isApiOk(resposta) || resposta.problem.code === CODIGO_DE_DOCUMENTO_INEXISTENTE) {
      this.tirarDaLista(id);
    } else {
      this.manterRecusado(id, resposta.problem, remocao === 'sem-resposta');
    }
  }

  /**
   * Só a recusa (4xx) diz que o arquivo continua no servidor. Sem resposta, com erro do servidor
   * ou com o tempo do pedido esgotado (408), ele pode ter sido apagado, e a recusa de uma
   * tentativa seguinte não desfaz essa dúvida.
   */
  private manterRecusado(id: string, problema: ProblemDetails, jaSemResposta: boolean): void {
    const recusado = problema.status >= 400 && problema.status < 500 && problema.status !== 408;
    const causa = this.dependencias.recusaDaRemocao(problema);
    this.alterar(id, (arquivo) => ({
      ...arquivo,
      remocao: recusado && !jaSemResposta ? undefined : 'sem-resposta',
      recusa: recusado ? causa : { ...causa, mensagem: REMOCAO_SEM_RESPOSTA },
    }));
  }

  private tirarDaLista(id: string): void {
    this.memoria.delete(id);
    this.arquivos.update((atuais) => atuais.filter((item) => item.id !== id));
    this.dependencias.aoEditar();
  }

  renomear(id: string, nome: string): void {
    this.alterar(id, (arquivo) => ({ ...arquivo, nome }));
    this.dependencias.aoEditar();
  }

  /**
   * Esvazia a lista e descarta os envios em curso. A fila recomeça: o envio descartado que ainda
   * espera a rede não pode segurar os arquivos escolhidos depois, e a resposta dele já não escreve
   * na lista nova.
   */
  descartar(): void {
    this.geracao += 1;
    this.memoria.clear();
    this.arquivos.set([]);
    this.fila = Promise.resolve();
  }

  private estaTravada(): boolean {
    return this.dependencias.travada?.() ?? false;
  }

  /**
   * Repetir pede o destino e algo a repetir: o arquivo na memória, ou o PUT já feito (só falta
   * confirmar, o que dispensa os bytes).
   */
  private podeRetomar(arquivo: ArquivoDoAto): boolean {
    return (
      arquivo.fase === 'erro' &&
      !arquivo.remocao &&
      this.dependencias.rotas() !== null &&
      (this.memoria.has(arquivo.id) || soFaltaConfirmar(arquivo))
    );
  }

  private registrar(arquivo: File, rotas: RotasDoEnvio): ArquivoDoAto {
    const item: ArquivoDoAto = {
      id: crypto.randomUUID(),
      nomeArquivo: arquivo.name,
      nome: this.dependencias.nomeInicial(arquivo.name),
      progress: 0,
      fase: 'iniciando',
    };
    this.memoria.set(item.id, this.prepararEnvio(arquivo, rotas));
    return item;
  }

  private prepararEnvio(arquivo: File, rotas: RotasDoEnvio): EnvioDeArquivo {
    const geracao = this.geracao;
    return new EnvioDeArquivo({
      pedidos: rotas.pedidosDe(arquivo),
      upload: this.dependencias.upload,
      arquivo,
      tipoDeMidia: this.dependencias.tipoDeMidiaDe(arquivo.name),
      recusaDoFormato: this.dependencias.recusaDoFormato,
      explicar: this.dependencias.explicar,
      vale: () => geracao === this.geracao,
    });
  }

  private async executar(id: string): Promise<void> {
    const envio = this.memoria.get(id);
    // A nova tentativa que esperava na fila não corre sobre um arquivo que está sendo apagado.
    if (envio === undefined || this.arquivoDe(id)?.remocao) return;

    await envio.executar({
      estado: () => this.arquivoDe(id),
      atualizar: (alteracao) => this.alterar(id, (arquivo) => ({ ...arquivo, ...alteracao })),
    });
    if (envio.foiEntregueParaVerificacao) this.memoria.delete(id);
  }

  private arquivoDe(id: string): ArquivoDoAto | undefined {
    return this.arquivos().find((arquivo) => arquivo.id === id);
  }

  private alterar(id: string, alterar: (arquivo: ArquivoDoAto) => ArquivoDoAto): void {
    this.arquivos.update((atuais) => atuais.map((item) => (item.id === id ? alterar(item) : item)));
  }
}

function estaEmAndamento(arquivo: Pick<ArquivoDoAto, 'fase'>): boolean {
  return (
    arquivo.fase === 'iniciando' || arquivo.fase === 'enviando' || arquivo.fase === 'confirmando'
  );
}
