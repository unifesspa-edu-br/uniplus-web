import type { Page, Route } from '@playwright/test';
import type {
  ComprovanteDaConvocacaoDto,
  ConvocacaoDaInscricaoDto,
  FormularioDaConvocacaoDto,
  FormularioDaConvocacaoResumoDto,
  RascunhoDaConvocacaoRequest,
  SituacaoDoPrazoDeEnvioCodigo,
  SituacaoDoPreenchimentoCodigo,
  SituacaoDoVinculoAtivoCodigo,
} from '@uniplus/shared-data/selecao';
import { SENHA_DAS_PERSONAS } from '@uniplus/shared-e2e';
import { formulario } from './inscricao-para-refluxo';
import { keycloakLogin } from './keycloak-login';
import { CABECALHOS_DA_API } from './lista-de-espera-simulada';
import {
  CONVOCACAO_SIMULADA,
  inscricaoSimulada,
  PROCESSO_SIMULADO_ID,
  simularMinhasInscricoes,
} from './minhas-inscricoes-simuladas';

/** Um nome tão longo quanto os dos cursos de fora da sede, para provar que a página o quebra. */
export const CURSO_DE_NOME_LONGO =
  'Licenciatura em Educação do Campo com Habilitação em Ciências Agrárias e da Natureza — Unidade Exemplo — São Félix do Xingu — Integral (Vespertino e Noturno)';

export const OUTRA_CONVOCACAO: ConvocacaoDaInscricaoDto = {
  ...CONVOCACAO_SIMULADA,
  id: '0199e000-0000-7000-8000-0000000000c2',
  numeroDaChamada: 2,
};
const CONVOCACAO = { ...CONVOCACAO_SIMULADA, nomeDoCurso: CURSO_DE_NOME_LONGO };
const CAMINHO_DA_PAGINA = `/inscricao/${PROCESSO_SIMULADO_ID}/convocacoes/${CONVOCACAO.id}/formularios/HABILITACAO`;
const CAMINHO_DO_FORMULARIO =
  /\/api\/selecao\/processos-seletivos\/[^/]+\/inscricao\/convocacoes\/[^/]+\/formularios\/[^/]+$/;

/** O envio vai de 09h de 3 de fevereiro a 18h de 4 de fevereiro, em Belém. */
export const COM_PRAZO_ABERTO: FormularioDaConvocacaoResumoDto = CONVOCACAO.formularios[0];
export const COM_PRAZO_NAO_ABERTO: FormularioDaConvocacaoResumoDto = {
  ...COM_PRAZO_ABERTO,
  situacaoDoPrazo: {
    codigo: 'NAO_ABERTO' as SituacaoDoPrazoDeEnvioCodigo,
    rotulo: 'Não aberto',
  },
  aceitaRascunho: false,
};
export const COM_PRAZO_ENCERRADO: FormularioDaConvocacaoResumoDto = {
  ...COM_PRAZO_ABERTO,
  situacaoDoPrazo: { codigo: 'ENCERRADO' as SituacaoDoPrazoDeEnvioCodigo, rotulo: 'Encerrado' },
  aceitaRascunho: false,
};

export function comEnvio(resumo: FormularioDaConvocacaoResumoDto): FormularioDaConvocacaoResumoDto {
  return {
    ...resumo,
    situacao: { codigo: 'ENVIADO' as SituacaoDoPreenchimentoCodigo, rotulo: 'Enviado' },
    enviadoEm: '2027-02-03T13:22:10Z',
    jaEnviado: true,
    aceitaRascunho: false,
    numeroDoUltimoComprovante: 1,
  };
}

export const VINCULO_NAO_SE_APLICA: ComprovanteDaConvocacaoDto['consultaDeVinculo'] = {
  situacao: { codigo: 'NAO_SE_APLICA' as SituacaoDoVinculoAtivoCodigo, rotulo: 'Não se aplica' },
  consultadaEm: null,
};

const SEM_DOCUMENTOS_VINCULO_NEM_CONFIRMACAO: Pick<
  FormularioDaConvocacaoDto,
  'documentos' | 'consultaDeVinculo'
> = {
  documentos: { fases: [] },
  consultaDeVinculo: { ...VINCULO_NAO_SE_APLICA, podeVerificar: false },
};

const FORMULARIO_AINDA_NAO_PREENCHIDO: Pick<
  FormularioDaConvocacaoDto,
  'respostas' | 'grupos' | 'aceites' | 'confirmacaoDoEmail'
> = {
  respostas: {},
  grupos: {},
  aceites: [],
  confirmacaoDoEmail: null,
};

function formularioDaConvocacao(
  resumo: FormularioDaConvocacaoResumoDto,
): FormularioDaConvocacaoDto {
  return {
    formulario: { ...formulario, codigo: resumo.codigo },
    resumo,
    ...FORMULARIO_AINDA_NAO_PREENCHIDO,
    dadosConhecidos: { MODALIDADE_CONVOCACAO: CONVOCACAO.modalidadeCodigo },
    ...SEM_DOCUMENTOS_VINCULO_NEM_CONFIRMACAO,
    eTag: '"inscricao:1:convocacao:HABILITACAO"',
  };
}

export interface RespostaDaApi {
  readonly status: number;
  readonly contentType: string;
  readonly corpo: unknown;
  /** A versão que a gravação criou, no cabeçalho `ETag`. */
  readonly eTag?: string;
}

export function responder(
  rota: Route,
  { status, contentType, corpo, eTag }: RespostaDaApi,
): Promise<void> {
  const headers = {
    ...CABECALHOS_DA_API,
    'access-control-allow-methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'access-control-expose-headers': 'ETag',
    ...(eTag ? { ETag: eTag } : {}),
  };
  return rota.request().method() === 'OPTIONS' || status === 204
    ? rota.fulfill({ status: 204, headers })
    : rota.fulfill({ status, contentType, headers, body: JSON.stringify(corpo) });
}

async function responderAoFormulario(
  page: Page,
  respostaPara: (rota: Route) => RespostaDaApi,
): Promise<void> {
  await page.route(CAMINHO_DO_FORMULARIO, (rota) => responder(rota, respostaPara(rota)));
}

/** Responde à leitura do formulário da convocação, para quem chega a ele por dentro do portal. */
export function simularFormularioDaConvocacao(
  page: Page,
  resumo: FormularioDaConvocacaoResumoDto,
): Promise<void> {
  return responderAoFormulario(page, () => formularioAberto(formularioDaConvocacao(resumo)));
}

async function abrirComResposta(
  page: Page,
  respostaPara: (rota: Route) => RespostaDaApi,
): Promise<void> {
  await responderAoFormulario(page, respostaPara);
  await page.goto(CAMINHO_DA_PAGINA);
  await keycloakLogin(page, 'betina.neves', SENHA_DAS_PERSONAS, {
    expectRedirectTo: new RegExp(CAMINHO_DA_PAGINA),
  });
}

/** Abre a página do formulário da convocação pelo endereço dela, com login real e API simulada. */
export async function abrirFormularioDaConvocacao(
  page: Page,
  resumo: FormularioDaConvocacaoResumoDto,
): Promise<void> {
  const convocacao = { ...CONVOCACAO, formularios: [resumo] };
  await simularMinhasInscricoes(page, [inscricaoSimulada(true)], [convocacao]);
  await abrirComResposta(page, () => formularioAberto(formularioDaConvocacao(resumo)));
}

function formularioAberto(corpo: FormularioDaConvocacaoDto): RespostaDaApi {
  const contentType = 'application/vnd.uniplus.formulario-da-convocacao.v1+json';
  return { status: 200, contentType, corpo };
}

type Respostas = NonNullable<RascunhoDaConvocacaoRequest['respostas']>;

/** O formulário que a API guarda: cada gravação cria uma revisão e só entra com a versão mais nova. */
export class FormularioGuardado {
  private revisao = 1;
  respostas: Respostas = {};

  /** O que outra aba da mesma pessoa grava enquanto a página está aberta. */
  gravar(respostas: Respostas): void {
    this.respostas = respostas;
    this.criarRevisao();
  }

  protected criarRevisao(): void {
    this.revisao += 1;
  }

  protected conteudo(): FormularioDaConvocacaoDto {
    const { eTag, respostas } = this;
    return { ...formularioDaConvocacao(COM_PRAZO_ABERTO), eTag, respostas };
  }

  responder(rota: Route): RespostaDaApi {
    const pedido = rota.request();
    if (pedido.method() === 'PUT') {
      if (pedido.headers()['if-match'] !== this.eTag) return VERSAO_ANTIGA;
      this.gravar((pedido.postDataJSON() as RascunhoDaConvocacaoRequest).respostas ?? {});
    }
    return formularioAberto(this.conteudo());
  }

  protected get eTag(): string {
    return `"inscricao:${this.revisao}:convocacao:HABILITACAO"`;
  }
}

export const VERSAO_ANTIGA: RespostaDaApi = {
  status: 412,
  contentType: 'application/problem+json',
  corpo: {
    type: 'https://exemplo.unifesspa.edu.br/erros/precondicao-falhou',
    title: 'A inscrição foi alterada depois que você a abriu',
    status: 412,
    code: 'uniplus.selecao.inscricao.precondicao_falhou',
    traceId: '0',
  },
};

/** Abre a página com o prazo aberto e uma API simulada que guarda o que a página salva. */
export async function abrirFormularioQueSalva(page: Page): Promise<FormularioGuardado> {
  const guardado = new FormularioGuardado();
  await abrirFormularioGuardado(page, guardado);
  return guardado;
}

/** Abre a página com o prazo aberto e o que a API simulada guarda, para uma ou mais convocações. */
export async function abrirFormularioGuardado(
  page: Page,
  guardado: FormularioGuardado,
  outras: readonly ConvocacaoDaInscricaoDto[] = [],
): Promise<void> {
  await simularMinhasInscricoes(page, [inscricaoSimulada(true)], [CONVOCACAO, ...outras]);
  await abrirComResposta(page, (rota) => guardado.responder(rota));
}

/** Abre o endereço de uma convocação que a API diz não existir para a pessoa. */
export async function abrirConvocacaoInexistente(page: Page, titulo: string): Promise<void> {
  await simularMinhasInscricoes(page, [inscricaoSimulada(true)]);
  await abrirComResposta(page, () => ({
    status: 404,
    contentType: 'application/problem+json',
    corpo: {
      type: 'https://exemplo.unifesspa.edu.br/erros/convocacao-de-teste',
      title: titulo,
      status: 404,
      code: 'uniplus.selecao.convocacao_de_teste',
      traceId: '0',
    },
  }));
}
