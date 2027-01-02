import { expect, test, type Page } from '@playwright/test';
import { CONTRACHEQUE, IDENTIDADE, URL_DA_ANALISE } from '../fixtures/parecer-dos-documentos';
import { CANDIDATA, MAE, ServidorDoParecerComPessoa } from '../support/api-do-parecer-com-pessoa';
import { problema } from '../support/api-do-parecer-dos-documentos';
import { ARGUMENTO_NAO_LIDO, RegistroDoNavegador } from '../support/registro-do-navegador';
import { valorDe as dadoDeclarado } from '../support/tela-do-cadastro-da-banca';
import {
  TEXTO_DA_DECISAO,
  botaoDeArquivo,
  botaoDeRegistrar,
  documento,
  esperarCadastro,
  preencherComUmaRecusa,
  valorDe,
} from '../support/tela-do-parecer-dos-documentos';

const CONTEUDO_DO_DOCUMENTO = 'Registro geral emitido em Campo Grande';
const MORADIA = 'Casa alugada';
const DADOS_DAS_PESSOAS = [
  'Fernanda',
  'Drumond',
  'Ariel',
  MAE.nome,
  CANDIDATA.cpf,
  MAE.cpf,
  MORADIA,
  'Um salário mínimo',
  CONTEUDO_DO_DOCUMENTO,
  TEXTO_DA_DECISAO,
];
const NAO_REGISTRADO =
  'O parecer ainda não aparece como registrado. Consulte de novo antes de tentar outra vez.';

const ENVIO_DO_PARECER = /\/avaliacoes\/[^/]+\/pareceres$/;

async function abrirListaECadastro(page: Page, registro: RegistroDoNavegador): Promise<void> {
  await page.goto(URL_DA_ANALISE);
  const abrir = page.getByRole('link', {
    name: new RegExp(`^Abrir o cadastro da inscrição 2027000001, ${CANDIDATA.nome},`),
  });
  await expect(abrir).toBeVisible();
  await registro.guardarEnderecoEArmazenamento();
  await abrir.click();
  await esperarCadastro(page);
  await expect(documento(page, IDENTIDADE)).toContainText('699.598.363-71');
  await expect(documento(page, CONTRACHEQUE)).toContainText('111.444.777-35');
  await expect(dadoDeclarado(page, 'Tipo de moradia')).toHaveText(MORADIA);
  await registro.guardarEnderecoEArmazenamento();
}

/** Escreve de propósito no console, num erro e no armazenamento, e confere que tudo foi visto. */
async function conferirAColeta(page: Page, registro: RegistroDoNavegador): Promise<void> {
  const esperados = ['no argumento', 'no erro registrado', 'não tratado', 'no armazenamento'];
  await page.evaluate(([argumento, erro, naoTratado, guardado]) => {
    console.warn('coleta', { dentro: { valor: argumento } }, new Error(erro));
    setTimeout(() => {
      throw new Error(naoTratado);
    });
    sessionStorage.setItem('coleta', guardado);
  }, esperados);
  await registro.guardarEnderecoEArmazenamento();
  await expect.poll(() => registro.citados(esperados)).toEqual(esperados);
  await page.evaluate(() => sessionStorage.removeItem('coleta'));
}

async function abrirODocumento(page: Page): Promise<void> {
  await page.context().route('https://arquivos.exemplo.invalid/**', (route) =>
    route.fulfill({
      contentType: 'text/html; charset=utf-8',
      body: `<p>${CONTEUDO_DO_DOCUMENTO}</p>`,
    }),
  );
  const aba = page.waitForEvent('popup');
  await botaoDeArquivo(page, 'Abrir', IDENTIDADE).click();
  await expect((await aba).getByText(CONTEUDO_DO_DOCUMENTO)).toBeVisible();
}

async function enviarComRecusaDaApi(
  page: Page,
  servidor: ServidorDoParecerComPessoa,
): Promise<void> {
  const causa = {
    code: 'uniplus.selecao.parecer_da_banca.motivo_invalido',
    field: 'itens[1].motivoId',
    message: 'Motivo não disponível.',
  };
  servidor.recusarOProximoParecer(problema(422, causa.code, causa.message, [causa]));
  await preencherComUmaRecusa(page);
  await botaoDeRegistrar(page).click();
  await expect(documento(page, CONTRACHEQUE).getByText(causa.message)).toBeVisible();
}

async function enviarComFalhaDeRede(page: Page): Promise<void> {
  await page.route(ENVIO_DO_PARECER, (route) =>
    route.request().method() === 'POST' ? route.abort('connectionreset') : route.fallback(),
  );
  await expect(botaoDeRegistrar(page)).not.toHaveAttribute('aria-disabled', 'true');
  await botaoDeRegistrar(page).click();
  const aviso = page.locator('sel-situacao-do-envio[avisosDoCadastro]').getByRole('status');
  await expect(aviso).toContainText(NAO_REGISTRADO);
  await page.getByRole('button', { name: 'Consultar de novo' }).click();
  await expect(aviso).toContainText(NAO_REGISTRADO);
  await page.unroute(ENVIO_DO_PARECER);
}

async function registrarOParecer(page: Page): Promise<void> {
  await expect(botaoDeRegistrar(page)).not.toHaveAttribute('aria-disabled', 'true');
  await botaoDeRegistrar(page).click();
  await expect(valorDe(page, 'Resultado')).toHaveText('Indeferida');
}

test('o registro do navegador, o endereço e o armazenamento não recebem dados das pessoas', async ({
  page,
}) => {
  const registro = new RegistroDoNavegador(page);
  const servidor = new ServidorDoParecerComPessoa();
  await servidor.instalar(page);
  await abrirListaECadastro(page, registro);
  await conferirAColeta(page, registro);
  const recusar = () => enviarComRecusaDaApi(page, servidor);
  for (const passo of [abrirODocumento, recusar, enviarComFalhaDeRede, registrarOParecer]) {
    await passo(page);
    await registro.guardarEnderecoEArmazenamento();
  }
  expect(await registro.citados(DADOS_DAS_PESSOAS)).toEqual([]);
  expect(await registro.citados([ARGUMENTO_NAO_LIDO])).toEqual([]);
});
