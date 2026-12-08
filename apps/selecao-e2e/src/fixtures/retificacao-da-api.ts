import { randomUUID } from 'node:crypto';
import { expect } from '@playwright/test';
import {
  PDF_MINIMO,
  SENHA_DAS_PERSONAS,
  aprovarCatalogoInicial,
  caminhoDoRoteiro,
  enviarPelaUrlAssinada,
  prepararAcessosDaSimulacao,
  rodarRoteiroDeProcesso,
  chamarApi,
} from '@uniplus/shared-e2e';

export const PERSONA = 'helena.rezende';
export interface Fase {
  tipoFaseCodigo: string;
  tipoFaseNome?: string;
  inicio: string;
  fim: string;
}
export interface Configuracao {
  versao: number;
  publicadoEm: string;
  cronograma: { fases: Fase[] };
  [campo: string]: unknown;
}
export interface Versao {
  documento: Configuracao;
  etag: string;
}
export interface Ato {
  anexos: { documentoAPublicarId: string; nome: string }[];
}
interface InicioDoDocumento {
  documentoAPublicarId: string;
  urlUpload: string;
  contentTypeExigido: string;
}
const PEDIDO_DE_DOCUMENTO = {
  nomeArquivo: 'documento.pdf',
  tipoDeMidia: 'application/pdf',
};

export function deslocarData(valor: string, dias: number): string {
  const data = new Date(`${valor.slice(0, 10)}T00:00:00Z`);
  data.setUTCDate(data.getUTCDate() + dias);
  return data.toISOString().slice(0, 10) + valor.slice(10);
}
export function hojeEmBelem(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Belem' }).format(new Date());
}
function ambienteDoProcesso(): NodeJS.ProcessEnv {
  const identificador = `e2e-retificacao-${randomUUID()}`;
  return {
    ...process.env,
    ADMIN_PASS: SENHA_DAS_PERSONAS,
    IDENTIFICADOR_PROCESSO: identificador,
    NOME_PROCESSO: `Processo fictício de retificação ${identificador}`,
    MODELO_INSCRICAO_ID: '5e3d0006-0000-7000-8000-000000000004',
    INICIO_INSCRICAO: `${deslocarData(hojeEmBelem(), 2)}T00:00:00-03:00`,
  };
}
export function criarProcesso(): Promise<string> {
  return rodarRoteiroDeProcesso(
    caminhoDoRoteiro('E2E_ROTEIRO_DO_PROCESSO'),
    [],
    ambienteDoProcesso(),
    600_000,
  );
}
export async function prepararCatalogos(): Promise<void> {
  await prepararAcessosDaSimulacao();
  await aprovarCatalogoInicial();
}
export class ApiDaRetificacao {
  private readonly base: string;
  constructor(processoId: string) {
    this.base = `/api/selecao/processos-seletivos/${processoId}`;
  }
  async versao(): Promise<Versao> {
    const resposta = await chamarApi<Configuracao>(PERSONA, 'GET', `${this.base}/configuracao`, {
      cabecalhos: { accept: 'application/vnd.uniplus.configuracao-de-processo-seletivo.v1+json' },
    });
    expect(resposta.status).toBe(200);
    const etag = resposta.cabecalhos.get('etag');
    if (!etag) throw new Error('A configuração chegou sem ETag.');
    return { documento: resposta.corpo, etag };
  }
  async atos(): Promise<Ato[]> {
    const resposta = await chamarApi<Ato[]>(PERSONA, 'GET', `${this.base}/atos`, {
      cabecalhos: { accept: 'application/vnd.uniplus.ato-do-processo.v1+json' },
    });
    expect(resposta.status).toBe(200);
    return resposta.corpo;
  }
  async enviarDocumento(finalidade = 'DOCUMENTO_DO_EDITAL'): Promise<string> {
    const dados = await this.iniciarDocumento(finalidade);
    const etag = await enviarPelaUrlAssinada(dados.urlUpload, dados.contentTypeExigido, PDF_MINIMO);
    expect(etag).not.toBe('');
    await this.confirmarDocumento(dados.documentoAPublicarId, etag);
    return dados.documentoAPublicarId;
  }
  private async iniciarDocumento(finalidade: string): Promise<InicioDoDocumento> {
    const inicio = await chamarApi<InicioDoDocumento>(
      PERSONA,
      'POST',
      `${this.base}/documentos-a-publicar`,
      { corpo: { ...PEDIDO_DE_DOCUMENTO, finalidade } },
    );
    expect(inicio.status).toBe(201);
    return inicio.corpo;
  }
  private async confirmarDocumento(id: string, etag: string): Promise<void> {
    const resposta = await chamarApi(
      PERSONA,
      'POST',
      `${this.base}/documentos-a-publicar/${id}/confirmacao`,
      { corpo: { etag } },
    );
    expect(resposta.status).toBe(200);
    await expect.poll(() => this.situacaoDoDocumento(id), { timeout: 60_000 }).toBe('CONFIRMADO');
  }
  private async situacaoDoDocumento(id: string): Promise<string | undefined> {
    const resposta = await chamarApi<{ id: string; status: { codigo: string } | string }[]>(
      PERSONA,
      'GET',
      `${this.base}/documentos-a-publicar`,
      { cabecalhos: { accept: 'application/vnd.uniplus.documento-a-publicar.v1+json' } },
    );
    expect(resposta.status).toBe(200);
    const documentos = resposta.corpo;
    const status = documentos.find((documento) => documento.id === id)?.status;
    return typeof status === 'string' ? status : status?.codigo;
  }
  async retificar(
    versao: Versao,
    documentoEditalId: string,
    anexos?: { documentoId: string; nome: string }[],
  ): Promise<void> {
    const resposta = await chamarApi(PERSONA, 'POST', `${this.base}/retificacoes`, {
      cabecalhos: { 'if-match': versao.etag },
      corpo: pedidoDaRetificacao(versao, documentoEditalId, anexos),
    });
    expect(resposta.status).toBe(204);
  }
}
export function dadosDoAto() {
  const data = hojeEmBelem();
  return {
    orgao: 'CEPS',
    serie: 'EDITAL',
    ano: Number(data.slice(0, 4)),
    dataDoAto: data,
    assinante: 'Betina Marina Valentina das Neves',
    tipoAtoCodigo: 'EDITAL_RETIFICACAO',
  };
}

function pedidoDaRetificacao(
  versao: Versao,
  documentoEditalId: string,
  anexos?: { documentoId: string; nome: string }[],
) {
  return {
    motivo: 'Atualização fictícia pela API',
    documentoEditalId,
    ato: dadosDoAto(),
    configuracao: versao.documento,
    ...(anexos ? { anexos } : {}),
  };
}
