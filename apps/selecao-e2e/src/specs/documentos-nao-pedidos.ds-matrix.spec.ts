import { expect, test, type Locator, type Page } from '@playwright/test';
import { runAxeWcagAA } from '@uniplus/shared-e2e';
import { cadastroAberto } from '../fixtures/cadastro-da-banca';
import { identificadoresDe, transbordo } from '../support/medicoes-da-tela-de-notas';
import { abrirCadastroDaBanca } from '../support/tela-do-cadastro-da-banca';
import { instalarPreferencia, temaDoProject } from '../support/tema';

const PESSOA = {
  grupoCodigo: 'MEMBROS',
  ocorrenciaId: 'm1',
  rotulo: 'Integrante 1',
  nome: 'Rui Exemplo',
};
const DOCUMENTO = {
  exigencia: { id: 'x9', nome: 'Extrato do FGTS' },
  outraRespostaTambemDispensou: true,
};
const RESPOSTAS = [
  {
    resposta: {
      dadoCodigo: 'CASA_ALUGADA',
      rotulo: 'A casa é alugada?',
      descricao: 'A casa é alugada?',
      tipo: { codigo: 'TEXTO' as const, rotulo: 'Texto' },
      componente: { codigo: 'PADRAO' as const, rotulo: 'Padrão' },
      semAcesso: false,
      valor: 'Moradia própria fictícia',
    },
    documentos: [DOCUMENTO],
  },
  {
    pessoa: PESSOA,
    resposta: {
      dadoCodigo: 'TEM_FGTS',
      rotulo: 'Esta pessoa tem conta no FGTS?',
      descricao: 'Esta pessoa tem conta no FGTS?',
      tipo: { codigo: 'SIM_OU_NAO' as const, rotulo: 'Sim ou não' },
      componente: { codigo: 'PADRAO' as const, rotulo: 'Padrão' },
      semAcesso: false,
      valor: false,
    },
    documentos: [DOCUMENTO],
  },
  {
    resposta: {
      dadoCodigo: 'OUTRA_RESPOSTA',
      rotulo: 'Resposta protegida?',
      descricao: 'Resposta protegida?',
      tipo: { codigo: 'TEXTO' as const, rotulo: 'Texto' },
      componente: { codigo: 'PADRAO' as const, rotulo: 'Padrão' },
      semAcesso: true,
      valor: 'Valor fictício protegido',
    },
    documentos: [
      { exigencia: { id: 'x10', nome: 'Declaração' }, outraRespostaTambemDispensou: false },
    ],
  },
];

async function percorrerPeloTeclado(page: Page, secao: Locator): Promise<void> {
  let passouAntes = false;
  let passouDepois = false;
  for (let tentativa = 0; tentativa < 100 && !passouDepois; tentativa++) {
    await page.keyboard.press('Tab');
    const posicao = await secao.evaluate((elemento) => {
      const foco = document.activeElement;
      if (!foco || foco === document.body) return 'fora';
      if (elemento.contains(foco)) return 'dentro';
      return elemento.compareDocumentPosition(foco) & Node.DOCUMENT_POSITION_FOLLOWING
        ? 'depois'
        : 'antes';
    });
    expect(posicao).not.toBe('dentro');
    if (posicao === 'antes') passouAntes = true;
    if (posicao === 'depois') passouDepois = true;
  }
  expect(passouAntes).toBe(true);
  expect(passouDepois).toBe(true);
}

test.describe('Documentos não pedidos: acessibilidade e largura @ds', () => {
  test.beforeEach(async ({ page }, testInfo) => {
    await instalarPreferencia(page, temaDoProject(testInfo.project.name));
  });

  test('mostra as respostas e os documentos na ordem de leitura', async ({ page }) => {
    await abrirCadastroDaBanca(page, {
      cadastro: cadastroAberto({ respostasQueDispensaram: RESPOSTAS }),
    });
    const secao = page.locator('sel-documentos-nao-pedidos section');
    await expect(
      secao.getByRole('heading', { level: 2, name: 'Documentos não pedidos' }),
    ).toBeVisible();
    const lista = secao.getByRole('list').first();
    await expect(secao.getByRole('list')).toHaveCount(4);
    await expect(lista.getByRole('listitem')).toHaveCount(6);
    expect(
      await lista.evaluate((elemento) => {
        const titulo = elemento.closest('section')?.querySelector('h2');
        return titulo
          ? Boolean(titulo.compareDocumentPosition(elemento) & Node.DOCUMENT_POSITION_FOLLOWING)
          : false;
      }),
    ).toBe(true);
    const respostas = lista.locator(':scope > li');
    await expect(respostas).toHaveCount(3);
    await expect(respostas.nth(0)).toContainText('Resposta de: Pessoa candidata');
    await expect(respostas.nth(0)).toContainText('A casa é alugada?');
    await expect(respostas.nth(0)).toContainText('Moradia própria fictícia');
    await expect(respostas.nth(1)).toContainText('Resposta de: Rui Exemplo');
    await expect(respostas.nth(1)).toContainText('Esta pessoa tem conta no FGTS?');
    await expect(respostas.nth(1)).toContainText('Não');
    for (const indice of [0, 1]) {
      await expect(respostas.nth(indice).getByRole('list').getByRole('listitem')).toHaveText(
        'Extrato do FGTS (outra resposta também o dispensou)',
      );
    }
    await expect(respostas.nth(2)).toContainText('Resposta protegida?');
    await expect(respostas.nth(2)).toContainText('Sem acesso');
    await expect(respostas.nth(2)).not.toContainText('Valor fictício protegido');
    await expect(respostas.nth(2).getByRole('list').getByRole('listitem')).toHaveText('Declaração');
  });

  test('não apresenta a seção quando nenhum documento foi dispensado', async ({ page }) => {
    await abrirCadastroDaBanca(page, { cadastro: cadastroAberto({ respostasQueDispensaram: [] }) });
    await expect(page.getByRole('heading', { name: 'Documentos não pedidos' })).toHaveCount(0);
    await expect(page.locator('sel-documentos-nao-pedidos section')).toHaveCount(0);
  });

  test('o teclado percorre a página sem focar controles na seção', async ({ page }) => {
    await abrirCadastroDaBanca(page, {
      cadastro: cadastroAberto({ respostasQueDispensaram: RESPOSTAS }),
    });
    const secao = page.locator('sel-documentos-nao-pedidos section');
    await expect(secao.locator('button, input, select, textarea')).toHaveCount(0);
    await page.evaluate(() => (document.activeElement as HTMLElement).blur());
    await percorrerPeloTeclado(page, secao);
  });

  test('a 320 px não há rolagem horizontal nem violações de acessibilidade', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 720 });
    const nomeLongo = 'NomeFicticioSemEspacos'.repeat(5);
    await abrirCadastroDaBanca(page, {
      cadastro: cadastroAberto({
        respostasQueDispensaram: [
          {
            pessoa: { ...PESSOA, nome: nomeLongo },
            resposta: { ...RESPOSTAS[0].resposta, rotulo: nomeLongo, valor: nomeLongo },
            documentos: [
              {
                ...DOCUMENTO,
                exigencia: { ...DOCUMENTO.exigencia, nome: nomeLongo },
                grupoRotulo: nomeLongo,
              },
            ],
          },
        ],
      }),
    });
    await expect(page.getByText(`Resposta de: ${nomeLongo}`)).toBeVisible();
    expect(await transbordo(page)).toBe(false);
    expect(identificadoresDe(await runAxeWcagAA(page))).toEqual([]);
  });

  test('nome e resposta não aparecem no endereço nem no console', async ({ page }) => {
    const mensagens: string[] = [];
    page.on('console', (mensagem) => mensagens.push(mensagem.text()));
    await abrirCadastroDaBanca(page, {
      cadastro: cadastroAberto({ respostasQueDispensaram: RESPOSTAS }),
    });
    await expect(page.getByText('Resposta de: Rui Exemplo')).toBeVisible();
    for (const dado of ['Rui Exemplo', 'Moradia própria fictícia', 'Valor fictício protegido']) {
      expect(decodeURIComponent(page.url())).not.toContain(dado);
      expect(mensagens.join('\n')).not.toContain(dado);
    }
  });
});
