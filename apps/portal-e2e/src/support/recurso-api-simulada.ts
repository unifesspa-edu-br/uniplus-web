import type { Page, Request, Route } from '@playwright/test';
import type {
  FormularioApresentadoDoProcessoDto,
  DocumentoNaoAceitoNoRecursoDto,
  DocumentoDoRecursoDto,
  FormatoPermitidoCodigo,
  RecursoDaInscricaoDto,
  RecursoRequest,
} from '@uniplus/shared-data/selecao';
import {
  PROCESSO_SIMULADO_ID,
  inscricaoSimulada,
  simularMinhasInscricoes,
} from './minhas-inscricoes-simuladas';

export const PRAZO_ID = '0199e000-0000-7000-8000-0000000026b1';
export const DADO = 'JUSTIFICATIVA_DO_RECURSO';
export const EXIGENCIA = '0199e000-0000-7000-8000-0000000027e2';
export const EXIGENCIA_COMPLEMENTAR = '0199e000-0000-7000-8000-0000000026d1';
export const CAMINHO = `/inscricao/${PROCESSO_SIMULADO_ID}/recursos`;
export const ARQUIVO_ID = '0199e000-0000-7000-8000-0000000027a1';
const APRESENTACAO_ID = '0199e000-0000-7000-8000-0000000027a2';
const INSTANTE = '2027-01-27T14:05:09Z';
const prazo = {
  inicioDaAdmissao: '2027-01-26T21:00:00Z',
  inicioDaContagem: '2027-01-27T03:00:00Z',
  encerraEm: '2027-01-29T03:00:00Z',
};
const decisao = {
  tipoFaseOrigemId: '0199e000-0000-7000-8000-0000000026c1',
  etapaProcessoId: null,
  tipoDeDecisao: 'CLASSIFICACAO',
  alvo: null,
  chamadaId: null,
};
const situacao: RecursoDaInscricaoDto = {
  prazoDeRecursoId: PRAZO_ID,
  resultado: {
    tipoCodigo: 'RESULTADO_CLASSIFICACAO',
    tipoNome: 'Resultado da classificação',
    ciclo: 1,
    publicadoEm: '2027-01-26T21:00:00Z',
  },
  prazo,
  decisoesContestaveis: [
    { decisao, descricao: 'Classificação', lugar: 'Resultado Final', contestada: false },
  ],
  recurso: null,
  podeApresentar: true,
  podeAlterar: false,
  impedimento: null,
};
type Formulario = FormularioApresentadoDoProcessoDto['formulario'];
type Item = Formulario['coleta']['itens'][number];
type Regra = Formulario['regras']['paginas'][number]['itens'][number];
const formulario: FormularioApresentadoDoProcessoDto = {
  codigo: 'RECURSO',
  obrigatorio: true,
  comprovacaoDocumental: null,
  dependenciasDaAvaliacao: null,
  dependenciasDoFator: null,
  faseId: '0199e000-0000-7000-8000-0000000027a3',
  formulario: {
    titulo: 'Recurso',
    paginas: [
      {
        codigo: 'DADOS',
        codigoNasRegras: 'Recurso:DADOS',
        ordem: 0,
        tipo: {
          codigo: 'SECAO' as Formulario['paginas'][number]['tipo']['codigo'],
          rotulo: 'Seção',
        },
        bloco: null,
        apresentacao: { titulo: 'Justificativa do recurso', descricao: null, aviso: null },
      },
    ],
    termos: [],
    coleta: {
      itens: [
        {
          dadoCodigo: DADO,
          ordem: 0,
          paginaCodigo: 'Recurso:DADOS',
          formato: { codigo: 'LIVRE' as NonNullable<Item['formato']>['codigo'], rotulo: 'Livre' },
          valoresSelecionaveis: null,
          apresentacao: {
            rotulo: 'Justificativa',
            tipoDeCampo: {
              codigo: 'TEXTO' as Item['apresentacao']['tipoDeCampo']['codigo'],
              rotulo: 'Texto',
            },
            ajuda: null,
            pedirConfirmacao: false,
          },
        },
      ],
      grupos: [],
    },
    pressupostos: { datasDeReferenciaDosDados: [], fusoDoEnvio: 'America/Belem', dados: [] },
    regras: {
      paginas: [
        {
          codigo: 'Recurso:DADOS',
          exibicao: null,
          grupos: [],
          itens: [
            {
              dadoCodigo: DADO,
              oferta: null,
              formato: 'LIVRE' as Regra['formato'],
              regras: {
                exibicao: null,
                obrigatoriedade: {
                  tipo: 'SEMPRE' as NonNullable<Regra['regras']['obrigatoriedade']>['tipo'],
                  predicado: null,
                },
                restricoes: [],
                impedimento: null,
              },
            },
          ],
        },
      ],
      termos: [],
      derivacoes: [],
      agregados: [],
    },
  },
};
export interface ApiDoRecurso {
  envios: RecursoRequest[];
  etapasDoAnexo: string[];
  ifMatch: string | null;
  apresentado: boolean;
  prazoEncerrado: boolean;
  recusa: { code: string; detail: string; field?: string } | null;
  documentosNaoAceitos: DocumentoNaoAceitoNoRecursoDto[];
  documentos: DocumentoDoRecursoDto[];
  versao: number;
  acessos: number;
}
export const documentoNaoAceito: DocumentoNaoAceitoNoRecursoDto = {
  decisao: {
    codigo: 'ANALISE_DOCUMENTAL' as DocumentoNaoAceitoNoRecursoDto['decisao']['codigo'],
    rotulo: 'Análise dos documentos',
  },
  exigenciaId: EXIGENCIA,
  ocorrenciaId: null,
  nomeDoDocumento: 'Comprovante de renda',
  pessoaDaFamilia: null,
  motivo: { codigo: 'ILEGIVEL', nome: 'Documento ilegível' },
  texto: 'O documento não pode ser lido.',
  itensDoEdital: [],
  formatosAceitos: [{ codigo: 'PDF' as FormatoPermitidoCodigo, rotulo: 'PDF' }],
  tamanhoMaximoBytes: 2097152,
  arquivos: [],
};
function cabecalhos(pedido: Request): Record<string, string> {
  return {
    'access-control-allow-origin': '*',
    'access-control-allow-methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'access-control-allow-headers':
      pedido.headers()['access-control-request-headers'] ??
      'authorization, accept, content-type, idempotency-key, if-match',
    'access-control-expose-headers': 'ETag',
  };
}
function corpoDaRecusa(recusa: NonNullable<ApiDoRecurso['recusa']>) {
  const { code, detail, field } = recusa;
  return {
    title: detail,
    status: 422,
    code,
    detail,
    traceId: 'a'.repeat(32),
    errors: [{ field, code, message: detail }],
  };
}
function recusar(rota: Route, recusa: NonNullable<ApiDoRecurso['recusa']>): Promise<void> {
  return rota.fulfill({
    status: 422,
    headers: cabecalhos(rota.request()),
    contentType: 'application/problem+json',
    json: corpoDaRecusa(recusa),
  });
}
function reciboDoRecurso(api: ApiDoRecurso) {
  return {
    prazoDeRecursoId: PRAZO_ID,
    numeroInscricao: '2027-000001',
    versao: api.apresentado ? 2 : 1,
    apresentadaEm: INSTANTE,
    codigoDeVerificacao: 'b'.repeat(64),
  };
}
function enviar(rota: Route, api: ApiDoRecurso): Promise<void> {
  api.envios.push(rota.request().postDataJSON() as RecursoRequest);
  api.ifMatch = rota.request().headers()['if-match'] ?? null;
  if (api.recusa) return recusar(rota, api.recusa);
  return rota.fulfill({
    headers: cabecalhos(rota.request()),
    contentType: 'application/vnd.uniplus.recibo-do-recurso.v1+json',
    json: reciboDoRecurso(api),
  });
}
const formularioSemAnexos = {
  prazo,
  formulario,
  documentosAceitos: [
    {
      exigenciaId: EXIGENCIA_COMPLEMENTAR,
      nome: 'Documento complementar',
      obrigatorio: true,
      formatosAceitos: [{ codigo: 'PDF' as FormatoPermitidoCodigo, rotulo: 'PDF' }],
      tamanhoMaximoBytes: 2097152,
    },
  ],
  documentos: [],
};
const arquivoConfirmado = {
  arquivoId: ARQUIVO_ID,
  apresentacaoId: APRESENTACAO_ID,
  exigenciaId: EXIGENCIA_COMPLEMENTAR,
  ocorrenciaId: null,
  tipoDeMidia: 'application/pdf',
  tamanhoBytes: 7,
  hashSha256: 'abc',
  confirmadoEm: INSTANTE,
  situacao: { codigo: 'EM_VERIFICACAO', rotulo: 'Em verificação' },
  mensagem: null,
  rotulo: 'Arquivo 1',
  nomeParaDownload: null,
  daCorrecaoPendente: false,
  retiradoNaCorrecaoPendente: false,
  acoes: { podeRemover: true },
};
function dadosParaEnvioDoDocumento() {
  return {
    arquivoId: ARQUIVO_ID,
    apresentacaoId: APRESENTACAO_ID,
    urlUpload: 'http://armazenamento.test/arquivo',
    contentTypeExigido: 'application/pdf',
    expiraEm: '2999-01-01T00:00:00Z',
  };
}
function documento(rota: Route, api: ApiDoRecurso): Promise<void> {
  const confirmacao = rota.request().url().endsWith('/confirmacao');
  api.etapasDoAnexo.push(confirmacao ? 'confirmar' : 'iniciar');
  const json = confirmacao ? arquivoConfirmado : dadosParaEnvioDoDocumento();
  return rota.fulfill({
    status: confirmacao ? 200 : 201,
    headers: cabecalhos(rota.request()),
    json,
  });
}
const comprovante = {
  numeroInscricao: '2027-000001',
  nome: 'Pessoa candidata',
  processo: 'Processo de teste',
  resultado: 'Classificação',
  apresentadaEm: INSTANTE,
  codigoDeVerificacao: 'b'.repeat(64),
  decisoes: ['Classificação'],
  secoes: [],
  termos: [],
  documentos: [],
};
const recursoGravado = {
  prazoDeRecursoId: PRAZO_ID,
  versao: 1,
  apresentadaEm: INSTANTE,
  podeAlterar: true,
  decisoes: [decisao],
  respostas: {},
  grupos: {},
  aceites: [],
  documentos: [],
};
const situacaoComRecurso: RecursoDaInscricaoDto = {
  ...situacao,
  recurso: { versaoAtual: 1, apresentadoEm: INSTANTE, ultimaVersaoEm: INSTANTE },
  podeApresentar: false,
  podeAlterar: true,
};
function situacaoDaInscricao(api: ApiDoRecurso): RecursoDaInscricaoDto[] {
  const atual = {
    ...situacaoComRecurso,
    recurso: { versaoAtual: api.versao, apresentadoEm: INSTANTE, ultimaVersaoEm: INSTANTE },
  };
  if (api.apresentado && api.prazoEncerrado)
    return [
      {
        ...atual,
        podeAlterar: false,
        impedimento: { codigo: 'PRAZO_ENCERRADO', mensagem: 'O prazo do recurso terminou.' },
      },
    ];
  return [api.apresentado ? atual : situacao];
}
const documentoDoComprovante = {
  arquivoId: ARQUIVO_ID,
  exigenciaId: EXIGENCIA_COMPLEMENTAR,
  nome: 'Documento complementar',
  rotulo: 'Arquivo 1',
  situacao: { codigo: 'VERIFICADO', rotulo: 'Verificado' },
  mensagem: null,
  hashSha256: null,
  pessoaDaFamilia: null,
  podeAbrir: true,
};
function comprovanteDaVersao(versao: number, api: ApiDoRecurso) {
  return {
    ...comprovante,
    versao,
    vale: versao === 2,
    documentos: api.prazoEncerrado ? [documentoDoComprovante] : [],
  };
}
function dadosDeLeitura(url: string, api: ApiDoRecurso): unknown {
  if (url.endsWith('/formulario'))
    return {
      ...formularioSemAnexos,
      documentos: api.documentos,
      documentosNaoAceitos: api.documentosNaoAceitos,
    };
  if (url.endsWith('/versoes'))
    return [1, 2].map((versao) => ({ versao, vale: versao === 2, apresentadaEm: INSTANTE }));
  if (/\/versoes\/[12]$/.test(url)) return comprovanteDaVersao(Number(url.slice(-1)), api);
  if (url.endsWith(PRAZO_ID))
    return { ...recursoGravado, versao: api.versao, podeAlterar: !api.prazoEncerrado };
  return situacaoDaInscricao(api);
}
function acessoAoArquivo(rota: Route, api: ApiDoRecurso): Promise<void> {
  api.acessos++;
  return rota.fulfill({
    headers: cabecalhos(rota.request()),
    json: { url: 'http://armazenamento.test/arquivo', expiraEm: '2999-01-01T00:00:00Z' },
  });
}
function responderAoArmazenamento(rota: Route, api: ApiDoRecurso): Promise<void> {
  if (rota.request().method() === 'OPTIONS')
    return rota.fulfill({ status: 204, headers: cabecalhos(rota.request()) });
  if (rota.request().method() === 'GET')
    return rota.fulfill({
      status: 200,
      headers: { 'content-disposition': 'attachment; filename="arquivo.pdf"' },
      body: 'arquivo',
    });
  api.etapasDoAnexo.push('enviar');
  return rota.fulfill({
    status: 200,
    headers: { ...cabecalhos(rota.request()), ETag: '"arquivo"' },
  });
}
function responder(rota: Route, api: ApiDoRecurso): Promise<void> {
  const pedido = rota.request();
  if (pedido.method() === 'OPTIONS')
    return rota.fulfill({ status: 204, headers: cabecalhos(pedido) });
  if (pedido.method() === 'DELETE')
    return rota.fulfill({ status: 204, headers: cabecalhos(pedido) });
  if (pedido.url().endsWith('/acesso')) return acessoAoArquivo(rota, api);
  if (pedido.url().includes('/documentos/envios')) return documento(rota, api);
  if (pedido.method() === 'POST' || pedido.method() === 'PUT') return enviar(rota, api);
  return rota.fulfill({
    headers: { ...cabecalhos(pedido), ETag: `"v${api.versao}"` },
    contentType: pedido.headers()['accept'],
    json: dadosDeLeitura(pedido.url(), api),
  });
}
function novaApiDoRecurso(): ApiDoRecurso {
  return {
    envios: [],
    recusa: null,
    documentosNaoAceitos: [],
    documentos: [],
    versao: 1,
    etapasDoAnexo: [],
    ifMatch: null,
    apresentado: false,
    prazoEncerrado: false,
    acessos: 0,
  };
}
export async function simularRecurso(page: Page): Promise<ApiDoRecurso> {
  const api = novaApiDoRecurso();
  await simularMinhasInscricoes(page, [inscricaoSimulada(true)]);
  await page.route('http://armazenamento.test/arquivo', (rota) =>
    responderAoArmazenamento(rota, api),
  );
  await page.route(
    /\/api\/selecao\/processos-seletivos\/[^/]+\/inscricao\/recursos(?:\/[^?]*)?(?:\?.*)?$/,
    (rota) => responder(rota, api),
  );
  return api;
}
