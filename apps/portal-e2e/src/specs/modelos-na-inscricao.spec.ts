import { expect, test, type Page } from '@playwright/test';
import { runAxeWcagAA } from '@uniplus/shared-e2e';
import type {
  InscricaoDto,
  FormularioApresentadoDoProcessoDto,
} from '@uniplus/shared-data/selecao';
import {
  abrirInscricaoParaRefluxo,
  avaliacao,
  formulario,
} from '../support/inscricao-para-refluxo';
import { avancarParaProximaSecao } from '../support/navegacao-das-secoes';

const arquivos = [
  { formato: { codigo: 'PDF', rotulo: 'PDF' }, tamanhoBytes: 122880, urlDownload: '/a.pdf' },
  { formato: { codigo: 'DOCX', rotulo: 'DOCX' }, tamanhoBytes: 46080, urlDownload: '/a.docx' },
];
const documento = {
  exigenciaId: 'exigencia-comprovante',
  tipoDocumentoCodigo: 'DOCUMENTO',
  nome: 'Comprovante de residência',
  obrigatorio: true,
  dispensadoPeloGrupo: false,
  formularioCodigo: 'INSCRICAO',
  etapaId: null,
  formatos: { qualquer: true, lista: null },
  modelo: { nome: 'Declaração', arquivos },
  situacao: { codigo: 'PENDENTE', rotulo: 'Pendente' },
  grupoCodigo: null,
  ocorrenciaId: null,
  grupos: [],
  grupoDoFormularioParaRepeticao: null,
  formatosAceitos: [{ codigo: 'PDF', rotulo: 'PDF' }],
  tamanhoMaximoBytes: 2097152,
  quantidadeMinima: 1,
  arquivos: [],
  acoes: { podeEnviarArquivo: true },
};
const avaliacaoComDocumentos = {
  ...avaliacao,
  documentos: {
    fases: [
      {
        faseId: 'fase',
        codigo: 'INSCRICAO',
        ordem: 1,
        pendencias: [],
        documentos: [
          documento,
          {
            ...documento,
            exigenciaId: 'exigencia-historico',
            nome: 'Histórico escolar',
            obrigatorio: false,
            modelo: null,
          },
        ],
      },
    ],
  },
} as InscricaoDto['avaliacao'];
const formularioComDocumentos = {
  ...formulario,
  formulario: {
    ...formulario.formulario,
    coleta: { ...formulario.formulario.coleta, itens: [] },
    regras: { ...formulario.formulario.regras, paginas: [formulario.formulario.regras.paginas[0]] },
    paginas: [
      formulario.formulario.paginas[0],
      {
        codigo: 'DOCUMENTOS',
        codigoNasRegras: null,
        ordem: 1,
        tipo: { codigo: 'BLOCO', rotulo: 'Bloco' },
        bloco: { codigo: 'COMPROVACAO_DOCUMENTAL', rotulo: 'Comprovação documental' },
        apresentacao: { titulo: 'Documentos', descricao: null, aviso: null },
      },
    ],
  },
} as FormularioApresentadoDoProcessoDto;

async function conferirDownload(
  page: Page,
  formato: string,
  tamanho: string,
  nome: string,
): Promise<void> {
  const link = page.getByRole('link', {
    name: `Baixar o modelo (${formato}, ${tamanho}) de Comprovante de residência: Declaração`,
    exact: true,
  });
  await expect(link).toBeVisible();
  const download = page.waitForEvent('download');
  await link.click();
  expect((await download).suggestedFilename()).toBe(nome);
}

async function simularDownloads(page: Page): Promise<void> {
  for (const arquivo of arquivos) {
    await page.route(`**${arquivo.urlDownload}`, (rota) =>
      rota.fulfill({
        status: 200,
        headers: {
          'Content-Disposition': `attachment; filename="${arquivo.urlDownload.slice(1)}"`,
        },
        body: 'arquivo',
      }),
    );
  }
}

async function conferirDocumentoSemModelo(page: Page): Promise<void> {
  const semModelo = page
    .locator('insc-lista-de-documentos li')
    .filter({ has: page.getByRole('heading', { name: 'Histórico escolar' }) });
  await expect(semModelo).toBeVisible();
  await expect(semModelo.getByRole('link', { name: /Baixar o modelo/ })).toHaveCount(0);
}

async function conferirSituacoes(page: Page): Promise<void> {
  const cartoes = page.locator('insc-lista-de-documentos li');
  await expect(
    cartoes.filter({ hasText: 'Comprovante de residência' }).getByText('Pendente', { exact: true }),
  ).toBeVisible();
  await expect(
    cartoes.filter({ hasText: 'Histórico escolar' }).getByText('Não enviado', { exact: true }),
  ).toBeVisible();
}

test('pessoa candidata baixa cada formato do modelo na lista de documentos', async ({ page }) => {
  await simularDownloads(page);
  await abrirInscricaoParaRefluxo(page, false, {
    formulario: formularioComDocumentos,
    avaliacao: avaliacaoComDocumentos,
  });
  await avancarParaProximaSecao(page);
  await expect(page.getByRole('heading', { name: 'Documentos', level: 3 })).toBeVisible();
  await conferirDownload(page, 'PDF', '120 KB', 'a.pdf');
  await conferirDownload(page, 'DOCX', '45 KB', 'a.docx');
  await conferirDocumentoSemModelo(page);
  await conferirSituacoes(page);
  expect((await runAxeWcagAA(page, { exclude: ['vlibras-widget, [vw]'] })).violations).toEqual([]);
});
