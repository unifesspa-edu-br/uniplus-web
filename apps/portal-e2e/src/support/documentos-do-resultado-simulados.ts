import type { Page, Route } from '@playwright/test';
import type {
  CertamePublicoResponse,
  PapelDoDocumento,
  SituacaoDaInscricao,
} from '@uniplus/shared-data/portal';
import type {
  PapelDaPublicacaoPrevistaCodigo,
  ResultadoDaInscricaoDto,
} from '@uniplus/shared-data/selecao';
import { cabecalhosDeCors } from './minhas-inscricoes-simuladas';
import { simularRecurso } from './recurso-api-simulada';

const atoId = 'ato-vigente';
const resultado: ResultadoDaInscricaoDto = {
  publicacao: {
    atoId,
    tipoCodigo: 'RESULTADO',
    tipoNome: 'Resultado da classificação',
    ciclo: 1,
    publicadoEm: '2027-01-26T21:00:00Z',
    papel: { codigo: 'PRELIMINAR' as PapelDaPublicacaoPrevistaCodigo, rotulo: 'Preliminar' },
  },
  participou: true,
  cursos: [],
  parecer: null,
  responsavel: null,
  prazoDeRecurso: null,
  habilitacao: null,
};
const pagina: CertamePublicoResponse = {
  identificador: 'processo-teste',
  nome: 'Processo de teste',
  numeroEdital: null,
  situacao: 'encerradas' as SituacaoDaInscricao,
  documentoEditalUrl: null,
  dataDoAto: null,
  aviso: null,
  linhaDoTempo: [
    {
      id: atoId,
      data: '2027-01-26',
      titulo: 'Resultado',
      numero: null,
      ano: 2027,
      tipo: { codigo: 'RESULTADO', nome: 'Resultado' },
      descricao: null,
      documentoUrl: null,
      papel: { codigo: 'PRELIMINAR', rotulo: 'Preliminar' },
      documentos: [
        {
          papel: 'principal' as PapelDoDocumento,
          nome: 'resultado.pdf',
          tipoDeMidia: 'application/pdf',
          tamanhoBytes: 1024,
          url: '/resultado.pdf',
        },
        {
          papel: 'anexo' as PapelDoDocumento,
          nome: 'lista.pdf',
          tipoDeMidia: 'application/pdf',
          tamanhoBytes: 2048,
          url: '/lista.pdf',
        },
      ],
    },
  ],
};
function responder(rota: Route, json: unknown, status = 200): Promise<void> {
  const headers = cabecalhosDeCors(rota.request());
  return rota.request().method() === 'OPTIONS'
    ? rota.fulfill({ status: 204, headers })
    : rota.fulfill({ status, headers, json });
}
export async function simularDocumentos(page: Page, falharPrimeira = false): Promise<void> {
  await simularRecurso(page);
  await page.route(/\/inscricao\/resultados$/, (rota) => responder(rota, [resultado]));
  await page.route(/\/api\/selecao\/certames\/[^/?]+$/, (rota) =>
    responder(rota, { identificadorLegivel: 'processo-teste' }),
  );
  let tentativas = 0;
  await page.route(/\/api\/portal\/certames\/processo-teste$/, (rota) => {
    if (rota.request().method() === 'OPTIONS') return responder(rota, pagina);
    tentativas++;
    return falharPrimeira && tentativas === 1
      ? responder(rota, { title: 'Indisponível', status: 503 }, 503)
      : responder(rota, pagina);
  });
}
