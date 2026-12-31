import { expect, test, type Page } from '@playwright/test';
import { assertReflowContract } from '@uniplus/shared-e2e';
import type {
  CertamePublicoResponse,
  DocumentoDoEventoResponse,
  EventoDaLinhaDoTempoResponse,
} from '@uniplus/shared-data/portal';
import type { CertameNaVitrineDto, SituacaoDoCertameCodigo } from '@uniplus/shared-data/selecao';
import { simularAcessoSemSessao } from '../support/servicos-simulados-sem-login';
import { tabularAte } from '../support/recurso-na-tela';

const certame: CertameNaVitrineDto = {
  processoSeletivoId: '01960000-0000-7000-0000-000000000099',
  identificadorLegivel: 'ps-ficticio-2026',
  numero: '020/2026',
  nome: 'Processo seletivo fictício',
  tipoProcesso: { codigo: 'EDUCACAO_DO_CAMPO', nome: 'Processo Seletivo Especial do Campo' },
  modalidadesOfertadas: ['AC'],
  inscricoesDe: '2026-01-01T12:00:00Z',
  inscricoesAte: '2026-12-05T23:59:00Z',
  situacao: {
    codigo: 'INSCRICOES_ABERTAS' as SituacaoDoCertameCodigo,
    rotulo: 'Inscrições abertas',
  },
  totalDeVagas: 50,
};

const documento: DocumentoDoEventoResponse = {
  papel: 'principal' as DocumentoDoEventoResponse['papel'],
  nome: 'lista-ficticia.pdf',
  tipoDeMidia: 'application/pdf',
  tamanhoBytes: 1024,
  url: 'https://example.invalid/lista-ficticia.pdf',
};

function evento(
  id: string,
  titulo: string,
  tipo: EventoDaLinhaDoTempoResponse['tipo'],
  papel: NonNullable<EventoDaLinhaDoTempoResponse['papel']>,
): EventoDaLinhaDoTempoResponse {
  return {
    id,
    data: '2026-01-01',
    titulo,
    numero: null,
    ano: 2026,
    tipo,
    descricao: null,
    documentoUrl: documento.url,
    documentos: [documento],
    papel,
  };
}

const pagina: CertamePublicoResponse = {
  identificador: certame.identificadorLegivel,
  nome: certame.nome,
  numeroEdital: certame.numero,
  situacao: 'inscricoesAbertas' as CertamePublicoResponse['situacao'],
  documentoEditalUrl: null,
  dataDoAto: null,
  aviso: null,
  linhaDoTempo: [
    evento(
      '01970000-0000-7000-0000-000000000003',
      'Resultado da classificação',
      { codigo: 'RESULTADO_CLASSIFICACAO', nome: 'Resultado da classificação' },
      { codigo: 'PRELIMINAR', rotulo: 'Preliminar' },
    ),
    evento(
      '01970000-0000-7000-0000-000000000004',
      'Resultado da classificação',
      { codigo: 'RESULTADO_CLASSIFICACAO', nome: 'Resultado da classificação' },
      { codigo: 'DEFINITIVO', rotulo: 'Definitivo' },
    ),
    evento(
      '01970000-0000-7000-0000-000000000005',
      'Retificação',
      { codigo: 'RETIFICACAO', nome: 'Retificação' },
      { codigo: 'PRELIMINAR', rotulo: 'Preliminar' },
    ),
  ],
};

const cors = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, OPTIONS',
  'access-control-allow-headers': 'authorization, accept',
};

async function simularPagina(page: Page): Promise<void> {
  // Só a aplicação isolada pode atender requisições não simuladas.
  await page.route('**/*', (route) =>
    new URL(route.request().url()).origin === 'http://localhost:4202'
      ? route.continue()
      : route.abort(),
  );
  await simularAcessoSemSessao(page);
  await page.route(/\/api\/selecao\/certames(\?.*)?$/, (route) =>
    route.request().method() === 'OPTIONS'
      ? route.fulfill({ status: 204, headers: cors })
      : route.fulfill({
          status: 200,
          headers: cors,
          contentType: 'application/vnd.uniplus.certame.v1+json',
          body: JSON.stringify([certame]),
        }),
  );
  await page.route(/\/api\/portal\/certames\/[^/?]+(\?.*)?$/, (route) =>
    route.request().method() === 'OPTIONS'
      ? route.fulfill({ status: 204, headers: cors })
      : route.fulfill({
          status: 200,
          headers: cors,
          contentType: 'application/vnd.uniplus.certame-publico.v1+json',
          body: JSON.stringify(pagina),
        }),
  );
}

test('resultados simulados mantêm nomes e teclado a 320 px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await simularPagina(page);
  await page.goto('/processos');
  const nome = 'Ver publicações — ' + certame.nome;
  const botao = page.getByRole('button', { name: nome }).first();
  await expect(botao).toBeVisible();
  await tabularAte(page, botao);
  await page.keyboard.press('Enter');
  await expect(botao).toHaveAttribute('aria-expanded', 'true');
  await expect(botao).toBeFocused();
  const painel = page.getByRole('region', { name: nome }).first();
  await expect(painel.locator('.publicacoes-loading')).toHaveCount(0);

  for (const nomeDoTitulo of [
    /^Resultado da classificação — Preliminar\s*,\s*01\/01\/2026$/,
    /^Resultado da classificação — Definitivo\s*,\s*01\/01\/2026$/,
    /^Retificação — Preliminar\s*,\s*01\/01\/2026$/,
  ]) {
    await expect(
      painel.getByRole('heading', { level: 4, name: nomeDoTitulo, exact: true }),
    ).toBeVisible();
  }
  const preliminar = painel.getByRole('link', {
    name: /^lista-ficticia\.pdf .* — Resultado da classificação — Preliminar, abre em nova aba$/,
  });
  const definitivo = painel.getByRole('link', {
    name: /^lista-ficticia\.pdf .* — Resultado da classificação — Definitivo, abre em nova aba$/,
  });
  const retificacao = painel.getByRole('link', {
    name: /^lista-ficticia\.pdf .* — Retificação — Preliminar, abre em nova aba$/,
  });
  for (const link of [preliminar, definitivo, retificacao]) {
    await page.keyboard.press('Tab');
    await expect(link).toBeFocused();
    await expect(link).toHaveAttribute('href', documento.url);
  }
  await assertReflowContract(page);
});
