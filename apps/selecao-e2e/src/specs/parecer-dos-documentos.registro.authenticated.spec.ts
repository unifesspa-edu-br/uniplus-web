import { expect, test, type Page } from '@playwright/test';
import {
  CONTRACHEQUE,
  IDENTIDADE,
  IMPOSTO,
  ITENS_DA_CONFERENCIA,
} from '../fixtures/parecer-dos-documentos';
import {
  ServidorDoParecer,
  problema,
  type CausaDaRecusa,
} from '../support/api-do-parecer-dos-documentos';
import { ITENS_INFORMADOS, informarItensDoEdital } from '../support/itens-do-edital';
import {
  TEXTO_DA_DECISAO,
  abrirCadastro,
  aceitarTudo,
  botaoDeRegistrar,
  dataDe,
  decidir,
  documento,
  itemDaConferencia,
  itensDoEditalDe,
  justificarOAceite,
  marcarAConferencia,
  motivoDe,
  motivoFavoravel,
  preencherComUmaRecusa,
  recusarDocumento,
  textoDe,
  valorDe,
} from '../support/tela-do-parecer-dos-documentos';

const PREFIXO = 'uniplus.selecao.';
const ACEITE = 'Os documentos comprovam o que foi declarado.';

function mensagensDoNavegador(page: Page): string[] {
  const mensagens: string[] = [];
  page.on('console', (mensagem) => mensagens.push(mensagem.text()));
  return mensagens;
}

function causa(codigo: string, field: string, message: string): CausaDaRecusa {
  return { code: `${PREFIXO}${codigo}`, field, message };
}

const CAUSAS_DE_CONTEUDO: readonly CausaDaRecusa[] = [
  {
    ...causa('parecer_da_banca.item_sem_acesso', 'itens', 'Você não pode abrir este documento.'),
    identificadores: [{ lista: 'itens', identificador: 'i1' }],
  },
  causa('parecer_da_banca.motivo_invalido', 'itens[1].motivoId', 'Motivo não disponível.'),
  causa('uniplus.validacao.formato', 'itens[2].texto', 'O texto tem um caractere invisível.'),
  causa(
    'parecer_da_banca.item_do_edital_repetido',
    'itens[2].itensDoEdital[0]',
    'Item do edital repetido.',
  ),
  causa('conferencia_da_banca.resposta_invalida', 'marcacoes[0].resposta', 'Resposta inválida.'),
];

test.describe('Análise documental: parecer', () => {
  test('documento não aceito vai com motivo, texto e itens do edital', async ({ page }) => {
    const mensagens = mensagensDoNavegador(page);
    const servidor = await abrirCadastro(page);
    await preencherComUmaRecusa(page);
    await itensDoEditalDe(page, CONTRACHEQUE).fill('9.14');
    await itensDoEditalDe(page, CONTRACHEQUE).press('Enter');
    await expect(motivoFavoravel(page)).toHaveCount(0);

    await botaoDeRegistrar(page).click();

    await expect(valorDe(page, 'Resultado')).toHaveText('Indeferida');
    const [envio] = servidor.pedidos('POST', '/pareceres');
    const aceito = { resultado: 'ACEITO', motivoId: null, texto: null, itensDoEdital: [] };
    const recusado = { resultado: 'NAO_ACEITO', motivoId: 'm-ilegivel', texto: TEXTO_DA_DECISAO };
    expect(envio.corpo).toEqual({
      motivoFavoravelId: null,
      textoDoAceite: null,
      itens: [
        { itemId: 'i1', ...aceito },
        { itemId: 'i2', ...recusado, itensDoEdital: ['9.14'] },
        { itemId: 'i3', ...aceito },
      ],
      marcacoes: ['c1', 'c2'].map((chave) => ({ chave, resposta: 'ATENDIDO' })),
    });
    expect(envio.cabecalhos['if-match']).toBe('"1"');
    expect(envio.cabecalhos['idempotency-key']).toBeTruthy();
    for (const { texto } of ITENS_DA_CONFERENCIA) {
      const atendido = itemDaConferencia(page, texto).getByRole('radio', {
        name: 'Atendido',
        exact: true,
      });
      await expect(atendido).toBeChecked();
    }
    expect(mensagens.filter((texto) => texto.includes(TEXTO_DA_DECISAO))).toEqual([]);
  });

  test('os itens do edital corrigidos e retirados vão como ficaram na tela', async ({ page }) => {
    const servidor = await abrirCadastro(page);
    await preencherComUmaRecusa(page);
    await informarItensDoEdital(documento(page, CONTRACHEQUE));

    await botaoDeRegistrar(page).click();

    await expect(valorDe(page, 'Resultado')).toHaveText('Indeferida');
    const { itens } = servidor.pedidos('POST', '/pareceres')[0].corpo as {
      itens: { itensDoEdital: string[] }[];
    };
    expect(itens[1].itensDoEdital).toEqual(ITENS_INFORMADOS);
  });

  test('sem lista de conferência, avisa e registra o parecer sem marcações', async ({ page }) => {
    const servidor = await abrirCadastro(page, new ServidorDoParecer({ itensDeConferencia: [] }));
    await expect(
      page.getByText('Análise sem lista de conferência.', { exact: true }),
    ).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Lista de conferência' })).toHaveCount(0);
    await decidir(page, IDENTIDADE, 'Aceito');
    await recusarDocumento(page, CONTRACHEQUE);
    await decidir(page, IMPOSTO, 'Aceito');

    await botaoDeRegistrar(page).click();

    await expect(valorDe(page, 'Resultado')).toHaveText('Indeferida');
    const [envio] = servidor.pedidos('POST', '/pareceres');
    expect(envio.corpo).toMatchObject({ marcacoes: [] });
  });

  test('com tudo aceito pede o motivo favorável e a justificativa', async ({ page }) => {
    const servidor = await abrirCadastro(page);
    await aceitarTudo(page);
    await marcarAConferencia(page);
    await justificarOAceite(page, ACEITE);

    await botaoDeRegistrar(page).click();

    await expect(valorDe(page, 'Resultado')).toHaveText('Deferida');
    expect(servidor.pedidos('POST', '/pareceres')[0].corpo).toMatchObject({
      motivoFavoravelId: 'm-favoravel',
      textoDoAceite: ACEITE,
    });
  });

  test('a decisão revista antes do envio muda o grupo e retira o aceite', async ({ page }) => {
    await abrirCadastro(page);
    await aceitarTudo(page);
    await expect(
      page.getByRole('heading', { level: 3, name: 'Aceitos (3)', exact: true }),
    ).toBeVisible();
    await expect(motivoFavoravel(page)).toBeVisible();

    await decidir(page, CONTRACHEQUE, 'Não aceito');

    await expect(
      page.getByRole('heading', { level: 3, name: 'Aceitos (2)', exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { level: 3, name: 'Não aceitos (1)', exact: true }),
    ).toBeVisible();
    await expect(page.getByText(`${CONTRACHEQUE}: grupo Não aceitos.`)).toBeAttached();
    await expect(motivoFavoravel(page)).toHaveCount(0);
  });

  test('não envia com documento sem decisão nem item sem marcação', async ({ page }) => {
    const servidor = await abrirCadastro(page);
    await decidir(page, IDENTIDADE, 'Aceito');
    await decidir(page, IMPOSTO, 'Aceito');
    await expect(page.getByText('Falta decidir 1 documento.')).toBeVisible();

    await botaoDeRegistrar(page).click();

    await expect(documento(page, CONTRACHEQUE)).toContainText(
      'Decida se o documento é aceito ou não aceito.',
    );
    await expect(
      documento(page, CONTRACHEQUE).getByRole('radio', { name: 'Aceito', exact: true }),
    ).toBeFocused();
    await expect(itemDaConferencia(page, 'O documento está legível')).toContainText(
      'Marque uma resposta para este item.',
    );
    expect(servidor.pedidos('POST', '/pareceres')).toEqual([]);
  });

  test('recusa no próprio campo o item do edital com mais de 20 caracteres', async ({ page }) => {
    const servidor = await abrirCadastro(page);
    await preencherComUmaRecusa(page);
    const campo = itensDoEditalDe(page, CONTRACHEQUE);

    await campo.fill('item 9.14 do edital 05');
    await campo.press('Enter');
    await botaoDeRegistrar(page).click();

    await expect(campo).toHaveAttribute('aria-invalid', 'true');
    await expect(campo).toHaveAccessibleDescription(/Encurte para até 20/);
    expect(servidor.pedidos('POST', '/pareceres')).toEqual([]);
  });
});

test.describe('Análise documental: recusas da API', () => {
  test('as recusas aparecem juntas, cada uma no seu campo', async ({ page }) => {
    const servidor = await abrirCadastro(page);
    await decidir(page, IDENTIDADE, 'Aceito');
    await recusarDocumento(page, CONTRACHEQUE);
    await recusarDocumento(page, IMPOSTO);
    await marcarAConferencia(page);
    const codigo = `${PREFIXO}parecer_da_banca.item_sem_acesso`;
    servidor.recusarOProximoParecer(problema(422, codigo, 'Recusado', CAUSAS_DE_CONTEUDO));

    await botaoDeRegistrar(page).click();

    await expect(page.locator('.field__error').filter({ hasText: /\S/ })).toHaveText(
      CAUSAS_DE_CONTEUDO.map(({ message }) => message),
    );
    await expect(motivoDe(page, CONTRACHEQUE)).toHaveAttribute('aria-invalid', 'true');
    await expect(textoDe(page, IMPOSTO)).toHaveAttribute('aria-invalid', 'true');
    await expect(page.getByText('Não foi possível concluir')).toHaveCount(0);
  });

  test('cadastro que mudou é relido e conserva o que foi digitado', async ({ page }) => {
    const servidor = await abrirCadastro(page);
    await preencherComUmaRecusa(page);
    const codigo = `${PREFIXO}avaliacao.precondicao_falhou`;
    servidor.recusarOProximoParecer(problema(412, codigo, 'Abra o cadastro de novo.'));

    await botaoDeRegistrar(page).click();

    await expect(page.getByText('O cadastro mudou depois que você o abriu.')).toBeVisible();
    await expect(textoDe(page, CONTRACHEQUE)).toHaveValue(TEXTO_DA_DECISAO);
    const cadastro = `/avaliacoes/${servidor.cadastros[0].id}`;
    await expect.poll(() => servidor.pedidos('GET', cadastro).length).toBe(2);
    await expect(botaoDeRegistrar(page)).not.toHaveAttribute('aria-disabled', 'true');
    await botaoDeRegistrar(page).click();
    await expect(valorDe(page, 'Resultado')).toHaveText('Indeferida');
    const versoes = servidor.pedidos('POST', '/pareceres').map((p) => p.cabecalhos['if-match']);
    expect(versoes).toEqual(['"1"', '"2"']);
  });

  test('cadastro redistribuído sai da tela e conserva o texto digitado', async ({ page }) => {
    const servidor = await abrirCadastro(page);
    await preencherComUmaRecusa(page);
    const explicacao = 'O cadastro está com outra pessoa ou voltou para a lista da banca.';
    const codigo = `${PREFIXO}avaliacao.nao_atribuida_a_voce`;
    servidor.recusarOProximoParecer(problema(409, codigo, explicacao));

    await botaoDeRegistrar(page).click();

    await expect(page.getByText(explicacao)).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Dados declarados' })).toHaveCount(0);
    await expect(botaoDeRegistrar(page)).toHaveCount(0);
    await expect(valorDe(page, 'Texto da decisão 1')).toHaveText(TEXTO_DA_DECISAO);
  });

  test('o documento aceito só vai com as datas que a exigência pede', async ({ page }) => {
    const servidor = await abrirCadastro(
      page,
      new ServidorDoParecer({ contrachequeComDatas: true }),
    );
    await aceitarTudo(page);
    await justificarOAceite(page, ACEITE);
    await marcarAConferencia(page);

    await botaoDeRegistrar(page).click();

    const emissao = dataDe(page, CONTRACHEQUE, 'emissão');
    await expect(emissao).toBeFocused();
    await expect(emissao).toHaveAccessibleDescription('Informe a data de emissão do documento.');
    expect(servidor.pedidos('POST', '/pareceres')).toEqual([]);
    await emissao.fill('2027-01-10');
    await dataDe(page, CONTRACHEQUE, 'vencimento').fill('2030-01-10');
    await botaoDeRegistrar(page).click();

    await expect(valorDe(page, 'Resultado')).toHaveText('Deferida');
    const [envio] = servidor.pedidos('POST', '/pareceres');
    const { itens } = envio.corpo as { itens: Record<string, unknown>[] };
    expect(itens[1]).toMatchObject({
      dataDeEmissao: '2027-01-10',
      dataDeVencimento: '2030-01-10',
    });
    expect(itens[0]).not.toHaveProperty('dataDeEmissao');
  });

  test('sair com texto por enviar pede confirmação sem repetir o texto', async ({ page }) => {
    await abrirCadastro(page);
    await recusarDocumento(page, CONTRACHEQUE);
    const perguntas: string[] = [];
    page.once('dialog', (dialogo) => {
      perguntas.push(dialogo.message());
      void dialogo.dismiss();
    });

    await page.getByRole('link', { name: 'Voltar aos cadastros da banca' }).click();

    await expect(textoDe(page, CONTRACHEQUE)).toHaveValue(TEXTO_DA_DECISAO);
    expect(perguntas).toEqual([
      'As escolhas e os textos que você não enviou serão perdidos. Sair mesmo assim?',
    ]);
  });
});
