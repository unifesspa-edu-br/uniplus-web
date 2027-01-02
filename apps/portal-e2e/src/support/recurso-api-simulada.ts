import type { Page, Route } from '@playwright/test';
import type {
  DecisaoContestavelDto,
  DecisaoPublicadaDto,
  FormularioApresentadoDoProcessoDto,
  DocumentoNaoAceitoNoRecursoDto,
  DocumentoDoRecursoDto,
  FormatoPermitidoCodigo,
  RecursoDaInscricaoDto,
  RecursoRequest,
} from '@uniplus/shared-data/selecao';
import type { JsonDaApi } from '@uniplus/shared-e2e';
import {
  ARQUIVO_ID,
  EXIGENCIA_COMPLEMENTAR,
  INSTANTE,
  cabecalhos,
  responderEnvioDeDocumento,
} from './documentos-do-recurso-simulados';
import {
  PROCESSO_SIMULADO_ID,
  inscricaoSimulada,
  simularMinhasInscricoes,
} from './minhas-inscricoes-simuladas';

export { ARQUIVO_ID, EXIGENCIA_COMPLEMENTAR };
export const PRAZO_ID = '0199e000-0000-7000-8000-0000000026b1';
export const DADO = 'JUSTIFICATIVA_DO_RECURSO';
export const EXIGENCIA = '0199e000-0000-7000-8000-0000000027e2';
export const CAMINHO = `/inscricao/${PROCESSO_SIMULADO_ID}/recursos`;
const FORA_DO_PRAZO = 'uniplus.selecao.recurso.fora_do_prazo';
const prazo = {
  inicioDaAdmissao: '2027-01-26T21:00:00Z',
  inicioDaContagem: '2027-01-27T03:00:00Z',
  encerraEm: '2027-01-29T03:00:00Z',
};
export const decisao = {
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
  documentos: JsonDaApi<DocumentoDoRecursoDto>[];
  versao: number;
  acessos: number;
  /** As decisões que o recurso enviado contesta. */
  decisoesContestaveis: JsonDaApi<DecisaoContestavelDto>[];
  /** Ausente enquanto nada foi publicado. */
  decisoesPublicadas?: JsonDaApi<DecisaoPublicadaDto>[];
  /** A leitura do recurso gravado falha. */
  falhaDaConsulta?: boolean;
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
        impedimento: { codigo: FORA_DO_PRAZO, mensagem: 'O prazo do recurso terminou.' },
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
function recursoGravado(api: ApiDoRecurso) {
  return {
    prazoDeRecursoId: PRAZO_ID,
    versao: api.versao,
    apresentadaEm: INSTANTE,
    podeAlterar: !api.prazoEncerrado,
    decisoes: api.decisoesContestaveis.map((item) => item.decisao),
    decisoesPublicadas: api.decisoesPublicadas,
    respostas: {},
    grupos: {},
    aceites: [],
    documentos: [],
  };
}
function falharAConsulta(rota: Route): Promise<void> {
  return rota.fulfill({
    status: 500,
    headers: cabecalhos(rota.request()),
    contentType: 'application/problem+json',
    json: {
      title: 'Erro interno do servidor',
      status: 500,
      code: 'uniplus.internal.unexpected',
      traceId: 'a'.repeat(32),
    },
  });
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
  if (url.endsWith(PRAZO_ID)) return recursoGravado(api);
  const { decisoesContestaveis } = api;
  return situacaoDaInscricao(api).map((item) => ({ ...item, decisoesContestaveis }));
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
function retirarArquivo(arquivoId: string, api: ApiDoRecurso): void {
  api.documentos = api.documentos.filter((documento) => documento.arquivoId !== arquivoId);
  api.documentosNaoAceitos = api.documentosNaoAceitos.map((documento) => ({
    ...documento,
    arquivos: documento.arquivos.filter((arquivo) => arquivo.arquivoId !== arquivoId),
  }));
}
function responderRemocao(rota: Route, api: ApiDoRecurso): Promise<void> {
  const arquivoId = rota.request().url().split('/documentos/arquivos/')[1]?.split('?')[0];
  if (arquivoId) retirarArquivo(arquivoId, api);
  return rota.fulfill({ status: 204, headers: cabecalhos(rota.request()) });
}
function responder(rota: Route, api: ApiDoRecurso): Promise<void> {
  const pedido = rota.request();
  if (pedido.method() === 'OPTIONS')
    return rota.fulfill({ status: 204, headers: cabecalhos(pedido) });
  if (pedido.method() === 'DELETE') return responderRemocao(rota, api);
  if (pedido.url().endsWith('/acesso')) return acessoAoArquivo(rota, api);
  if (pedido.url().includes('/documentos/envios')) return responderEnvioDeDocumento(rota, api);
  if (pedido.method() === 'POST' || pedido.method() === 'PUT') return enviar(rota, api);
  if (api.falhaDaConsulta && pedido.url().endsWith(PRAZO_ID)) return falharAConsulta(rota);
  return rota.fulfill({
    headers: { ...cabecalhos(pedido), ETag: `"v${api.versao}"` },
    contentType: pedido.headers()['accept'],
    json: dadosDeLeitura(pedido.url(), api),
  });
}
export function novaApiDoRecurso(): ApiDoRecurso {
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
    decisoesContestaveis: [...situacao.decisoesContestaveis],
  };
}
export async function simularRecurso(
  page: Page,
  api: ApiDoRecurso = novaApiDoRecurso(),
): Promise<ApiDoRecurso> {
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
