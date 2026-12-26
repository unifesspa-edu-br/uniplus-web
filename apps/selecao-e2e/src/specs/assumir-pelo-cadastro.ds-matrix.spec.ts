import { expect, test, type Page } from '@playwright/test';
import { runAxeWcagAA } from '@uniplus/shared-e2e';
import {
  MOTIVO_DE_OUTRA_PESSOA,
  cadastroConcluidoDeOutraPessoa,
  cadastroDisponivel,
} from '../fixtures/parecer-dos-documentos';
import { ampliarPara200PorCento } from '../support/ampliacao';
import { ServidorDoParecer, type OpcoesDoParecer } from '../support/api-do-parecer-dos-documentos';
import { identificadoresDe, transbordo } from '../support/medicoes-da-tela-de-notas';
import { abrirCadastro } from '../support/tela-do-parecer-dos-documentos';
import { instalarPreferencia, temaDoProject } from '../support/tema';

const LARGURAS = [320, 768, 1280];
const SEM_ESCOLHA = 'Nesta banca quem avalia não escolhe os cadastros.';
const ATRIBUIR = 'Você pode atribuir este cadastro na lista de cadastros da banca.';
const POR_VOTACAO = 'Esta banca decide por votação.';

interface Caso {
  readonly nome: string;
  readonly opcoes: () => OpcoesDoParecer;
  readonly esperado: (page: Page) => Promise<void>;
}

/** Os motivos também saem na região do leitor de tela: a busca fica na área visível deles. */
const motivos = (page: Page) => page.locator('sel-motivos-sem-parecer');

const assumir = (page: Page) => page.getByRole('button', { name: /^Assumir o cadastro da / });

const CASOS: readonly Caso[] = [
  {
    nome: 'o cadastro disponível',
    opcoes: () => ({ cadastros: [cadastroDisponivel()] }),
    esperado: async (page) => {
      await expect(motivos(page).getByText(MOTIVO_DE_OUTRA_PESSOA)).toBeVisible();
      await expect(assumir(page)).toBeVisible();
    },
  },
  {
    nome: 'a banca sem escolha, para quem a conduz',
    opcoes: () => ({ cadastros: [cadastroDisponivel()], podeConduzir: true, semEscolha: true }),
    esperado: async (page) => {
      await expect(page.getByText(`${SEM_ESCOLHA} ${ATRIBUIR}`)).toBeVisible();
      await expect(assumir(page)).toHaveCount(0);
    },
  },
  {
    nome: 'o cadastro de outra pessoa',
    opcoes: () => ({ cadastros: [cadastroConcluidoDeOutraPessoa()], podeConduzir: true }),
    esperado: async (page) => {
      await expect(motivos(page).getByText(MOTIVO_DE_OUTRA_PESSOA)).toBeVisible();
      await expect(assumir(page)).toHaveCount(0);
    },
  },
  {
    nome: 'a banca que decide por votação',
    opcoes: () => ({ cadastros: [cadastroDisponivel()], porVotacao: true }),
    esperado: async (page) => {
      await expect(motivos(page).getByText(POR_VOTACAO)).toBeVisible();
      await expect(
        page.getByRole('link', { name: 'Ir para a votação deste cadastro' }),
      ).toBeVisible();
      await expect(assumir(page)).toHaveCount(0);
    },
  },
];

async function abrir(page: Page, caso: Caso): Promise<void> {
  await abrirCadastro(page, new ServidorDoParecer(caso.opcoes()));
  await caso.esperado(page);
}

test.describe('Cadastro sem o formulário do parecer: acessibilidade e largura @ds', () => {
  test.beforeEach(async ({ page }, testInfo) => {
    await instalarPreferencia(page, temaDoProject(testInfo.project.name));
  });

  for (const caso of CASOS) {
    test(`${caso.nome}: sem violação WCAG 2.1 AA`, async ({ page }) => {
      await abrir(page, caso);

      expect(identificadoresDe(await runAxeWcagAA(page))).toEqual([]);
    });

    test(`${caso.nome}: sem rolagem horizontal de 320 a 1280 px e a 200%`, async ({ page }) => {
      await abrir(page, caso);

      for (const width of LARGURAS) {
        await page.setViewportSize({ width, height: 720 });
        expect(await transbordo(page), `${width} px`).toBe(false);
      }
      await ampliarPara200PorCento(page);
      expect(await transbordo(page), '200%').toBe(false);
    });
  }
});
