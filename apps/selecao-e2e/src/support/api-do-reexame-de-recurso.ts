import type { Page } from '@playwright/test';
import type { PedidoDeReexameDto } from '@uniplus/shared-data/selecao';
import type { JsonDaApi } from '@uniplus/shared-e2e';
import {
  CONCLUIDO_EM,
  CONTEUDO_DO_RECURSO,
  DECIDIDO_EM_PARTE,
  RECURSO,
  TUDO_DECIDIDO,
  reexameAberto,
  reexameNaLista,
} from '../fixtures/reexame-de-recurso';
import {
  ServidorDoParecer,
  problema,
  type PedidoRecebido,
  type Resposta,
} from './api-do-parecer-dos-documentos';

export interface OpcoesDoReexame {
  /** Como o reexame está quando a tela abre; sem ela, com os dois documentos por decidir. */
  readonly estado?: 'pendente' | 'aguardando' | 'concluido';
  /** A leitura do reexame aberto responde que ele não está disponível. */
  readonly indisponivel?: boolean;
}

const DECIDIDO_NO_INICIO = {
  pendente: null,
  aguardando: DECIDIDO_EM_PARTE,
  concluido: TUDO_DECIDIDO,
} as const;

/** A API da banca com um recurso a reexaminar, além do que o parecer já simula. */
export class ServidorDoReexame extends ServidorDoParecer {
  private decidido: JsonDaApi<PedidoDeReexameDto> | null;
  private respostaDaConclusao: Promise<void> = Promise.resolve();
  private respostaDaLista: 'com-reexame' | 'vazia' | 'recusada' = 'com-reexame';

  constructor(private readonly reexame: OpcoesDoReexame = {}) {
    super();
    this.decidido = DECIDIDO_NO_INICIO[reexame.estado ?? 'pendente'];
  }

  override async instalar(page: Page): Promise<void> {
    await super.instalar(page);
    await page.route(/\/bancas\/[^/]+\/reexames-de-recurso/, async (route) => {
      if (route.request().method() === 'POST') await this.respostaDaConclusao;
      await this.entregar(route, (pedido) => this.doReexame(pedido));
    });
  }

  /** A conclusão fica sem resposta até chamarem a função devolvida. */
  reterAConclusao(): () => void {
    let liberar: () => void = () => undefined;
    this.respostaDaConclusao = new Promise((resolve) => (liberar = resolve));
    return () => liberar();
  }

  /** A partir daqui a lista da banca vem vazia. */
  esvaziarALista(): void {
    this.respostaDaLista = 'vazia';
  }

  /** A partir daqui a pessoa já não tem acesso à lista dos reexames. */
  recusarALista(): void {
    this.respostaDaLista = 'recusada';
  }

  private doReexame(pedido: PedidoRecebido): Resposta {
    const [, resto] = pedido.caminho.split('/reexames-de-recurso');
    if (!resto) return this.listaDeReexames();
    if (resto === `/${RECURSO}`) return this.leituraDoReexame();
    if (resto === `/${RECURSO}/conclusao`) return this.concluir(pedido);
    return problema(404, 'uniplus.nao_simulado', 'Rota não simulada');
  }

  private aberto() {
    return reexameAberto(this.decidido, this.reexame.estado === 'aguardando');
  }

  private listaDeReexames(): Resposta {
    if (this.respostaDaLista === 'recusada') {
      return problema(403, 'uniplus.auth.forbidden', 'Seu acesso a esta banca terminou.');
    }
    const corpo = this.respostaDaLista === 'vazia' ? [] : [reexameNaLista(this.aberto())];
    return { corpo, cabecalhos: { 'X-Total-Count': String(corpo.length) } };
  }

  private leituraDoReexame(): Resposta {
    if (this.reexame.indisponivel) {
      const codigo = 'uniplus.selecao.recurso.reexame_nao_encontrado';
      return problema(404, codigo, 'Reexame não encontrado.');
    }
    return { corpo: { ...this.aberto(), ...CONTEUDO_DO_RECURSO } };
  }

  private concluir({ corpo }: PedidoRecebido): Resposta {
    this.decidido = corpo as JsonDaApi<PedidoDeReexameDto>;
    const feito = { recursoId: RECURSO, concluidoEm: CONCLUIDO_EM, aguardandoVerificacao: 0 };
    return { status: 201, corpo: feito };
  }
}
