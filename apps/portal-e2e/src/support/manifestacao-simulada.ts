import type { Page, Request, Route } from '@playwright/test';
import type {
  ManifestacaoDeInteresseCodigo,
  SituacaoDaChamadaDoCandidatoCodigo,
} from '@uniplus/shared-data/selecao';
import type {
  ChamadaDaManifestacaoDoCandidatoDto,
  CertamePublicadoDto,
  ComprovanteDaManifestacaoDto,
  ManifestacaoDeInteresseDoCandidatoDto,
  SituacaoDaChamadaDoCandidato,
} from '@uniplus/shared-data/selecao';
import { PROCESSO_SIMULADO_ID } from './minhas-inscricoes-simuladas';

/** A API simulada da manifestação de interesse, com processo e pessoa fictícios. */

const CAMINHO_DA_MANIFESTACAO = /\/inscricao\/manifestacao-de-interesse$/;
const CAMINHO_DO_PROCESSO = new RegExp(`/api/selecao/certames/${PROCESSO_SIMULADO_ID}$`);
const NOME_DO_PROCESSO = 'Processo de teste';
const TIPO_DA_CONSULTA = 'application/vnd.uniplus.manifestacao-de-interesse-do-candidato.v1+json';
const TIPO_DO_COMPROVANTE =
  'application/vnd.uniplus.comprovante-da-manifestacao-de-interesse.v1+json';
const TIPO_DO_CERTAME = 'application/vnd.uniplus.certame.v1+json';
const CERTAME: Pick<CertamePublicadoDto, 'nome' | 'identificadorLegivel'> = {
  nome: NOME_DO_PROCESSO,
  identificadorLegivel: 'processo-de-teste',
};

function cabecalhosDeCors(pedido: Request): Record<string, string> {
  return {
    'access-control-allow-origin': '*',
    'access-control-allow-methods': 'GET, POST, OPTIONS',
    'access-control-allow-headers':
      pedido.headers()['access-control-request-headers'] ?? 'authorization, accept, content-type',
  };
}

function responder(rota: Route, corpo: unknown, contentType: string): Promise<void> {
  const headers = cabecalhosDeCors(rota.request());
  if (rota.request().method() === 'OPTIONS') return rota.fulfill({ status: 204, headers });
  return rota.fulfill({ status: 200, contentType, headers, json: corpo });
}

const COMPROVANTE: ComprovanteDaManifestacaoDto = {
  confirmacaoId: '01960000-0000-7000-0000-000000000c01',
  numeroInscricao: '2027-000001',
  processoSeletivoId: PROCESSO_SIMULADO_ID,
  nomeDoProcesso: NOME_DO_PROCESSO,
  numeroDaChamada: 1,
  curso: { ofertaCursoId: '01960000-0000-7000-0000-000000000d01', nome: 'Curso Fictício' },
  confirmadaEm: '2027-02-11T13:30:00+00:00',
};

const ROTULOS: Record<SituacaoDaChamadaDoCandidato, string> = {
  AINDA_NAO_ABERTO: 'Prazo ainda não aberto',
  ABERTO: 'Prazo aberto',
  ENCERRADO: 'Prazo encerrado',
  CONFIRMADA: 'Manifestação confirmada',
  JA_CONVOCADA: 'Já convocada',
};

function chamada(servidor: ServidorDaManifestacao): ChamadaDaManifestacaoDoCandidatoDto {
  const codigo = servidor.situacao;
  return {
    numeroDaChamada: 1,
    inicio: '2027-02-10T11:00:00+00:00',
    fim: '2027-02-12T21:00:59+00:00',
    situacao: { codigo: codigo as SituacaoDaChamadaDoCandidatoCodigo, rotulo: ROTULOS[codigo] },
    manifestacaoDeInteresse: servidor.manifestacaoDeInteresse,
    confirmacao: codigo === 'CONFIRMADA' ? COMPROVANTE : null,
  };
}

export interface ServidorDaManifestacao {
  situacao: SituacaoDaChamadaDoCandidato;
  manifestacaoDeInteresse: ChamadaDaManifestacaoDoCandidatoDto['manifestacaoDeInteresse'];
  /** Os corpos das confirmações recebidas. */
  readonly confirmacoes: unknown[];
}

function atenderManifestacao(rota: Route, servidor: ServidorDaManifestacao): Promise<void> {
  if (rota.request().method() === 'POST') {
    servidor.confirmacoes.push(rota.request().postDataJSON());
    servidor.situacao = 'CONFIRMADA';
    return responder(rota, COMPROVANTE, TIPO_DO_COMPROVANTE);
  }
  const corpo: ManifestacaoDeInteresseDoCandidatoDto = {
    situacaoSemChamada: null,
    curso: COMPROVANTE.curso,
    chamadas: [chamada(servidor)],
  };
  return responder(rota, corpo, TIPO_DA_CONSULTA);
}

export async function simularManifestacao(
  page: Page,
  situacao: SituacaoDaChamadaDoCandidato,
  modalidade: `${ManifestacaoDeInteresseCodigo}` = 'UMA_VEZ',
): Promise<ServidorDaManifestacao> {
  const manifestacaoDeInteresse = {
    codigo: modalidade as ManifestacaoDeInteresseCodigo,
    rotulo: modalidade === 'UMA_VEZ' ? 'Uma vez' : 'A cada chamada',
  };
  const servidor: ServidorDaManifestacao = { situacao, manifestacaoDeInteresse, confirmacoes: [] };
  await page.route(CAMINHO_DA_MANIFESTACAO, (rota) => atenderManifestacao(rota, servidor));
  await page.route(CAMINHO_DO_PROCESSO, (rota) => responder(rota, CERTAME, TIPO_DO_CERTAME));
  return servidor;
}
