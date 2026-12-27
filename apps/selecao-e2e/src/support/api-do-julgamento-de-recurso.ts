import type { Page, Route } from '@playwright/test';
import { mockPermissoesEfetivas } from '@uniplus/shared-e2e';
import type {
  ExibicaoDoValorDoItemCodigo,
  FormaDoValorDoItemCodigo,
  FuncaoNaBancaCodigo,
  SentidoDoMotivoCodigo,
  SituacaoDaEdicaoComparadaCodigo,
  SituacaoDoJulgamentoCodigo,
  SituacaoDoResultadoContestadoCodigo,
  SituacaoNoCursoCodigo,
} from '@uniplus/shared-data/selecao';
import type {
  CapacidadesNaBancaDto,
  ConteudoDoRecursoParaABancaDto,
  JulgamentoDeRecursoParaABancaDto,
  PedidoDeDecisaoDoJulgamento,
  PedidoDePropostaDoJulgamento,
  PedidoDeVotoNoJulgamento,
  PropostaDoJulgamentoDto,
} from '@uniplus/shared-data/selecao';

const PROCESSO = '00000000-0000-4000-8000-000000000001';
const FASE = '00000000-0000-4000-8000-000000000002';
const BANCA = '00000000-0000-4000-8000-000000000003';
const JULGAMENTO = '00000000-0000-4000-8000-000000000004';
const DATA = '2026-12-01T12:00:00Z';
export const LISTA = `/processo-seletivo/${PROCESSO}/fases/${FASE}/bancas/${BANCA}/recursos`;
export const DETALHE = `${LISTA}/${JULGAMENTO}`;
export const API = `/api/selecao/processos-seletivos/${PROCESSO}/fases/${FASE}/bancas/${BANCA}/julgamentos-de-recurso`;
const CABECALHOS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, OPTIONS',
  'access-control-allow-headers': 'authorization, accept, content-type, idempotency-key',
  'access-control-expose-headers': 'X-Total-Count',
};
const rotulo = <T extends string>(codigo: T, texto: string) => ({ codigo, rotulo: texto });
const DESFAVORAVEL = rotulo('DESFAVORAVEL' as SentidoDoMotivoCodigo.DESFAVORAVEL, 'Desfavorável');
const FAVORAVEL = rotulo('FAVORAVEL' as SentidoDoMotivoCodigo.FAVORAVEL, 'Favorável');
const MOTIVO = { id: 'motivo', nome: 'Nota mantida', sentido: DESFAVORAVEL };
const CAPACIDADES: CapacidadesNaBancaDto = {
  gerarEnvioAoInep: false,
  importarRetornoDoInep: false,
  consultarRetornoDoInep: false,
  consultarEnviosDoInep: false,
  resolverConflitoDoInep: false,
  decidirHomologacao: false,
  bancasDeHomologacao: [],
  bancasDeAvaliacao: [],
  emitirParecerDaClassificacao: false,
  bancasDaClassificacao: [],
  bancasComSessoes: [],
  bancasDeRecurso: [
    {
      faseId: FASE,
      bancaId: BANCA,
      nome: 'Banca fictícia',
      podePresidir: true,
      decididoPorUmaPessoa: false,
    },
  ],
};
const BASE = {
  id: JULGAMENTO,
  numeroInscricao: '12345',
  nome: 'Pessoa fictícia',
  analiseContestada: { nome: 'Classificação', chamada: null },
  decisao: {
    tipoFaseOrigemId: null,
    etapaProcessoId: null,
    tipoDeDecisao: 'CLASSIFICACAO',
    alvo: null,
    chamadaId: null,
  },
  encaminhadoEm: DATA,
  fimDoPrazoDeRecurso: DATA,
  situacao: rotulo(
    'PRONTO_PARA_JULGAR' as SituacaoDoJulgamentoCodigo.PRONTO_PARA_JULGAR,
    'Pronto para julgar',
  ),
  decididoPorUmaPessoa: false,
  atribuicao: null,
};
const CONTEUDO: ConteudoDoRecursoParaABancaDto = {
  pessoa: { nome: 'Pessoa fictícia' },
  recursos: [
    {
      versao: 1,
      apresentadaEm: DATA,
      documentos: [],
      secoes: [
        {
          codigo: 'razoes',
          titulo: 'Razões',
          grupos: [],
          itens: [
            {
              rotulo: 'Texto do recurso',
              descricao: '',
              tipo: rotulo('TEXTO' as FormaDoValorDoItemCodigo.TEXTO, 'Texto'),
              componente: rotulo('PADRAO' as ExibicaoDoValorDoItemCodigo.PADRAO, 'Padrão'),
              valor: 'Peço a conferência da nota informada.',
            },
          ],
        },
      ],
    },
  ],
  resultadoContestado: {
    situacao: rotulo('PARECER' as SituacaoDoResultadoContestadoCodigo.PARECER, 'Parecer'),
    itensDoEdital: [],
    documentos: [],
    cursos: [
      {
        nome: 'Curso fictício',
        ofertaCursoOrigemId: 'curso',
        opcao: 1,
        eliminada: false,
        posicao: null,
        notaFinal: null,
        notaSemAcrescimo: null,
        acrescimoAplicado: null,
        empateSemCriterio: null,
        situacao: rotulo('CLASSIFICADA' as SituacaoNoCursoCodigo.CLASSIFICADA, 'Classificada'),
        causas: [],
        edicoes: [
          {
            edicao: '2025',
            situacao: rotulo('VALIDA' as SituacaoDaEdicaoComparadaCodigo.VALIDA, 'Válida'),
            valor: null,
            valorSemAcrescimo: null,
            usada: true,
            motivoDaEscolha: null,
            areaDoDesempate: null,
            zeroPorAusencia: false,
            causas: [],
            notasDasAreas: [],
          },
        ],
      },
    ],
  },
};

interface Pedido {
  caminho: string;
  corpo: unknown;
  chave: string | undefined;
}

type SituacaoDaNota = NonNullable<PropostaDoJulgamentoDto['notas']>[number]['situacao']['codigo'];

function notasDaProposta(corpo: PedidoDePropostaDoJulgamento) {
  return corpo.notas?.map((nota) => ({
    edicaoCodigo: nota.edicaoCodigo ?? '',
    areaCodigo: nota.areaCodigo ?? '',
    nota: nota.nota ?? 0,
    situacao: rotulo(
      nota.situacao as SituacaoDaNota,
      nota.situacao === 'PRESENTE' ? 'Presente' : 'Ausente',
    ),
  }));
}

export class ServidorDoJulgamento {
  readonly detalheId = JULGAMENTO;
  readonly pedidos: Pedido[] = [];
  readonly votosDeOutrasPessoas: ('FAVORAVEL' | 'DESFAVORAVEL')[] = [];
  proposta: JulgamentoDeRecursoParaABancaDto['proposta'] = null;
  voto: 'FAVORAVEL' | 'DESFAVORAVEL' | null = null;
  encerrada = false;
  decisao: JulgamentoDeRecursoParaABancaDto['decisaoDoRecurso'] = null;
  devolucao: JulgamentoDeRecursoParaABancaDto['ultimaDevolucao'] = null;
  numero = 0;
  edicoesDoEnemQueAceitamNota: JulgamentoDeRecursoParaABancaDto['edicoesDoEnemQueAceitamNota'];
  conteudo = CONTEUDO;
  recusarNota = false;

  async instalar(page: Page, permitido = true): Promise<void> {
    await page.route(/\/api\//, (route) => route.fulfill({ status: 404, headers: CABECALHOS }));
    await mockPermissoesEfetivas(page, permitido ? ['selecao:recursos:julgar'] : []);
    await page.route(/\/capacidades-na-banca(\?.*)?$/, (route) =>
      route.fulfill({ headers: CABECALHOS, json: CAPACIDADES }),
    );
    await page.route(new RegExp(`${API}(?:/|\\?|$)`), (route) => this.atender(route));
  }

  private get votos(): ('FAVORAVEL' | 'DESFAVORAVEL')[] {
    return [...this.votosDeOutrasPessoas, ...(this.voto ? [this.voto] : [])];
  }

  private placar() {
    const favoraveis = this.votos.filter((voto) => voto === 'FAVORAVEL').length;
    const desfavoraveis = this.votos.length - favoraveis;
    const sentido =
      favoraveis === desfavoraveis
        ? this.voto
        : favoraveis > desfavoraveis
          ? 'FAVORAVEL'
          : 'DESFAVORAVEL';
    return {
      favoraveis,
      desfavoraveis,
      sentido: sentido === 'FAVORAVEL' ? FAVORAVEL : DESFAVORAVEL,
    };
  }

  private participacao(): JulgamentoDeRecursoParaABancaDto['minhaParticipacao'] {
    const impedimentos =
      !this.proposta || this.encerrada || this.votos.length < 2 || !this.voto
        ? [{ codigo: 'votos', mensagem: 'Faltam votos para encerrar a votação.' }]
        : [];
    return {
      funcao: rotulo('PRESIDENCIA' as FuncaoNaBancaCodigo.PRESIDENCIA, 'Presidência'),
      voto: this.voto ? (this.voto === 'FAVORAVEL' ? FAVORAVEL : DESFAVORAVEL) : null,
      conduz: true,
      podeVotar: !!this.proposta && !this.encerrada,
      podeEncerrar: impedimentos.length === 0,
      impedimentosDoEncerramento: impedimentos,
    };
  }

  private votacao(): JulgamentoDeRecursoParaABancaDto['votacao'] {
    if (!this.proposta) return null;
    return {
      votosNecessarios: 2,
      votosRegistrados: this.votos.length,
      faltam: Math.max(0, 2 - this.votos.length),
      encerraSozinha: false,
      placar: this.encerrada ? this.placar() : null,
    };
  }

  private detalhe(): JulgamentoDeRecursoParaABancaDto {
    return {
      ...BASE,
      situacao: this.decisao
        ? rotulo('DECIDIDO' as SituacaoDoJulgamentoCodigo.DECIDIDO, 'Decidido')
        : BASE.situacao,
      proposta: this.proposta,
      decisaoDoRecurso: this.decisao,
      ultimaDevolucao: this.devolucao,
      minhaParticipacao: this.participacao(),
      votacao: this.votacao(),
      motivosAceitos: [MOTIVO],
      edicoesDoEnemQueAceitamNota: this.edicoesDoEnemQueAceitamNota,
    };
  }

  private propor(corpo: PedidoDePropostaDoJulgamento) {
    if (this.proposta || this.decisao) return null;
    this.numero++;
    this.proposta = {
      id: `proposta-${this.numero}`,
      numero: this.numero,
      registradaEm: DATA,
      melhora: false,
      ...(corpo.notas?.length ? { notas: notasDaProposta(corpo) } : {}),
    };
    return { id: this.proposta.id, melhora: false };
  }

  private votar(corpo: PedidoDeVotoNoJulgamento) {
    if (!this.proposta || this.encerrada || !['FAVORAVEL', 'DESFAVORAVEL'].includes(corpo.sentido))
      return null;
    this.voto = corpo.sentido;
    return { id: 'voto', votacaoEncerrada: false };
  }

  private encerrar() {
    if (!this.proposta || this.encerrada || this.votos.length < 2 || !this.voto) return null;
    this.encerrada = true;
    return { id: 'encerramento' };
  }

  private devolver(corpo: { justificativa: string }) {
    if (!this.proposta || this.decisao || !corpo.justificativa?.trim()) return null;
    this.devolucao = { justificativa: corpo.justificativa, devolvidaEm: DATA };
    this.proposta = null;
    this.voto = null;
    this.votosDeOutrasPessoas.length = 0;
    this.encerrada = false;
    return { id: 'devolucao' };
  }

  private decisaoPermitida(corpo: PedidoDeDecisaoDoJulgamento): boolean {
    return (
      !!this.proposta &&
      this.encerrada &&
      !this.decisao &&
      corpo.propostaId === this.proposta.id &&
      corpo.motivoId === MOTIVO.id &&
      !!corpo.justificativa?.trim() &&
      this.placar().sentido.codigo === 'DESFAVORAVEL'
    );
  }

  private decidir(corpo: PedidoDeDecisaoDoJulgamento) {
    if (!this.decisaoPermitida(corpo)) return null;
    this.decisao = {
      sentido: DESFAVORAVEL,
      motivo: MOTIVO,
      justificativa: corpo.justificativa,
      itensDoEdital: corpo.itensDoEdital,
      decididaEm: DATA,
    };
    return { id: 'decisao' };
  }

  private escrever(pedido: Pedido) {
    const caminho = pedido.caminho;
    const raiz = `${API}/${JULGAMENTO}`;
    if (!pedido.chave) return null;
    if (caminho === `${raiz}/propostas`)
      return this.propor(pedido.corpo as PedidoDePropostaDoJulgamento);
    if (caminho === `${raiz}/decisao`)
      return this.decidir(pedido.corpo as PedidoDeDecisaoDoJulgamento);
    return this.escreverNaProposta(pedido, `${raiz}/propostas/${this.proposta?.id}`);
  }

  private escreverNaProposta(pedido: Pedido, proposta: string) {
    const caminho = pedido.caminho;
    if (caminho === `${proposta}/votos`)
      return this.votar(pedido.corpo as PedidoDeVotoNoJulgamento);
    if (caminho === `${proposta}/encerramento`) return this.encerrar();
    if (caminho === `${proposta}/devolucao`)
      return this.devolver(pedido.corpo as { justificativa: string });
    return null;
  }

  private ler(caminho: string) {
    if (caminho === API) return [BASE];
    if (caminho === `${API}/${JULGAMENTO}`) return this.detalhe();
    if (caminho === `${API}/${JULGAMENTO}/conteudo`) return this.conteudo;
    return null;
  }

  private async atender(route: Route): Promise<void> {
    const requisicao = route.request();
    if (requisicao.method() === 'OPTIONS')
      return route.fulfill({ status: 204, headers: CABECALHOS });
    const pedido = this.registrarPedido(route);
    const escrita = requisicao.method() === 'POST';
    if (escrita) this.pedidos.push(pedido);
    if (escrita && this.recusarNota && pedido.caminho === `${API}/${JULGAMENTO}/propostas`)
      return this.recusarNotaDaProposta(route);
    const corpo = escrita ? this.escrever(pedido) : this.ler(pedido.caminho);
    return this.responder(route, corpo, escrita);
  }

  private async recusarNotaDaProposta(route: Route): Promise<void> {
    return route.fulfill({
      status: 422,
      headers: CABECALHOS,
      contentType: 'application/problem+json',
      json: {
        type: 'about:blank',
        title: 'Nota recusada',
        status: 422,
        code: 'uniplus.selecao.recurso.nota_invalida',
        traceId: '',
        errors: [
          { field: 'notas[0].nota', code: 'nota_invalida', message: 'Confira a nota informada.' },
        ],
      },
    });
  }

  private registrarPedido(route: Route): Pedido {
    const requisicao = route.request();
    return {
      caminho: new URL(requisicao.url()).pathname,
      corpo: requisicao.postData() ? requisicao.postDataJSON() : null,
      chave: requisicao.headers()['idempotency-key'],
    };
  }

  private async responder(route: Route, corpo: unknown, escrita: boolean): Promise<void> {
    if (!corpo)
      return route.fulfill({
        status: 409,
        headers: CABECALHOS,
        json: { title: 'Pedido fora de ordem', status: 409 },
      });
    return route.fulfill({
      status: escrita ? 201 : 200,
      headers: { ...CABECALHOS, 'X-Total-Count': '1' },
      json: corpo,
    });
  }
}
