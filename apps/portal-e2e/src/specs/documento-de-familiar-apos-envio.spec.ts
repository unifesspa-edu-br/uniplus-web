import { createHash } from 'node:crypto';
import { expect, test, type Locator, type Page } from '@playwright/test';
import {
  criarProcessoComDocumentosNaInscricao,
  horizontalOverflow,
  PDF_MINIMO,
  runAxeWcagAA,
  type FormularioAcrescentado,
} from '@uniplus/shared-e2e';
import { conferirBotaoDeAnexar } from '../support/botao-de-anexar';
import { keycloakLogin } from '../support/keycloak-login';
import { REGINA } from '../support/personas-do-comprovante-de-residencia';
import {
  campo,
  irParaSecao,
  preencherDadosDoCandidato,
  preencherEtapasDaInscricao,
} from '../support/preenchimento-da-inscricao';
import {
  comprovante,
  enviarPeloTeclado,
  esperarComprovanteDoEnvio,
  secaoDoComprovante,
} from '../support/passos-da-inscricao';

const FAMILIA = 'FAMILIA_NA_INSCRICAO';
const TITULO_DA_FAMILIA = 'Família';
const PESSOA_DA_FAMILIA = 'Irmão Fictício de Teste';
const AVISO_DO_REENVIO = 'O arquivo só vale depois que você enviar a inscrição de novo.';
const ARQUIVO_NOVO = 'Novo: só vale depois que você enviar a inscrição de novo.';

/** Um segundo formulário da inscrição, com um grupo de pessoas da família e um documento de cada uma. */
const FORMULARIO_DA_FAMILIA: FormularioAcrescentado = {
  codigo: FAMILIA,
  faseCodigo: 'INSCRICAO',
  formulario: {
    obrigatorio: true,
    titulo: TITULO_DA_FAMILIA,
    paginas: [
      {
        codigo: 'PESSOAS_DA_FAMILIA',
        ordem: 1,
        tipo: 'SECAO',
        apresentacao: { titulo: 'Pessoas da família' },
      },
      {
        codigo: 'DOCUMENTOS_DA_FAMILIA',
        ordem: 2,
        tipo: 'BLOCO',
        bloco: 'COMPROVACAO_DOCUMENTAL',
        apresentacao: { titulo: 'Documentos' },
      },
      {
        codigo: 'REVISAO',
        ordem: 3,
        tipo: 'BLOCO',
        bloco: 'REVISAO_E_ACEITE',
        apresentacao: { titulo: 'Revisão e aceite' },
      },
    ],
  },
  itens: {
    itens: [],
    grupos: [
      {
        codigo: FAMILIA,
        ordem: 1,
        rotulo: 'Pessoas da família',
        paginaCodigo: 'PESSOAS_DA_FAMILIA',
        ocorrencias: { minimo: 0, incluiCandidato: false },
        regras: { obrigatoriedade: { tipo: 'NUNCA' } },
        subitens: [
          {
            dadoCodigo: 'NOME_MEMBRO_FAMILIA',
            ordem: 1,
            apresentacao: { rotulo: 'Nome', tipoDeCampo: 'TEXTO', pedirConfirmacao: false },
            regras: { obrigatoriedade: { tipo: 'SEMPRE' } },
          },
        ],
      },
    ],
  },
};

let processoId: string;

test.beforeAll(async () => {
  test.setTimeout(600_000);
  processoId = await criarProcessoComDocumentosNaInscricao({
    nome: 'E2E documento de familiar',
    identificador: 'e2e-documento-de-familiar',
    formulariosAcrescentados: [FORMULARIO_DA_FAMILIA],
    documentos: [
      {
        codigoDoTipo: 'RG',
        faseCodigo: 'INSCRICAO',
        formularioCodigo: FAMILIA,
        grupoDoFormularioParaRepeticao: FAMILIA,
      },
    ],
  });
});

test.use({ video: 'off', screenshot: 'off', trace: 'off' });
test.describe.configure({ mode: 'serial', retries: 0 });

async function entrarNaInscricao(page: Page): Promise<void> {
  await page.goto(`/inscricao/${processoId}`);
  await keycloakLogin(page, REGINA.usuario, REGINA.senha, {
    expectRedirectTo: new RegExp(`/inscricao/${processoId}`),
  });
}

/** Os formulários se escolhem pelo título: a posição de cada um é a que a API entrega. */
const botoesDosFormularios = (page: Page): Locator =>
  page.getByRole('navigation', { name: 'Formulários da inscrição' }).getByRole('button');

async function conferirCampoEmTelaEstreita(page: Page): Promise<void> {
  await page.setViewportSize({ width: 320, height: 720 });
  expect(await horizontalOverflow(page)).toEqual([]);
  await conferirBotaoDeAnexar(
    page.locator('insc-envio-do-documento button.uni-uploader__drop'),
    new RegExp(`^Enviar RG — ${PESSOA_DA_FAMILIA}.*Anexar arquivo`),
  );
  const acessibilidade = await runAxeWcagAA(page, { exclude: ['vlibras-widget, [vw]'] });
  expect(acessibilidade.violations).toEqual([]);
  await page.setViewportSize({ width: 1280, height: 720 });
}

/** Com o nome informado, o comprovante titula a pessoa por ele, e não pelo número. */
async function conferirPessoaNasRespostas(page: Page): Promise<void> {
  const respostas = secaoDoComprovante(page, 'Respostas da inscrição');
  const titulo = page.getByRole('heading', { level: 5, name: PESSOA_DA_FAMILIA, exact: true });
  await expect(respostas.getByRole('heading', { level: 5 })).toHaveText([PESSOA_DA_FAMILIA]);
  const pessoa = respostas.locator('ui-secao-de-documento', { has: titulo }).last();
  await expect(pessoa.locator('dd')).toHaveText([PESSOA_DA_FAMILIA]);
}

/** O documento aponta para a pessoa pelo mesmo nome das respostas. */
async function conferirDocumentoDaPessoa(page: Page): Promise<void> {
  const documento = secaoDoComprovante(page, 'Documentos enviados').locator(
    'ui-secao-de-documento',
  );
  await expect(documento).toHaveCount(1);
  await expect(documento.getByRole('heading', { level: 3, name: 'RG' })).toBeVisible();
  await expect(documento).toContainText(new RegExp(`Refere-se a\\s*${PESSOA_DA_FAMILIA}`));
  const arquivo = documento.getByRole('listitem');
  await expect(arquivo).toHaveCount(1);
  await expect(arquivo).toContainText(/PDF · .+ · Código de verificação:/);
  await expect(arquivo.locator('code.u-no-print').first()).toHaveAttribute(
    'title',
    createHash('sha256').update(PDF_MINIMO).digest('hex'),
  );
}

test('acrescenta uma pessoa à família depois do envio, anexa o documento e reenvia', async ({
  page,
}) => {
  test.setTimeout(240_000);
  const primeiroComprovante = await test.step('Enviar a inscrição sem a pessoa', async () => {
    await entrarNaInscricao(page);
    await botoesDosFormularios(page).filter({ hasNotText: TITULO_DA_FAMILIA }).click();
    await preencherDadosDoCandidato(page, REGINA, false);
    await preencherEtapasDaInscricao(page);
    await enviarPeloTeclado(page);
    await esperarComprovanteDoEnvio(page);
    await expect(comprovante(page)).toContainText('Envio 1 de 1');
    return page.url();
  });

  await test.step('Acrescentar a pessoa e anexar o documento sem salvar rascunho', async () => {
    await page.goto(`/inscricao/${processoId}`);
    await botoesDosFormularios(page).filter({ hasText: TITULO_DA_FAMILIA }).click();
    await page.getByRole('button', { name: 'Acrescentar', exact: true }).click();
    await campo(page, 'Nome').fill(PESSOA_DA_FAMILIA);
    await irParaSecao(page, 'Documentos');

    const bloco = (contagem: string): Locator =>
      page.getByRole('button', { name: `${PESSOA_DA_FAMILIA}: ${contagem}`, exact: true });
    await expect(bloco('falta 1 de 1')).toHaveAttribute('aria-expanded', 'true');
    await page.getByRole('button', { name: /^Avançar para Revisão/ }).click();
    await expect(page.getByText('Falta enviar 1 documento', { exact: true })).toBeVisible();

    const documento = page.locator('insc-envio-do-documento');
    const arquivo = documento.locator('input[type="file"]');
    await expect(documento.getByText(AVISO_DO_REENVIO, { exact: true })).toBeVisible();
    await expect(arquivo).toHaveAccessibleDescription(new RegExp(AVISO_DO_REENVIO));
    await expect(page.getByText('Salve o rascunho', { exact: false })).toHaveCount(0);
    await arquivo.setInputFiles({
      name: 'rg.pdf',
      mimeType: 'application/pdf',
      buffer: PDF_MINIMO,
    });
    await expect(documento).toContainText(ARQUIVO_NOVO, { timeout: 60_000 });
    await expect(bloco('1 de 1 enviado')).toHaveAttribute('aria-expanded', 'true');
    await expect(page.getByText('Falta enviar 1 documento', { exact: true })).toHaveCount(0);
    await conferirCampoEmTelaEstreita(page);

    await irParaSecao(page, 'Pessoas da família');
    await expect(campo(page, 'Nome')).toHaveValue(PESSOA_DA_FAMILIA);
    await page.getByRole('button', { name: `Remover ${PESSOA_DA_FAMILIA}`, exact: true }).click();
    const pergunta = page.getByRole('dialog', { name: `Remover ${PESSOA_DA_FAMILIA}?` });
    await expect(pergunta).toContainText(
      `1 documento já anexado de ${PESSOA_DA_FAMILIA} deixa de ser enviado com a inscrição.`,
    );
    await pergunta.getByRole('button', { name: 'Manter', exact: true }).click();
    await expect(campo(page, 'Nome')).toHaveValue(PESSOA_DA_FAMILIA);
  });

  await test.step('Reenviar e conferir a pessoa e o documento no comprovante novo', async () => {
    await enviarPeloTeclado(page, 'reenvio-com-alteracao');
    await esperarComprovanteDoEnvio(page);
    expect(page.url()).not.toBe(primeiroComprovante);
    await expect(comprovante(page)).toContainText('Envio 2 de 2');
    await conferirPessoaNasRespostas(page);
    await conferirDocumentoDaPessoa(page);
  });
});
