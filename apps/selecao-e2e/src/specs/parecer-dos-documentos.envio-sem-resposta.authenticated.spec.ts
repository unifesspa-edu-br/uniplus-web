import { expect, test, type Page } from '@playwright/test';
import { CONTRACHEQUE, IDENTIDADE } from '../fixtures/parecer-dos-documentos';
import { ServidorDoParecer } from '../support/api-do-parecer-dos-documentos';
import { tabularAte } from '../support/cenario-das-regras-de-comprovacao';
import {
  TEXTO_DA_DECISAO,
  abrirCadastro,
  botaoDeRegistrar,
  documento,
  preencherComUmaRecusa,
  textoDe,
  valorDe,
} from '../support/tela-do-parecer-dos-documentos';

const REGISTRADO = 'O parecer foi registrado.';
const NAO_REGISTRADO =
  'O parecer ainda não aparece como registrado. Consulte de novo antes de tentar outra vez.';

interface EnvioSemResposta {
  readonly corpo: unknown;
  readonly chave: string | undefined;
  readonly versao: string | undefined;
}

/**
 * Corta a resposta do primeiro envio do parecer; os seguintes chegam à API simulada. `gravar`
 * diz o que a API fez com o pedido antes de a resposta se perder.
 */
async function perderAPrimeiraResposta(
  page: Page,
  gravar: (corpo: unknown) => void = () => undefined,
): Promise<EnvioSemResposta[]> {
  const perdidos: EnvioSemResposta[] = [];
  await page.route(/\/avaliacoes\/[^/]+\/pareceres$/, async (route) => {
    const pedido = route.request();
    if (pedido.method() !== 'POST' || perdidos.length > 0) return route.fallback();
    const cabecalhos = pedido.headers();
    const corpo: unknown = pedido.postDataJSON();
    perdidos.push({ corpo, chave: cabecalhos['idempotency-key'], versao: cabecalhos['if-match'] });
    gravar(corpo);
    await route.abort('failed');
  });
  return perdidos;
}

function gravarNoServidor(servidor: ServidorDoParecer) {
  return (corpo: unknown): void => {
    const [cadastro] = servidor.cadastros;
    cadastro.parecer = corpo as NonNullable<typeof cadastro.parecer>;
    cadastro.situacao = 'CONCLUIDA';
    cadastro.versao += 1;
  };
}

/** A região que anuncia a situação do envio ao leitor de tela. */
function avisoDoEnvio(page: Page) {
  return page.locator('sel-situacao-do-envio[avisosDoCadastro]').getByRole('status');
}

/** O texto do aviso, sem o ícone, que o leitor de tela não lê. */
function mensagemDoEnvio(page: Page) {
  return avisoDoEnvio(page).locator('.alert__msg');
}

test.describe('Análise documental: parecer sem resposta do envio', () => {
  test('o que a API gravou é consultado e mostrado, sem novo envio', async ({ page }) => {
    const servidor = await abrirCadastro(page);
    const perdidos = await perderAPrimeiraResposta(page, gravarNoServidor(servidor));
    await preencherComUmaRecusa(page);

    await botaoDeRegistrar(page).click();

    await expect(page.getByText(REGISTRADO).first()).toBeVisible();
    await expect(valorDe(page, 'Resultado')).toHaveText('Indeferida');
    await expect(page.getByRole('button', { name: 'Consultar de novo' })).toHaveCount(0);
    expect(perdidos).toHaveLength(1);
    expect(servidor.pedidos('POST', '/pareceres')).toEqual([]);
  });

  test('o que não chegou à API continua preenchido e é repetido, pelo teclado', async ({
    page,
  }) => {
    const servidor = await abrirCadastro(page);
    const perdidos = await perderAPrimeiraResposta(page);
    await preencherComUmaRecusa(page);
    // A região precisa estar na página antes da mensagem para o leitor de tela a anunciar.
    await expect(avisoDoEnvio(page)).toHaveCount(1);
    await expect(avisoDoEnvio(page)).toHaveText('');

    await tabularAte(page, botaoDeRegistrar(page), 'Tab');
    await page.keyboard.press('Enter');

    await expect(mensagemDoEnvio(page)).toHaveText(NAO_REGISTRADO);
    await expect(avisoDoEnvio(page)).toBeFocused();
    await expect(textoDe(page, CONTRACHEQUE)).toHaveValue(TEXTO_DA_DECISAO);
    await expect(
      documento(page, IDENTIDADE).getByRole('radio', { name: 'Aceito', exact: true }),
    ).toBeChecked();

    const consultar = page.getByRole('button', { name: 'Consultar de novo' });
    await page.keyboard.press('Tab');
    await expect(consultar).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(mensagemDoEnvio(page)).toHaveText(NAO_REGISTRADO);
    await expect(avisoDoEnvio(page)).toBeFocused();

    await tabularAte(page, botaoDeRegistrar(page), 'Tab');
    await page.keyboard.press('Enter');

    await expect(valorDe(page, 'Resultado')).toHaveText('Indeferida');
    const [repetido, ...demais] = servidor.pedidos('POST', '/pareceres');
    expect(demais).toEqual([]);
    expect({
      corpo: repetido.corpo,
      chave: repetido.cabecalhos['idempotency-key'],
      versao: repetido.cabecalhos['if-match'],
    }).toEqual(perdidos[0]);
  });
});
