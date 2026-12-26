import type { Page, Route } from '@playwright/test';
import type {
  ArquivoDaApresentacaoDto,
  DocumentosDaInscricaoDto,
  FormularioApresentadoDoProcessoDto,
  FormularioDaConvocacaoDto,
  SituacaoDoArquivoDoCandidatoCodigo,
  TipoDeCampoCodigo,
  TipoObrigatoriedadeCodigo,
} from '@uniplus/shared-data/selecao';
import type { RespostaDaApi } from './convocacao-simulada';
import {
  abrirFormularioComDocumentos,
  documentoPedido,
  FormularioComDocumentos,
} from './documentos-da-convocacao-simulados';
import { API_URL } from './persona-da-inscricao';

export const AVISO_DOS_DOCUMENTOS = 'Envie documentos legíveis e sem cortes.';
const PAGINA_DA_FAMILIA = 'Inscricao:SECAO_2';

type Documento = DocumentosDaInscricaoDto['fases'][number]['documentos'][number];
type Formulario = FormularioApresentadoDoProcessoDto['formulario'];

export interface PessoaDaFamilia {
  readonly id: string;
  readonly nome: string;
}

export interface DocumentoDaFamilia {
  readonly nome: string;
  /** Ausente no documento que não é de uma pessoa da lista. */
  readonly pessoa?: PessoaDaFamilia;
  /** Quantos arquivos ele já tem quando a página abre. */
  readonly arquivos?: number;
  readonly facultativo?: boolean;
  /** Conjunto em que basta um dos documentos. */
  readonly conjunto?: string;
  /** O que se anexar a ele fica em verificação até o fim do cenário. */
  readonly verificacaoDemorada?: boolean;
}

interface Envio {
  readonly exigenciaId: string;
  readonly ocorrenciaId: string | null;
}

const apresentacaoDe = ({ exigenciaId, ocorrenciaId }: Envio): string =>
  `apresentacao-${exigenciaId}-${ocorrenciaId}`;

const ARQUIVO_VERIFICADO = {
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
  situacao: {
    codigo: 'VERIFICADO' as SituacaoDoArquivoDoCandidatoCodigo,
    rotulo: 'Verificado',
  },
};

const EM_VERIFICACAO = {
  codigo: 'EM_VERIFICACAO' as SituacaoDoArquivoDoCandidatoCodigo,
  rotulo: 'Em verificação',
};

function arquivo(envio: Envio, id: string): ArquivoDaApresentacaoDto {
  return { ...ARQUIVO_VERIFICADO, ...envio, arquivoId: id, apresentacaoId: apresentacaoDe(envio) };
}

type Grupo = Documento['grupos'][number];

const emQueBastaUm = (grupoId: string): Grupo => ({
  grupoId,
  forma: {
    codigo: 'QUANTIDADE_MINIMA_DE_ITENS' as Grupo['forma']['codigo'],
    rotulo: 'Quantidade mínima',
  },
  minimo: 1,
  grupoDoFormularioParaRepeticao: null,
});

const atendido = ({ situacao }: Documento): boolean => situacao.codigo === 'SATISFEITA';

/** Como a API: atendido o conjunto por um documento, os demais dele ficam dispensados. */
function comDispensa(documentos: readonly Documento[]): Documento[] {
  const atendidos = new Set(
    documentos.filter(atendido).flatMap(({ grupos }) => grupos.map((g) => g.grupoId)),
  );
  return documentos.map((documento) => ({
    ...documento,
    dispensadoPeloGrupo:
      !atendido(documento) && documento.grupos.some((g) => atendidos.has(g.grupoId)),
  }));
}

function pedido({ nome, pessoa, facultativo, conjunto }: DocumentoDaFamilia): Documento {
  return {
    ...documentoPedido(nome),
    grupos: conjunto ? [emQueBastaUm(conjunto)] : [],
    obrigatorio: !facultativo,
    grupoCodigo: pessoa ? 'FAMILIA' : null,
    grupoDoFormularioParaRepeticao: pessoa ? 'FAMILIA' : null,
    ocorrenciaId: pessoa?.id ?? null,
  };
}

const envioDe = ({ exigenciaId, ocorrenciaId }: Documento): Envio => ({
  exigenciaId,
  ocorrenciaId: ocorrenciaId ?? null,
});

function arquivosIniciais(documentos: readonly DocumentoDaFamilia[]): ArquivoDaApresentacaoDto[] {
  return documentos.flatMap((documento) =>
    Array.from({ length: documento.arquivos ?? 0 }, (_, i) =>
      arquivo(envioDe(pedido(documento)), `${documento.nome}-${documento.pessoa?.id}-${i}`),
    ),
  );
}

const regras = (tipo: string) => ({
  exibicao: null,
  obrigatoriedade: { tipo: tipo as TipoObrigatoriedadeCodigo, predicado: null },
  restricoes: [],
  impedimento: null,
});
const OCORRENCIAS = { minimo: 0, maximo: 10, incluiCandidato: false };
const CAMPO_DO_NOME = {
  dadoCodigo: 'NOME_MEMBRO_FAMILIA',
  ordem: 0,
  paginaCodigo: PAGINA_DA_FAMILIA,
  formato: null,
  valoresSelecionaveis: null,
  apresentacao: {
    rotulo: 'Nome',
    tipoDeCampo: { codigo: 'TEXTO' as TipoDeCampoCodigo, rotulo: 'Texto' },
    ajuda: null,
    pedirConfirmacao: false,
  },
};
const GRUPO = {
  codigo: 'FAMILIA',
  paginaCodigo: PAGINA_DA_FAMILIA,
  ordem: 1,
  rotulo: 'Composição familiar',
  ocorrencias: OCORRENCIAS,
  subitens: [CAMPO_DO_NOME],
};
const REGRA_DO_GRUPO = {
  codigo: 'FAMILIA',
  ocorrencias: OCORRENCIAS,
  regras: regras('NUNCA'),
  subitens: [
    { dadoCodigo: 'NOME_MEMBRO_FAMILIA', oferta: null, formato: null, regras: regras('SEMPRE') },
  ],
};

function comOAviso(pagina: Formulario['paginas'][number]): Formulario['paginas'][number] {
  if (!pagina.bloco) return pagina;
  return { ...pagina, apresentacao: { ...pagina.apresentacao, aviso: AVISO_DOS_DOCUMENTOS } };
}

function comAFamilia(formulario: Formulario): Formulario {
  const paginas = formulario.paginas.map(comOAviso);
  const dasRegras = formulario.regras.paginas.map((pagina) =>
    pagina.codigo === PAGINA_DA_FAMILIA ? { ...pagina, grupos: [REGRA_DO_GRUPO] } : pagina,
  );
  return {
    ...formulario,
    paginas,
    coleta: { ...formulario.coleta, grupos: [GRUPO] },
    regras: { ...formulario.regras, paginas: dasRegras },
  };
}

interface PedidoDeAvaliacao {
  readonly grupos?: { readonly FAMILIA?: readonly { readonly id: string }[] } | null;
}

/** A convocação com composição familiar e documentos por pessoa, que guarda o que se anexa. */
export class FormularioDaFamilia extends FormularioComDocumentos {
  private arquivos: ArquivoDaApresentacaoDto[];
  private pendente: Envio | null = null;
  private enviados = 0;

  constructor(
    private readonly pessoas: readonly PessoaDaFamilia[],
    private readonly pedidos: readonly DocumentoDaFamilia[],
  ) {
    super();
    this.arquivos = arquivosIniciais(pedidos);
  }

  protected override conteudo(): FormularioDaConvocacaoDto {
    const conteudo = super.conteudo();
    const ocorrencias = this.pessoas.map(({ id, nome }) => ({
      id,
      respostas: { NOME_MEMBRO_FAMILIA: nome },
    }));
    return {
      ...conteudo,
      formulario: {
        ...conteudo.formulario,
        formulario: comAFamilia(conteudo.formulario.formulario),
      },
      grupos: { FAMILIA: ocorrencias },
    };
  }

  protected override documentosPara(): DocumentosDaInscricaoDto {
    const documentos = comDispensa(this.pedidos.map((d) => this.comArquivos(pedido(d))));
    const fase = { faseId: 'fase', codigo: 'HABILITACAO', ordem: 1, pendencias: [], documentos };
    return { fases: [fase] };
  }

  override responderAosDocumentos(rota: Route): RespostaDaApi {
    const requisicao = rota.request();
    if (requisicao.url().endsWith('/avaliacoes'))
      return json(200, this.avaliacaoDe(requisicao.postDataJSON() as PedidoDeAvaliacao));
    this.criarRevisao();
    if (requisicao.method() === 'DELETE') return this.retirarOArquivo(requisicao.url());
    return requisicao.url().endsWith('/envios')
      ? this.iniciarOEnvio(requisicao.postDataJSON() as Envio)
      : this.confirmarOEnvio();
  }

  /** Como a API, que avalia a família que a tela manda: de quem saiu dela nada mais se pede. */
  private avaliacaoDe({ grupos }: PedidoDeAvaliacao): DocumentosDaInscricaoDto {
    const avaliacao = this.documentosPara();
    const familia = grupos?.FAMILIA;
    if (!familia) return avaliacao;
    const presentes = new Set<string | null>([null, ...familia.map(({ id }) => id)]);
    const fases = avaliacao.fases.map((fase) => ({
      ...fase,
      documentos: fase.documentos.filter((d) => presentes.has(d.ocorrenciaId ?? null)),
    }));
    return { fases };
  }

  private comArquivos(documento: Documento): Documento {
    const arquivos = this.arquivos.filter(
      (a) => a.exigenciaId === documento.exigenciaId && a.ocorrenciaId === documento.ocorrenciaId,
    );
    if (!arquivos.some((a) => a.situacao.codigo === 'VERIFICADO'))
      return { ...documento, arquivos };
    const codigo = 'SATISFEITA' as Documento['situacao']['codigo'];
    return { ...documento, arquivos, situacao: { codigo, rotulo: 'Atendido' } };
  }

  private iniciarOEnvio({ exigenciaId, ocorrenciaId }: Envio): RespostaDaApi {
    this.pendente = { exigenciaId, ocorrenciaId: ocorrenciaId ?? null };
    this.enviados += 1;
    return json(201, {
      arquivoId: `enviado-${this.enviados}`,
      apresentacaoId: apresentacaoDe({ exigenciaId, ocorrenciaId }),
      urlUpload: `${API_URL}/armazenamento-simulado/laudo`,
      contentTypeExigido: 'application/pdf',
      expiraEm: '2099-01-01T00:00:00Z',
    });
  }

  private confirmarOEnvio(): RespostaDaApi {
    const envio = this.pendente as Envio;
    const verificado = arquivo(envio, `enviado-${this.enviados}`);
    const novo = this.demora(envio) ? { ...verificado, situacao: EM_VERIFICACAO } : verificado;
    this.arquivos = [...this.arquivos, novo];
    return json(200, novo);
  }

  private demora({ exigenciaId, ocorrenciaId }: Envio): boolean {
    return this.pedidos
      .map((d) => ({ d, envio: envioDe(pedido(d)) }))
      .some(
        ({ d, envio }) =>
          d.verificacaoDemorada === true &&
          envio.exigenciaId === exigenciaId &&
          envio.ocorrenciaId === ocorrenciaId,
      );
  }

  private retirarOArquivo(url: string): RespostaDaApi {
    this.arquivos = this.arquivos.filter((a) => !url.endsWith(a.arquivoId));
    return json(204, null);
  }
}

function json(status: number, corpo: unknown): RespostaDaApi {
  return { status, contentType: 'application/json', corpo };
}

export async function abrirFormularioDaFamilia(
  page: Page,
  pessoas: readonly PessoaDaFamilia[],
  documentos: readonly DocumentoDaFamilia[],
): Promise<void> {
  await abrirFormularioComDocumentos(page, [], new FormularioDaFamilia(pessoas, documentos));
}
