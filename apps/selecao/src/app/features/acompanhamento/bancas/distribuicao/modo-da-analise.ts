import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import {
  STATUS_HTTP,
  comRecusaDePermissaoTratadaNaChamada,
  type ApiResult,
  type RecusaDoComando,
} from '@uniplus/shared-core/http';
import { deveRotacionarIdempotencyKey } from '@uniplus/shared-core/idempotency';
import {
  ModoDeDistribuicaoApi,
  type AnaliseComBancasDto,
  type LocalDaBanca,
  type ModoDeDistribuicaoCodigo,
  type ModoDeDistribuicaoDaAnaliseDto,
  type ModoEmVigor,
  type MudancaDoModoDto,
} from '@uniplus/shared-data/selecao';

import { LeiturasEmOrdem } from '../../../processo-seletivo/leitura';

/** O modo, a revisão e a última mudança de uma análise, sempre da mesma leitura. */
export interface ModoLido {
  readonly modo: ModoEmVigor;
  readonly revisao: string;
  readonly ultimaMudanca: MudancaDoModoDto | null;
}

export type DesfechoDaDefinicao =
  | { readonly tipo: 'gravado' }
  | { readonly tipo: 'ja-em-vigor' }
  | { readonly tipo: 'desatualizado'; readonly relido: boolean }
  | { readonly tipo: 'incerto'; readonly relido: boolean }
  | { readonly tipo: 'recusado'; readonly recusa: RecusaDoComando };

type RespostaDoModo = ApiResult<ModoDeDistribuicaoDaAnaliseDto>;

function lidoDa(resposta: Extract<RespostaDoModo, { ok: true }>): ModoLido {
  const { mudancas, ...modo } = resposta.data;
  const revisao = resposta.headers.get('ETag') ?? '';
  return { modo, revisao, ultimaMudanca: mudancas[0] ?? null };
}

/**
 * O estado do modo de uma análise, provido pelo cartão dela e usado pelo diálogo. Toda leitura e
 * toda resposta de mudança trocam o estado inteiro, para o diálogo nunca confirmar sobre uma
 * revisão diferente do modo que mostra.
 */
@Injectable()
export class ModoDaAnalise {
  private readonly api = inject(ModoDeDistribuicaoApi);
  private readonly ordem = new LeiturasEmOrdem();
  private local: LocalDaBanca | null = null;

  readonly vigente = signal<ModoLido | null>(null);
  readonly historicoFalhou = signal(false);
  readonly lendo = signal(false);
  readonly enviando = signal(false);

  /** Começa pelo que a lista da fase trouxe; o histórico, só se o modo já foi definido. */
  iniciar(
    local: LocalDaBanca,
    daLista: NonNullable<AnaliseComBancasDto['formaDeEncaminhamento']>,
  ): void {
    const { etag, ...modo } = daLista;
    this.local = local;
    this.descartarLeitura();
    this.vigente.set({ modo, revisao: etag, ultimaMudanca: null });
    if (modo.definida) void this.reler();
  }

  /** Lê o modo, a revisão e o histórico; devolve se a leitura valeu. */
  async reler(): Promise<boolean> {
    const aindaVale = this.ordem.iniciar();
    this.lendo.set(true);
    const lido = await this.consultar();
    if (!aindaVale()) return false;
    this.historicoFalhou.set(lido === null);
    if (lido !== null) this.vigente.set(lido);
    this.lendo.set(false);
    return lido !== null;
  }

  /** Muda o modo sobre a revisão em vigor na tela; devolve `null` sem nada a enviar. */
  async definir(escolhido: ModoDeDistribuicaoCodigo): Promise<DesfechoDaDefinicao | null> {
    const atual = this.vigente();
    if (atual === null || this.enviando()) return null;
    this.enviando.set(true);
    try {
      return await this.enviar(escolhido, atual.revisao);
    } finally {
      this.enviando.set(false);
    }
  }

  /** Depois de uma resposta incerta, o modo lido diz se o pedido valeu. */
  async aposRespostaIncerta(escolhido: ModoDeDistribuicaoCodigo): Promise<DesfechoDaDefinicao> {
    const relido = await this.reler();
    const modo = this.vigente()?.modo;
    if (relido && modo?.definida && modo.forma.codigo === escolhido) return { tipo: 'ja-em-vigor' };
    return { tipo: 'incerto', relido };
  }

  private async enviar(
    escolhido: ModoDeDistribuicaoCodigo,
    revisao: string,
  ): Promise<DesfechoDaDefinicao> {
    const resposta = await this.mandar(escolhido, revisao);
    if (resposta?.ok) return this.aplicar(resposta);
    if (resposta === null || !deveRotacionarIdempotencyKey(resposta.problem))
      return this.aposRespostaIncerta(escolhido);
    if (resposta.status === STATUS_HTTP.PRECONDICAO_FALHOU)
      return { tipo: 'desatualizado', relido: await this.reler() };
    return { tipo: 'recusado', recusa: { problema: resposta.problem, incerta: false } };
  }

  private aplicar(resposta: Extract<RespostaDoModo, { ok: true }>): DesfechoDaDefinicao {
    this.descartarLeitura();
    this.vigente.set(lidoDa(resposta));
    return { tipo: 'gravado' };
  }

  /** A leitura em curso, se houver, deixa de valer. */
  private descartarLeitura(): void {
    this.ordem.descartar();
    this.historicoFalhou.set(false);
    this.lendo.set(false);
  }

  private async mandar(
    escolhido: ModoDeDistribuicaoCodigo,
    revisao: string,
  ): Promise<RespostaDoModo | null> {
    if (this.local === null) return null;
    const pedido = { formaDeEncaminhamento: escolhido };
    const contexto = comRecusaDePermissaoTratadaNaChamada();
    try {
      return await firstValueFrom(this.api.definir(this.local, pedido, revisao, contexto));
    } catch {
      return null;
    }
  }

  private async consultar(): Promise<ModoLido | null> {
    if (this.local === null) return null;
    try {
      const contexto = comRecusaDePermissaoTratadaNaChamada();
      const resposta = await firstValueFrom(this.api.obter(this.local, contexto));
      return resposta.ok ? lidoDa(resposta) : null;
    } catch {
      return null;
    }
  }
}
