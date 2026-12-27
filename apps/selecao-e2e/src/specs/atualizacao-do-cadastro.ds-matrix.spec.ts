import { expect, test, type Locator, type Page } from '@playwright/test';
import { runAxeWcagAA } from '@uniplus/shared-e2e';
import {
  aberto as parecerAberto,
  cadastroSimulado as cadastroDoParecer,
  URL_DO_CADASTRO,
} from '../fixtures/parecer-dos-documentos';
import {
  aberto as preAnaliseAberta,
  cadastroSimulado as cadastroDaPreAnalise,
  ITENS_DA_LISTA,
  URL_DA_TATIANA,
} from '../fixtures/pre-analise-da-banca';
import { ServidorDoParecer } from '../support/api-do-parecer-dos-documentos';
import { ServidorDaPreAnalise } from '../support/api-da-pre-analise';
import { identificadoresDe, transbordo } from '../support/medicoes-da-tela-de-notas';
import { abrirCadastroDaBanca } from '../support/tela-do-cadastro-da-banca';
import { abrirVotacao } from '../support/tela-da-votacao';
import { instalarPreferencia, temaDoProject } from '../support/tema';

const TEXTO = 'Confira a página enviada.';
const EXPLICACAO = 'A página está cortada.';
const PEDIDO = {
  itemDoPedidoId: 'p1',
  motivo: { motivoId: 'm1', codigo: 'ILEGIVEL', descricao: 'Documento ilegível' },
  explicacao: EXPLICACAO,
  pedidoEm: '2027-02-01T12:00:00Z',
  situacao: { codigo: 'ALTERADO_NO_FORMULARIO' as const, rotulo: 'Alterado no formulário' },
};

type Tela = 'parecer' | 'pré-análise';

function cadastro(tela: Tela, reenviado: boolean) {
  const base =
    tela === 'parecer'
      ? parecerAberto(cadastroDoParecer(), {})
      : preAnaliseAberta(cadastroDaPreAnalise(), { prazoEncerrado: false, itens: ITENS_DA_LISTA });
  const modelo = base.itens[0];
  const arquivo = {
    arquivoId: reenviado ? 'novo' : 'antigo',
    rotulo: reenviado ? 'Arquivo novo' : 'Arquivo anterior',
    formato: { codigo: 'PDF' as const, rotulo: 'PDF' },
    tamanhoBytes: 2560,
  };
  const primeiro = {
    ...modelo,
    itemId: 'i1',
    exigencia: { id: 'x1', nome: 'Histórico escolar' },
    arquivos: [arquivo],
    arquivoReenviado: reenviado,
    pedidosDeReenvio: [PEDIDO],
  };
  const segundo = {
    ...modelo,
    itemId: 'i2',
    exigencia: { id: 'x2', nome: 'Escola pública' },
    arquivos: [arquivo],
    arquivoReenviado: reenviado,
    pedidosDeReenvio: [],
  };
  const terceiro = {
    ...modelo,
    itemId: 'i3',
    exigencia: { id: 'x3', nome: 'Identidade' },
    arquivoReenviado: false,
    pedidosDeReenvio: [],
  };
  return { ...base, itens: [primeiro, segundo, terceiro] };
}

async function abrir(page: Page, tela: Tela) {
  const servidor = tela === 'parecer' ? new ServidorDoParecer() : new ServidorDaPreAnalise();
  await servidor.instalar(page);
  let atual = cadastro(tela, false);
  let falhar = false;
  await page.route(/\/avaliacoes\/[^/?]+(?:\?.*)?$/, async (route) => {
    if (route.request().method() !== 'GET') return route.fallback();
    if (falhar) {
      falhar = false;
      await route.fulfill({
        status: 500,
        contentType: 'application/problem+json',
        headers: { 'access-control-allow-origin': '*' },
        body: JSON.stringify({ status: 500, title: 'Falha ao ler o cadastro.' }),
      });
      return;
    }
    await route.fulfill({
      json: atual,
      headers: {
        'access-control-allow-origin': '*',
        'access-control-expose-headers': 'ETag',
        ETag: '"1"',
      },
    });
  });
  await page.goto(tela === 'parecer' ? URL_DO_CADASTRO : URL_DA_TATIANA);
  await expect(page.getByRole('heading', { name: 'Dados declarados' })).toBeVisible();
  return {
    reenviar: () => {
      atual = cadastro(tela, true);
    },
    falhar: () => {
      falhar = true;
    },
  };
}

function atualizar(page: Page): Locator {
  return page.getByRole('button', { name: 'Atualizar cadastro', exact: true });
}

async function chegarAoBotaoPeloTeclado(page: Page): Promise<void> {
  for (let passo = 0; passo < 100; passo += 1) {
    await page.keyboard.press('Tab');
    if (await atualizar(page).evaluate((botao) => botao === document.activeElement)) return;
  }
  throw new Error('O botão de atualização não foi alcançado pelo teclado.');
}

function documento(page: Page, nome: string): Locator {
  return page
    .getByRole('article')
    .filter({ has: page.getByRole('heading', { name: new RegExp(`^${nome}`) }) });
}

/** O motivo no texto do pedido, e não a opção de mesmo nome na lista de motivos da decisão. */
function motivoDoPedido(page: Page, nome: string): Locator {
  return documento(page, nome).getByRole('paragraph').filter({ hasText: 'Documento ilegível' });
}

async function escrever(page: Page, tela: Tela): Promise<Locator> {
  if (tela === 'parecer') {
    await documento(page, 'Histórico escolar').getByText('Não aceito', { exact: true }).click();
    const campo = documento(page, 'Histórico escolar').getByRole('textbox', {
      name: 'Texto da decisão',
    });
    await campo.fill(TEXTO);
    return campo;
  }
  await page.getByRole('button', { name: 'Escrever parecer preliminar' }).click();
  const campo = page.getByRole('textbox', { name: /Texto do parecer/ });
  await campo.fill(TEXTO);
  return campo;
}

test.describe('Atualização do cadastro @ds', () => {
  test.beforeEach(async ({ page }, testInfo) => {
    await instalarPreferencia(page, temaDoProject(testInfo.project.name));
  });

  for (const tela of ['parecer', 'pré-análise'] as const) {
    test(`${tela}: mostra os dois documentos reenviados e conserva o texto`, async ({ page }) => {
      const servidor = await abrir(page, tela);
      const campo = await escrever(page, tela);
      servidor.reenviar();
      await chegarAoBotaoPeloTeclado(page);
      await page.keyboard.press('Enter');
      await expect(page.locator('sel-atualizacao').getByRole('status')).toHaveText(
        'Cadastro atualizado. Há mudanças.',
      );
      await expect(atualizar(page)).toBeFocused();
      await expect(campo).toHaveValue(TEXTO);
      for (const nome of ['Histórico escolar', 'Escola pública']) {
        await expect(
          documento(page, nome).getByRole('heading', { name: `${nome} Arquivo reenviado` }),
        ).toBeVisible();
        await expect(
          documento(page, nome).getByText('Arquivo novo', { exact: false }).first(),
        ).toBeVisible();
        await expect(
          documento(page, nome).getByText(
            'Os arquivos deste documento mudaram desde que você abriu o cadastro.',
          ),
        ).toBeVisible();
      }
      await expect(documento(page, 'Identidade').getByText('Arquivo reenviado')).toHaveCount(0);
      await expect(
        documento(page, 'Histórico escolar').getByText(EXPLICACAO, { exact: false }),
      ).toBeVisible();
      await expect(motivoDoPedido(page, 'Histórico escolar')).toBeVisible();
      await expect(
        documento(page, 'Escola pública').getByText(EXPLICACAO, { exact: false }),
      ).toHaveCount(0);
      await expect(motivoDoPedido(page, 'Escola pública')).toHaveCount(0);
      await page.setViewportSize({ width: 320, height: 720 });
      expect(await transbordo(page)).toBe(false);
      expect(identificadoresDe(await runAxeWcagAA(page))).toEqual([]);
    });

    test(`${tela}: informa ausência de mudança e permite tentar novamente após falha`, async ({
      page,
    }) => {
      const servidor = await abrir(page, tela);
      const campo = await escrever(page, tela);
      await atualizar(page).click();
      const aviso = page.locator('sel-atualizacao').getByRole('status');
      await expect(aviso).toHaveText('Cadastro atualizado. Não há mudanças.');
      servidor.falhar();
      await atualizar(page).click();
      await expect(aviso).toContainText('Não foi possível atualizar o cadastro agora.');
      await expect(campo).toHaveValue(TEXTO);
      await atualizar(page).click();
      await expect(aviso).toHaveText('Cadastro atualizado. Não há mudanças.');
      await expect(campo).toHaveValue(TEXTO);
    });
  }

  test('o cadastro aberto oferece atualização e a votação não oferece', async ({ page }) => {
    await abrirCadastroDaBanca(page);
    await expect(atualizar(page)).toBeVisible();
    await abrirVotacao(page);
    await expect(atualizar(page)).toHaveCount(0);
  });
});
