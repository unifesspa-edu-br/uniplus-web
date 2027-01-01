import { ChaveDeSubstituicao, type RespostaDoComando, comChave } from '@uniplus/shared-core/http';
import type {
  ArquivoDaApresentacaoDto,
  ConfirmarEnvioDeDocumentoDaInscricaoRequest,
  IniciarEnvioDeDocumentoDaInscricaoDto,
} from '@uniplus/shared-data/selecao';

import type { RotasDoEnvio } from './rotas-do-envio';
import type { TentativaDeEnvio } from './tentativa-de-envio';

/** Os comandos do envio na API, um de cada vez. */
export class ComandosDoEnvio {
  /** Cada chamada avança a revisão da inscrição e disputaria com a outra: saem uma de cada vez. */
  private fila: Promise<unknown> = Promise.resolve();
  private readonly chavesDaRemocao = new Map<string, ChaveDeSubstituicao>();

  constructor(private readonly rotas: RotasDoEnvio) {}

  iniciar(
    tentativa: TentativaDeEnvio,
  ): Promise<RespostaDoComando<IniciarEnvioDeDocumentoDaInscricaoDto>> {
    const pedido = tentativa.pedidoDeIniciacao();
    return this.naFila(() =>
      comChave(tentativa.chaveDaIniciacao, pedido, (contexto) =>
        this.rotas.iniciar(pedido, contexto),
      ),
    );
  }

  confirmar(
    arquivoId: string,
    tentativa: TentativaDeEnvio,
    pedido: ConfirmarEnvioDeDocumentoDaInscricaoRequest,
  ): Promise<RespostaDoComando<ArquivoDaApresentacaoDto>> {
    return this.naFila(() =>
      comChave(tentativa.chaveDaConfirmacao, pedido, (contexto) =>
        this.rotas.confirmar(arquivoId, pedido, contexto),
      ),
    );
  }

  async remover(arquivoId: string): Promise<RespostaDoComando<void>> {
    // A chave acompanha o arquivo: repetir depois de uma resposta perdida recebe o replay, e não um 404.
    const chave = this.chavesDaRemocao.get(arquivoId) ?? new ChaveDeSubstituicao();
    this.chavesDaRemocao.set(arquivoId, chave);
    const resposta = await this.naFila(() =>
      comChave(chave, arquivoId, (contexto) => this.rotas.remover(arquivoId, contexto)),
    );
    if (!resposta.inconclusiva) this.chavesDaRemocao.delete(arquivoId);
    return resposta;
  }

  /** A remoção deste arquivo ficou sem resposta e o servidor pode tê-la aplicado. */
  remocaoSemResposta(arquivoId: string): boolean {
    return this.chavesDaRemocao.has(arquivoId);
  }

  esquecerRemocoesInconclusivas(): void {
    this.chavesDaRemocao.clear();
  }

  /** Põe na mesma fila outra chamada que também avança a revisão da inscrição. */
  naFila<T>(chamada: () => Promise<T>): Promise<T> {
    const vez = this.fila.then(chamada, chamada);
    this.fila = vez.catch(() => undefined);
    return vez;
  }
}
