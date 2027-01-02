import type { Page, Route } from '@playwright/test';
import type { JsonDaApi } from '@uniplus/shared-e2e';
import type {
  AtoDoProcessoDto,
  ConferenciaDoResultadoPreliminar,
} from '@uniplus/shared-data/selecao';

import { atoDoProcesso } from '../fixtures/processo-da-revisao';
import { CONFERENCIA_DA_CHAMADA } from '../fixtures/resultado-preliminar';
import { LISTA_PRONTA } from './api-da-lista-da-chamada';
import { responder } from './api-do-resultado';
import { abrirComoQuemPublica, CHAMADA } from './api-do-resultado-preliminar';
import { problema, recusar } from './api-da-unidade-da-fase';
import { EnvioDeAnexosMockado } from './envio-de-anexos';
import { AssinadosSimulados } from './envio-dos-assinados';

/** A publicação do resultado de uma chamada simulada: o assinado, o texto, o pedido e o ato. */

type Conferencia = JsonDaApi<ConferenciaDoResultadoPreliminar>;

/** A lista que abre com a tela e a que aparece quando a chamada é fechada de novo. */
const DOCUMENTO = '/resultado-preliminar/documentos-do-resultado/lista-[12]';
const PUBLICACOES = /\/chamadas\/[^/]+\/publicacoes$/;

export const ATO: JsonDaApi<AtoDoProcessoDto> = {
  ...atoDoProcesso(),
  cicloDoItem: 1,
  publicacaoSubstituidaId: null,
};

const RECURSO = {
  inicioDaAdmissao: '2027-02-12T12:00:00Z',
  inicioDaContagem: '2027-02-15T11:00:00Z',
  encerraEm: '2027-02-18T03:00:00Z',
};

export const SEM_ASSINADO = {
  codigo: 'uniplus.selecao.documento_do_resultado.sem_arquivo_assinado',
  mensagem: 'Faltam os arquivos assinados de 1 das 1 partes das listas.',
};

const JA_PUBLICADO = {
  codigo: 'uniplus.selecao.ato_do_processo.produto_ja_publicado',
  mensagem: 'O resultado desta chamada já foi publicado.',
};

export const RECUSAS_DA_PUBLICACAO = [
  {
    code: 'uniplus.selecao.documento_do_resultado.sem_arquivo_assinado',
    message: 'Faltam os arquivos assinados de 1 das 1 partes das listas.',
  },
  {
    code: 'uniplus.selecao.ato_do_processo.politica_de_divulgacao_nao_confirmada',
    message: 'Confirme a política de divulgação do certame.',
  },
];

/** Como a API responde ao primeiro pedido de publicação; os seguintes são aceitos. */
export type PrimeiraResposta = 'aceita' | 'recusa' | 'sem-resposta' | 'publicado-por-outra-pessoa';

export interface CenarioDaPublicacao {
  readonly primeiraResposta?: PrimeiraResposta;
  /** `false` deixa a lista sem o assinado, e a publicação à espera dele. */
  readonly assinada?: boolean;
  /** `false` é a conta a que a API não oferece a publicação. */
  readonly podePublicar?: boolean;
  readonly impedimentos?: Conferencia['impedimentos'];
  /** Início da fase; com data futura, a publicação é antes da data prevista. */
  readonly inicioDaFase?: string;
  /** Na recusa, a chamada já foi fechada de novo: a releitura traz outra lista, assinada. */
  readonly listaNovaNaRecusa?: boolean;
  /** Segura a resposta da publicação até o teste a soltar. */
  readonly antesDeResponder?: Promise<void>;
}

export interface PedidoDePublicacao {
  readonly chave: string;
  readonly corpo: unknown;
}

export class PublicacaoSimulada {
  readonly pedidos: PedidoDePublicacao[] = [];
  private publicado = false;
  private idDaLista = LISTA_PRONTA.id;
  readonly assinados = new AssinadosSimulados({
    caminho: DOCUMENTO,
    base: () => ({ ...LISTA_PRONTA, id: this.idDaLista }),
  });

  constructor(private readonly cenario: CenarioDaPublicacao) {
    if (cenario.assinada !== false) this.assinados.jaConfirmado(1);
  }

  /** A conferência é lida a cada pedido: traz a situação como ela está no momento. */
  conferencia(): Conferencia {
    const lista = this.lista();
    const assinada = lista.arquivos.every((arquivo) => arquivo.assinadoConfirmado !== null);
    const impedimentos = this.impedimentos(assinada);
    const { podePublicar = true } = this.cenario;
    return {
      ...CONFERENCIA_DA_CHAMADA,
      inicioDaFase: this.cenario.inicioDaFase ?? null,
      lista,
      contaPodeAbrirArquivos: true,
      impedimentos,
      podePublicar: podePublicar && !this.publicado && impedimentos.length === 0,
      ...this.atoERecurso(),
    };
  }

  /** O ato e o prazo de recurso só existem depois de publicado. */
  private atoERecurso(): Pick<Conferencia, 'ato' | 'recurso'> {
    return this.publicado ? { ato: ATO, recurso: RECURSO } : { ato: null, recurso: null };
  }

  /** A partir daqui, as leituras trazem o ato publicado fora desta tela. */
  publicarPorOutraPessoa(): void {
    this.publicado = true;
  }

  /** A lista pronta, com o assinado de cada parte como está no momento. */
  private lista(): NonNullable<Conferencia['lista']> {
    const [parte] = LISTA_PRONTA.arquivos;
    const { arquivos } = this.assinados.consultar();
    const doMomento = arquivos.map((atual) => ({ ...parte, ...atual }));
    return { ...LISTA_PRONTA, id: this.idDaLista, arquivos: doMomento };
  }

  async instalar(page: Page): Promise<void> {
    await this.assinados.instalar(page);
    await new EnvioDeAnexosMockado().instalar(page);
    await page.route(PUBLICACOES, (route) => this.publicar(route));
  }

  private impedimentos(assinada: boolean): Conferencia['impedimentos'] {
    if (this.publicado) return [JA_PUBLICADO];
    return this.cenario.impedimentos ?? (assinada ? [] : [SEM_ASSINADO]);
  }

  private async publicar(route: Route): Promise<void> {
    if (route.request().method() === 'OPTIONS') return responder(route, null);
    const chave = route.request().headers()['idempotency-key'];
    this.pedidos.push({ chave, corpo: route.request().postDataJSON() });
    await this.cenario.antesDeResponder;
    const resposta = this.pedidos.length === 1 ? this.cenario.primeiraResposta : 'aceita';
    if (resposta === 'sem-resposta') return route.abort('connectionrefused');
    if (resposta === 'recusa') return this.recusarOPedido(route);
    this.publicado = true;
    if (resposta === 'publicado-por-outra-pessoa') {
      const { codigo, mensagem } = JA_PUBLICADO;
      return this.recusar(route, [{ code: codigo, message: mensagem }]);
    }
    await responder(route, { atoId: ATO.id }, 201);
  }

  private recusarOPedido(route: Route): Promise<void> {
    if (this.cenario.listaNovaNaRecusa) this.idDaLista = 'lista-2';
    return this.recusar(route, RECUSAS_DA_PUBLICACAO);
  }

  private recusar(route: Route, erros: typeof RECUSAS_DA_PUBLICACAO): Promise<void> {
    const titulo = 'O resultado não pode ser publicado';
    return recusar(route, problema(422, erros[0].code, titulo, erros));
  }
}

/** Abre a conferência da chamada pronta para publicar, como o cenário a descreve. */
export async function abrirConferenciaParaPublicar(
  page: Page,
  cenario: CenarioDaPublicacao = {},
): Promise<PublicacaoSimulada> {
  const api = new PublicacaoSimulada(cenario);
  await abrirComoQuemPublica(page, CHAMADA, {
    conferencia: () => api.conferencia(),
    antesDeAbrir: () => api.instalar(page),
  });
  return api;
}
