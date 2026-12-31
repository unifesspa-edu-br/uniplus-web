import { expect, test, type Page } from '@playwright/test';
import { ampliarPara200PorCento } from '../support/ampliacao';
import { CORS } from '../support/api-da-unidade-da-fase';
import {
  abrirABanca,
  composicaoNaTela,
  RENATO,
  servidorDasSubstituicoes,
} from '../support/api-das-substituicoes';
import {
  abrirAsPortarias,
  BANCA_DA_PESSOA,
  concluirVerificacao,
  CPF_FICTICIO,
  dialogo,
  linhaDaPessoa,
  NOME_INCLUIDO,
  PORTARIA_EXISTENTE,
  pessoaVerificada,
  REVISAO_DA_PORTARIA,
  secaoDasPortarias,
  servidorDasPortarias,
  type ServidorDasPortarias,
} from '../support/api-das-portarias';
import { conferirAcessibilidadeDaTela } from '../support/passo-das-bancas';
import { instalarPreferencia, temaDoProject } from '../support/tema';

/**
 * O caminho de uma portaria das bancas, da gravação à substituição, por teclado e com a API
 * simulada. A aprovação do termo pelo verificador é simulada entre duas leituras.
 */

const PDF = { name: 'termo.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.7') };
const SUPLENTE = { ...pessoaVerificada('suplente', 'Silvia Teste'), bancas: [] };

const gravada = (servidor: ServidorDasPortarias, destino: string) =>
  servidor.gravacoes.find((gravacao) => gravacao.destino === destino)?.corpo;

async function cadastrarAPortaria(page: Page): Promise<void> {
  const abrir = page.getByRole('button', { name: 'Cadastrar portaria' }).first();
  await abrir.press('Enter');
  const janela = dialogo(page, 'Cadastrar portaria');
  await janela.getByLabel('Número da portaria').fill(PORTARIA_EXISTENTE.numero);
  await janela.getByLabel('Data da portaria').fill('2027-01-04');
  await janela.getByRole('checkbox').first().press('Space');
  await conferirAcessibilidadeDaTela(page);
  await janela.getByRole('button', { name: 'Cadastrar', exact: true }).press('Enter');
  await expect(janela).toBeHidden();
}

async function verAsPessoas(page: Page): Promise<void> {
  const ver = secaoDasPortarias(page).getByRole('button', { name: /pessoas da portaria/i });
  await ver.first().press('Enter');
}

async function incluirAPessoa(page: Page): Promise<void> {
  const abrir = page.getByRole('button', { name: /^Incluir pessoa na portaria/ });
  await abrir.press('Enter');
  const janela = dialogo(page, /^Incluir pessoa na portaria/);
  await janela.getByLabel('CPF da pessoa').fill(CPF_FICTICIO);
  await janela.getByLabel('CPF da pessoa').press('Enter');
  await janela.getByLabel('Telefone com DDD').fill('94999990000');
  await janela.getByLabel('E-mail de contato').fill('fernanda@exemplo.test');
  await janela.locator('input[type="file"]').setInputFiles(PDF);
  await janela.getByRole('checkbox', { name: /Conferi a assinatura/ }).press('Space');
  await conferirAcessibilidadeDaTela(page);
  await janela.getByRole('button', { name: 'Incluir', exact: true }).press('Enter');
  await expect(janela.getByLabel('CPF da pessoa')).toBeFocused();
  await expect(janela.getByLabel('CPF da pessoa')).toHaveValue('');
  await page.keyboard.press('Escape');
  await expect(abrir).toBeFocused();
}

async function conferirOTermo(page: Page, servidor: ServidorDasPortarias): Promise<void> {
  const linha = linhaDaPessoa(page, NOME_INCLUIDO);
  await expect(linha).toContainText('Em verificação');
  concluirVerificacao(servidor);
  await page.getByRole('button', { name: 'Atualizar a situação dos termos' }).press('Enter');
  await expect(linha).toContainText('Verificado');
  const novaAba = page.waitForEvent('popup');
  await linha.getByRole('button', { name: /^Abrir termo/ }).press('Enter');
  await (await novaAba).close();
}

async function alterarOContato(page: Page): Promise<void> {
  const linha = linhaDaPessoa(page, NOME_INCLUIDO);
  const abrir = linha.getByRole('button', { name: /^Alterar contato/ });
  await abrir.press('Enter');
  const janela = dialogo(page, `Contato de ${NOME_INCLUIDO}`);
  await janela.getByLabel('Telefone com DDD').fill('94988880000');
  await janela.getByRole('button', { name: 'Salvar contato' }).press('Enter');
  await expect(janela).toBeHidden();
  await expect(linha).toContainText('98888-0000');
}

async function incluirNaBanca(page: Page): Promise<void> {
  await abrirABanca(page);
  await composicaoNaTela(page)
    .getByRole('button', { name: /^Incluir integrante/ })
    .press('Enter');
  const janela = dialogo(page, /^Incluir integrante/);
  const pessoa = janela.getByRole('combobox', { name: /^Pessoa/ });
  await pessoa.selectOption('pessoa-incluida');
  await janela.getByRole('combobox', { name: /^Titularidade/ }).selectOption('TITULAR');
  await janela.getByRole('combobox', { name: /^Função/ }).selectOption('PRESIDENCIA');
  await janela.getByLabel('Início da vigência').fill('2027-01-10T08:00');
  await conferirAcessibilidadeDaTela(page);
  await janela.getByRole('button', { name: /^Incluir/ }).press('Enter');
  await expect(janela).toBeHidden();
  await expect(composicaoNaTela(page)).toContainText(NOME_INCLUIDO);
}

async function confirmarAComposicao(page: Page): Promise<void> {
  await composicaoNaTela(page).getByRole('button', { name: 'Confirmar composição' }).press('Enter');
  const janela = dialogo(page, 'Confirmar a composição da banca');
  await expect(janela).toContainText('pela portaria em que consta');
  await expect(janela.getByRole('textbox')).toHaveCount(0);
  await janela.getByRole('button', { name: /^Confirmar/ }).press('Enter');
  await expect(janela).toBeHidden();
}

test.describe('Portarias das bancas — matriz DS @ds', () => {
  test.beforeEach(async ({ page }, testInfo) => {
    await instalarPreferencia(page, temaDoProject(testInfo.project.name));
  });

  test('da portaria à composição confirmada, por teclado', async ({ page }) => {
    const servidor = servidorDasPortarias(servidorDasSubstituicoes([]));
    await abrirAsPortarias(page, servidor);

    await cadastrarAPortaria(page);
    await verAsPessoas(page);
    await incluirAPessoa(page);
    await conferirOTermo(page, servidor);
    await alterarOContato(page);
    await incluirNaBanca(page);
    await confirmarAComposicao(page);

    expect(gravada(servidor, 'designacoes')).toMatchObject({
      pessoaDaPortariaId: 'pessoa-incluida',
      titularidade: 'TITULAR',
      funcao: 'PRESIDENCIA',
    });
    expect(gravada(servidor, 'confirmacao')).toBeNull();
  });

  test('mostra no campo a banca paralela que impede a inclusão como titular', async ({ page }) => {
    const servidor = servidorDasPortarias(
      servidorDasSubstituicoes([]),
      [PORTARIA_EXISTENTE],
      [SUPLENTE],
    );
    await abrirAsPortarias(page, servidor);
    await page.route(/\/designacoes$/, async (route) => {
      if (route.request().method() !== 'POST') return route.fallback();
      const code = 'uniplus.selecao.banca.titular_em_banca_paralela';
      const message = 'A pessoa já atua na banca «Banca de Documentos», que faz a mesma análise.';
      await route.fulfill({
        status: 422,
        headers: CORS,
        contentType: 'application/problem+json',
        json: {
          type: 'about:blank',
          title: 'Recusa',
          status: 422,
          code,
          traceId: '',
          errors: [{ code, message }],
        },
      });
    });
    await abrirABanca(page);
    await composicaoNaTela(page)
      .getByRole('button', { name: /^Incluir integrante/ })
      .press('Enter');
    const janela = dialogo(page, /^Incluir integrante/);
    const pessoa = janela.getByRole('combobox', { name: /^Pessoa/ });
    await pessoa.selectOption(SUPLENTE.id);
    await janela.getByRole('combobox', { name: /^Titularidade/ }).selectOption('TITULAR');
    await janela.getByRole('combobox', { name: /^Função/ }).selectOption('PRESIDENCIA');
    await janela.getByLabel('Início da vigência').fill('2027-01-10T08:00');
    await janela.getByRole('button', { name: /^Incluir/ }).press('Enter');

    await expect(pessoa).toHaveAccessibleDescription(/Banca de Documentos/);
    await expect(janela.locator('[data-recusa-geral]')).toContainText('Banca de Documentos');
  });

  test('corrige o número da portaria sobre a revisão lida, por teclado', async ({ page }) => {
    const servidor = servidorDasPortarias(servidorDasSubstituicoes([]), [PORTARIA_EXISTENTE]);
    await abrirAsPortarias(page, servidor);
    const abrir = secaoDasPortarias(page).getByRole('button', { name: /^Corrigir/ });

    await abrir.press('Enter');
    const janela = dialogo(page, `Corrigir a portaria ${PORTARIA_EXISTENTE.numero}`);
    await expect(janela.getByLabel('Número da portaria')).toHaveValue(PORTARIA_EXISTENTE.numero);
    await janela.getByLabel('Número da portaria').fill('13/2027');
    await janela.getByRole('checkbox').first().press('Space');
    await conferirAcessibilidadeDaTela(page);
    await janela.getByRole('button', { name: 'Salvar', exact: true }).press('Enter');

    await expect(janela).toBeHidden();
    await expect(secaoDasPortarias(page)).toContainText('Portaria 13/2027');
    await expect(abrir).toBeFocused();
    expect(servidor.revisoesRecebidas).toEqual([REVISAO_DA_PORTARIA]);
    expect(gravada(servidor, `portarias/${PORTARIA_EXISTENTE.id}`)).toMatchObject({
      numero: '13/2027',
      data: PORTARIA_EXISTENTE.data,
    });
  });

  test('substitui por quem consta só na portaria', async ({ page }) => {
    const banca = servidorDasSubstituicoes([RENATO]);
    const servidor = servidorDasPortarias(banca, [PORTARIA_EXISTENTE], [SUPLENTE]);
    await abrirAsPortarias(page, servidor);
    await abrirABanca(page);

    await page.getByRole('button', { name: new RegExp(`^Substituir\\s*${RENATO.nome}`) }).click();
    const janela = dialogo(page, 'Registrar substituição');
    await janela.getByRole('checkbox').press('Space');
    await janela.getByRole('combobox', { name: /^Pessoa/ }).selectOption(SUPLENTE.id);
    await janela.getByLabel('Início da substituição').fill('2027-02-08T08:00');
    await janela.getByLabel('Fim da substituição').fill('2027-02-10T18:00');
    await janela.getByLabel('Motivo').fill('Afastamento');
    await conferirAcessibilidadeDaTela(page);
    await janela.getByRole('button', { name: 'Registrar substituição' }).press('Enter');
    await expect(janela).toBeHidden();

    expect(banca.pedidos).toMatchObject([
      { designacaoSubstituidaId: RENATO.id, pessoaDaPortariaId: SUPLENTE.id },
    ]);
  });

  test('retira quem nunca foi designado e explica por que o outro não sai', async ({ page }) => {
    const otavio = pessoaVerificada('outra', 'Otávio Teste');
    const designada = { ...otavio, bancas: [BANCA_DA_PESSOA] };
    const banca = servidorDasSubstituicoes([]);
    const servidor = servidorDasPortarias(banca, [PORTARIA_EXISTENTE], [SUPLENTE, designada]);
    await abrirAsPortarias(page, servidor);
    await verAsPessoas(page);
    const janela = dialogo(page, 'Retirar da portaria');

    await linhaDaPessoa(page, designada.nome)
      .getByRole('button', { name: /^Retirar/ })
      .press('Enter');
    await janela.getByRole('button', { name: 'Retirar da portaria' }).press('Enter');
    await expect(janela).toContainText('não foi encerrada');
    await page.keyboard.press('Escape');
    await expect(janela).toBeHidden();

    await linhaDaPessoa(page, SUPLENTE.nome)
      .getByRole('button', { name: /^Retirar/ })
      .press('Enter');
    await janela.getByRole('button', { name: 'Retirar da portaria' }).press('Enter');
    await expect(janela).toBeHidden();
    await expect(linhaDaPessoa(page, SUPLENTE.nome)).toHaveCount(0);
  });

  test('com zoom de 200% a tabela de pessoas não alarga a página', async ({ page }) => {
    const banca = servidorDasSubstituicoes([]);
    const servidor = servidorDasPortarias(banca, [PORTARIA_EXISTENTE], [SUPLENTE]);
    await abrirAsPortarias(page, servidor);
    await verAsPessoas(page);

    await ampliarPara200PorCento(page);

    await expect(linhaDaPessoa(page, SUPLENTE.nome)).toBeVisible();
    await conferirAcessibilidadeDaTela(page);
  });
});
