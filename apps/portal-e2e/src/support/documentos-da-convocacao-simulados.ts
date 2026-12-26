import type { Locator, Page, Route } from '@playwright/test';
import type {
  ArquivoDaApresentacaoDto,
  AvaliacaoDaConvocacaoRequest,
  BlocoSistemaCodigo,
  ConvocacaoDaInscricaoDto,
  DocumentosDaInscricaoDto,
  FormularioApresentadoDoProcessoDto,
  FormularioDaConvocacaoDto,
  SituacaoDoArquivoDoCandidatoCodigo,
  TipoPaginaFormularioCodigo,
} from '@uniplus/shared-data/selecao';
import { PDF_MINIMO } from '@uniplus/shared-e2e';
import {
  type RespostaDaApi,
  FormularioGuardado,
  abrirFormularioGuardado,
  responder,
} from './convocacao-simulada';
import { CAMINHO_DO_ENVIO } from './envio-da-convocacao-simulado';
import { TITULOS_DAS_SECOES } from './inscricao-para-refluxo';
import { API_URL } from './persona-da-inscricao';

export const LAUDO = 'Laudo médico';
export const DECLARACAO = 'Declaração de renda';
export const SECAO_DE_DOCUMENTOS = 'Documentação complementar';
/** A resposta da última seção que faz a API simulada pedir também a declaração. */
export const RESPOSTA_QUE_PEDE_A_DECLARACAO = 'Sim';
/** A resposta da última seção que a dispensa, no formulário em que ela ainda não está decidida. */
export const RESPOSTA_QUE_DISPENSA_A_DECLARACAO = 'Não';
export const MOTIVO_SEM_DECISAO =
  'Não é possível saber se o documento é exigido, porque falta um dado.';

const CAMINHO_DOS_DOCUMENTOS =
  /\/inscricao\/convocacoes\/[^/]+\/formularios\/[^/]+\/(?:avaliacoes|documentos\/.+)$/;
const ENDERECO_DO_ARMAZENAMENTO = `${API_URL}/armazenamento-simulado/laudo`;
const ARQUIVO_ID = '0199e000-0000-7000-8000-0000000000b1';
const APRESENTACAO_ID = '0199e000-0000-7000-8000-0000000000b2';

type Documento = DocumentosDaInscricaoDto['fases'][number]['documentos'][number];
type Situacao = ArquivoDaApresentacaoDto['situacao'];

const EM_VERIFICACAO: Situacao = {
  codigo: 'EM_VERIFICACAO' as SituacaoDoArquivoDoCandidatoCodigo,
  rotulo: 'Em verificação',
};
const VERIFICADO: Situacao = {
  codigo: 'VERIFICADO' as SituacaoDoArquivoDoCandidatoCodigo,
  rotulo: 'Verificado',
};

const SATISFEITA: Documento['situacao'] = {
  codigo: 'SATISFEITA' as Documento['situacao']['codigo'],
  rotulo: 'Atendido',
};

const DESTINO = {
  arquivoId: ARQUIVO_ID,
  apresentacaoId: APRESENTACAO_ID,
  urlUpload: ENDERECO_DO_ARMAZENAMENTO,
  contentTypeExigido: 'application/pdf',
  expiraEm: '2099-01-01T00:00:00Z',
};

const LAUDO_ENVIADO: Omit<ArquivoDaApresentacaoDto, 'situacao'> = {
  arquivoId: ARQUIVO_ID,
  apresentacaoId: APRESENTACAO_ID,
  exigenciaId: `exigencia-${LAUDO}`,
  ocorrenciaId: null,
  tipoDeMidia: 'application/pdf',
  tamanhoBytes: 2048,
  hashSha256: 'abc',
  confirmadoEm: '2027-02-03T15:00:00Z',
  mensagem: null,
  rotulo: 'Arquivo 1',
  nomeParaDownload: null,
  daCorrecaoPendente: false,
  retiradoNaCorrecaoPendente: false,
  acoes: { podeRemover: true },
};

const PEDIDO_EM_PDF: Omit<Documento, 'exigenciaId' | 'nome' | 'arquivos'> = {
  tipoDocumentoCodigo: 'DOCUMENTO',
  obrigatorio: true,
  dispensadoPeloGrupo: false,
  formularioCodigo: 'HABILITACAO',
  acoes: { podeEnviarArquivo: true },
  etapaId: null,
  formatos: { qualquer: true, lista: null },
  modelo: null,
  situacao: { codigo: 'PENDENTE' as Documento['situacao']['codigo'], rotulo: 'Pendente' },
  grupoCodigo: null,
  ocorrenciaId: null,
  grupos: [],
  grupoDoFormularioParaRepeticao: null,
  formatosAceitos: [
    { codigo: 'PDF' as Documento['formatosAceitos'][number]['codigo'], rotulo: 'PDF' },
  ],
  tamanhoMaximoBytes: 2 * 1024 * 1024,
  quantidadeMinima: 1,
};

const BLOCO_DE_DOCUMENTOS = {
  codigoNasRegras: null,
  tipo: { codigo: 'BLOCO' as TipoPaginaFormularioCodigo, rotulo: 'Bloco' },
  bloco: { codigo: 'COMPROVACAO_DOCUMENTAL' as BlocoSistemaCodigo, rotulo: 'Documentos' },
};

function arquivoDoLaudo(situacao: Situacao): ArquivoDaApresentacaoDto {
  return { ...LAUDO_ENVIADO, situacao };
}

/** Como na API, o documento com arquivo verificado passa a atendido. */
export function documentoPedido(nome: string, arquivos: Documento['arquivos'] = []): Documento {
  const atendido = arquivos.some((arquivo) => arquivo.situacao.codigo === VERIFICADO.codigo);
  const situacao = atendido ? SATISFEITA : PEDIDO_EM_PDF.situacao;
  return { ...PEDIDO_EM_PDF, exigenciaId: `exigencia-${nome}`, nome, arquivos, situacao };
}

/** O formulário simulado com uma das seções transformada na lista de documentos. */
function comSecaoDeDocumentos(
  apresentado: FormularioApresentadoDoProcessoDto,
): FormularioApresentadoDoProcessoDto {
  const { formulario } = apresentado;
  const daSecao = TITULOS_DAS_SECOES.indexOf(SECAO_DE_DOCUMENTOS);
  const paginas = formulario.paginas.map((pagina, indice) =>
    indice === daSecao ? { ...pagina, ...BLOCO_DE_DOCUMENTOS } : pagina,
  );
  const dasRegras = formulario.regras.paginas.filter((_, indice) => indice !== daSecao);
  const regras = { ...formulario.regras, paginas: dasRegras };
  return { ...apresentado, formulario: { ...formulario, paginas, regras } };
}

/** O formulário com documentos que a API guarda: iniciar, confirmar e remover também criam revisão. */
export class FormularioComDocumentos extends FormularioGuardado {
  private situacaoDoLaudo: Situacao | null = null;

  /** Para o teste que passa da seção dos documentos sem tratar do envio do laudo. */
  comOLaudoEnviado(): this {
    this.situacaoDoLaudo = VERIFICADO;
    return this;
  }

  protected override conteudo(): FormularioDaConvocacaoDto {
    const conteudo = super.conteudo();
    return {
      ...conteudo,
      formulario: comSecaoDeDocumentos(conteudo.formulario),
      documentos: this.documentosPara(this.respostas),
    };
  }

  responderAosDocumentos(rota: Route): RespostaDaApi {
    const pedido = rota.request();
    if (pedido.url().endsWith('/avaliacoes')) {
      return this.avaliar(pedido.postDataJSON() as AvaliacaoDaConvocacaoRequest);
    }
    this.criarRevisao();
    if (pedido.method() === 'DELETE') return this.remover();
    return pedido.url().endsWith('/envios') ? emJson(201, DESTINO) : this.confirmar();
  }

  /** A verificação termina na primeira consulta depois da confirmação. */
  private avaliar({ respostas }: AvaliacaoDaConvocacaoRequest): RespostaDaApi {
    if (this.situacaoDoLaudo !== null) this.situacaoDoLaudo = VERIFICADO;
    return emJson(200, this.documentosPara(respostas ?? {}));
  }

  private confirmar(): RespostaDaApi {
    this.situacaoDoLaudo = EM_VERIFICACAO;
    return emJson(200, arquivoDoLaudo(EM_VERIFICACAO));
  }

  private remover(): RespostaDaApi {
    this.situacaoDoLaudo = null;
    return emJson(204, null);
  }

  protected documentosPara(respostas: Readonly<Record<string, unknown>>): DocumentosDaInscricaoDto {
    const situacao = this.situacaoDoLaudo;
    const documentos = [documentoPedido(LAUDO, situacao ? [arquivoDoLaudo(situacao)] : [])];
    if (respostas['RESPOSTA_FINAL'] === RESPOSTA_QUE_PEDE_A_DECLARACAO) {
      documentos.push(documentoPedido(DECLARACAO));
    }
    const fase = { faseId: 'fase', codigo: 'HABILITACAO', ordem: 1, pendencias: [], documentos };
    return { fases: [fase] };
  }
}

/** O formulário em que o mesmo arquivo do laudo atende a uma segunda finalidade. */
export class FormularioComArquivoDeOutro extends FormularioComDocumentos {
  protected override documentosPara(
    respostas: Readonly<Record<string, unknown>>,
  ): DocumentosDaInscricaoDto {
    const [fase] = super.documentosPara(respostas).fases;
    const peloArquivoDoLaudo: Documento = {
      ...documentoPedido(LAUDO),
      exigenciaId: 'exigencia-da-segunda-finalidade',
      exigenciaDeEnvioId: `exigencia-${LAUDO}`,
      acoes: { podeEnviarArquivo: false },
    };
    return { fases: [{ ...fase, documentos: [...fase.documentos, peloArquivoDoLaudo] }] };
  }
}

/** O formulário em que ainda não se sabe se a declaração é exigida. */
export class FormularioComDocumentoSemDecisao extends FormularioComDocumentos {
  protected override documentosPara(
    respostas: Readonly<Record<string, unknown>>,
  ): DocumentosDaInscricaoDto {
    const [fase] = super.documentosPara(respostas).fases;
    const dispensada = respostas['RESPOSTA_FINAL'] === RESPOSTA_QUE_DISPENSA_A_DECLARACAO;
    const situacao = dispensada ? NAO_EXIGIDO : PODE_SER_EXIGIDO;
    const declaracao: Documento = { ...documentoPedido(DECLARACAO), situacao };
    return { fases: [{ ...fase, documentos: [...fase.documentos, declaracao] }] };
  }
}

const PODE_SER_EXIGIDO: Documento['situacao'] = {
  codigo: 'PODE_SER_EXIGIDO' as Documento['situacao']['codigo'],
  rotulo: 'Pode ser exigido',
};
const NAO_EXIGIDO: Documento['situacao'] = {
  codigo: 'NAO_EXIGIDO' as Documento['situacao']['codigo'],
  rotulo: 'Não exigido',
};

const RECUSA_PELA_DECLARACAO: RespostaDaApi = {
  status: 422,
  contentType: 'application/problem+json',
  corpo: {
    type: 'https://exemplo.unifesspa.edu.br/erros/envio-de-teste',
    title: 'Falta um dado para saber se o documento é exigido',
    status: 422,
    code: 'uniplus.selecao.envio_de_teste',
    traceId: '0',
    errors: [
      {
        field: `documentos.exigencia-${DECLARACAO}`,
        code: 'uniplus.selecao.documento_de_teste',
        message: MOTIVO_SEM_DECISAO,
      },
    ],
  },
};
const PREVIA_DO_NAVEGADOR: RespostaDaApi = { status: 204, contentType: '', corpo: null };

/** A API simulada recusa o envio por causa da declaração. */
export async function recusarOEnvioPelaDeclaracao(page: Page): Promise<void> {
  await page.route(CAMINHO_DO_ENVIO, (rota) => {
    const previa = rota.request().method() === 'OPTIONS';
    return responder(rota, previa ? PREVIA_DO_NAVEGADOR : RECUSA_PELA_DECLARACAO);
  });
}

function emJson(status: number, corpo: unknown): RespostaDaApi {
  return { status, contentType: 'application/json', corpo };
}

/** O armazenamento recebe o arquivo pelo endereço que a API deu, com ou sem sucesso. */
export async function simularArmazenamento(page: Page, status = 200): Promise<void> {
  await page.unroute(ENDERECO_DO_ARMAZENAMENTO);
  await page.route(ENDERECO_DO_ARMAZENAMENTO, (rota) =>
    rota.fulfill({
      status: rota.request().method() === 'OPTIONS' ? 204 : status,
      headers: {
        ETag: '"do-armazenamento"',
        'access-control-allow-origin': '*',
        'access-control-allow-methods': 'PUT, OPTIONS',
        'access-control-allow-headers': '*',
        'access-control-expose-headers': 'ETag',
      },
    }),
  );
}

export const tituloDaSecao = (page: Page, secao: string): Locator =>
  page.getByRole('heading', { level: 3, name: secao });

export const faltaUmDocumento = (page: Page): Locator =>
  page.getByText('Falta enviar 1 documento', { exact: true });

/** Escolhe um PDF no cartão do documento, o que já o envia. */
export async function anexar(page: Page, documento: string, nome: string): Promise<void> {
  await page
    .locator('ui-file-upload')
    .filter({ has: page.getByRole('button', { name: `Enviar ${documento}` }) })
    .locator('input[type="file"]')
    .setInputFiles({ name: nome, mimeType: 'application/pdf', buffer: PDF_MINIMO });
}

/** Abre a página com a seção de documentos, a API que os guarda e o armazenamento no ar. */
export async function abrirFormularioComDocumentos(
  page: Page,
  outrasConvocacoes: readonly ConvocacaoDaInscricaoDto[] = [],
  guardado = new FormularioComDocumentos(),
): Promise<FormularioComDocumentos> {
  await simularArmazenamento(page);
  await page.route(CAMINHO_DOS_DOCUMENTOS, (rota) =>
    responder(rota, guardado.responderAosDocumentos(rota)),
  );
  await abrirFormularioGuardado(page, guardado, outrasConvocacoes);
  return guardado;
}
