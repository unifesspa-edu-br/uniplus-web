import { expect, test, type Page } from '@playwright/test';
import { PRAZO_DA_RENOVACAO_SEM_RESPOSTA_MS } from '@uniplus/shared-utils';
import { CONTRACHEQUE, IDENTIDADE, URL_DO_CADASTRO } from '../fixtures/parecer-dos-documentos';
import { ServidorDoParecer } from '../support/api-do-parecer-dos-documentos';
import {
  TEXTO_DA_DECISAO,
  botaoDeRegistrar,
  documento,
  esperarCadastro,
  preencherComUmaRecusa,
  textoDe,
  valorDe,
} from '../support/tela-do-parecer-dos-documentos';

/**
 * Com o servidor de login sem responder perto do vencimento, o envio não sai: a tela avisa, o
 * preenchimento fica onde está e nada chega à API. Quando o login volta, a nova tentativa faz um
 * único envio. O relógio da página é adiantado, sem esperar o tempo real.
 */

const NAO_ENVIADO =
  'O servidor de login não respondeu, e este pedido não foi enviado. Tente de novo em instantes.';
/** Sem atividade antes, a renovação antecipada não começa sozinha; a pessoa age só perto do fim. */
const MINUTOS_ATE_POUCO_ANTES_DO_FIM = '26:00';

interface LoginRetido {
  readonly liberar: () => void;
  /** Resolve quando o primeiro pedido ao login fica preso na rota. */
  readonly esperarPedidoPreso: () => Promise<void>;
}

async function abrirCadastroComRelogio(page: Page): Promise<ServidorDoParecer> {
  await page.clock.install();
  const servidor = new ServidorDoParecer();
  await servidor.instalar(page);
  const acessoRecebido = page.waitForResponse('**/protocol/openid-connect/token');
  await page.goto(URL_DO_CADASTRO);
  await acessoRecebido;
  await esperarCadastro(page);
  return servidor;
}

async function reterRenovacaoDoLogin(page: Page): Promise<LoginRetido> {
  let liberar: () => void = () => undefined;
  const liberacao = new Promise<void>((resolver) => (liberar = resolver));
  let primeiroPreso: () => void = () => undefined;
  const preso = new Promise<void>((resolver) => (primeiroPreso = resolver));
  await page.route('**/protocol/openid-connect/token', async (rota) => {
    primeiroPreso();
    await liberacao;
    await rota.continue();
  });
  return { liberar, esperarPedidoPreso: () => preso };
}

async function conferirEnvioRecusado(page: Page, servidor: ServidorDoParecer): Promise<void> {
  const recusa = page.getByRole('alert').filter({ hasText: NAO_ENVIADO });
  await expect(recusa).toBeVisible();
  await expect(textoDe(page, CONTRACHEQUE)).toHaveValue(TEXTO_DA_DECISAO);
  await expect(
    documento(page, IDENTIDADE).getByRole('radio', { name: 'Aceito', exact: true }),
  ).toBeChecked();
  expect(new URL(page.url()).pathname).toBe(URL_DO_CADASTRO);
  expect(servidor.pedidos('POST', '/pareceres')).toEqual([]);
}

test.describe('Login sem resposta no envio do parecer', () => {
  test('avisa, guarda o preenchimento e, com o login de volta, faz um único envio', async ({
    page,
  }) => {
    const servidor = await abrirCadastroComRelogio(page);
    const login = await reterRenovacaoDoLogin(page);
    await page.clock.runFor(MINUTOS_ATE_POUCO_ANTES_DO_FIM);
    await preencherComUmaRecusa(page);

    await botaoDeRegistrar(page).click();
    await login.esperarPedidoPreso();
    await page.clock.runFor(PRAZO_DA_RENOVACAO_SEM_RESPOSTA_MS);
    await conferirEnvioRecusado(page, servidor);

    const renovado = page.waitForResponse('**/protocol/openid-connect/token');
    login.liberar();
    await renovado;
    await botaoDeRegistrar(page).click();

    await expect(valorDe(page, 'Resultado')).toHaveText('Indeferida');
    expect(servidor.pedidos('POST', '/pareceres')).toHaveLength(1);
  });
});
