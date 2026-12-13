import { expect, test, type Browser, type Locator, type Page } from '@playwright/test';
import {
  assertReflowContract,
  criarProcessoComDocumentosNaInscricao,
  garantirConcessao,
  garantirPerfil,
  runAxeWcagAA,
  unidadeDoCertame,
} from '@uniplus/shared-e2e';
import { ApiDaRetificacao, PERSONA, prepararCatalogos } from '../fixtures/retificacao-da-api';
import {
  FORMULARIO_DE_INSCRICAO,
  nomeDoTipoDeDocumento,
} from '../support/api-dos-documentos-exigidos';
import { elementosForaDaArea, sobraHorizontalDe } from '../support/anexo-de-nome-longo';
import {
  abrirRetificacao,
  analisar,
  confirmacao,
  conferirTelaDePublicacoes,
  preencherAto,
} from '../support/retificacao-na-tela';

const TIPO_RETIRADO = 'HISTORICO_ENSINO_MEDIO';
const TIPO_INCLUIDO = 'RG';
let nomeRetirado = '';
let nomeIncluido = '';
const FASE = 'Inscrição';
const nomeNaFase = () => `${nomeRetirado} — fase ${FASE}`;

function criarPublicado(): Promise<string> {
  return criarProcessoComDocumentosNaInscricao({
    nome: 'E2E retificação de documentos',
    identificador: 'e2e-retificacao-documentos',
    documentos: [
      {
        codigoDoTipo: TIPO_RETIRADO,
        faseCodigo: 'INSCRICAO',
        formularioCodigo: FORMULARIO_DE_INSCRICAO,
      },
    ],
  });
}

async function acionarPorTeclado(botao: Locator): Promise<void> {
  await expect(botao).toBeVisible();
  await expect(botao).toBeEnabled();
  await botao.focus();
  await expect(botao).toBeFocused();
  await botao.press('Enter');
}

async function abrirDocumentos(browser: Browser, processoId: string): Promise<Page> {
  const pagina = await abrirRetificacao(browser, processoId);
  await acionarPorTeclado(
    pagina.getByRole('button', { name: 'Alterar documentos exigidos', exact: true }),
  );
  await expect(pagina.getByLabel('Fase dos documentos incluídos')).toBeVisible();
  return pagina;
}

async function retirar(pagina: Page): Promise<void> {
  const botao = pagina.getByRole('button', {
    name: `Retirar ${nomeNaFase().replace(' — fase ', ' da fase ')}`,
    exact: true,
  });
  await acionarPorTeclado(botao);
  const desfazer = pagina.getByRole('button', {
    name: `Desfazer a retirada de ${nomeNaFase().replace(' — fase ', ' da fase ')}`,
    exact: true,
  });
  await expect(desfazer).toBeFocused();
  await expect(pagina.getByRole('group', { name: nomeNaFase(), exact: true })).toContainText(
    'Estado: retirado',
  );
  await conferirResumo(pagina, 'Retirado');
}

async function conferirResumo(pagina: Page, estado: string): Promise<void> {
  const resumo = pagina.locator(
    'sel-retificacao-do-processo > sel-resumo-das-exigencias-alteradas',
  );
  await expect(
    resumo.getByRole('listitem').filter({ hasText: `${estado}: ${nomeNaFase()}` }),
  ).toHaveCount(1);
}

async function incluir(pagina: Page): Promise<void> {
  const editor = pagina.locator('sel-exigencias-novas-da-retificacao');
  const fase = editor.getByLabel('Fase dos documentos incluídos');
  await expect(fase).toBeVisible();
  await expect(fase).toBeEnabled();
  await fase.focus();
  await fase.press('Home');
  await fase.press('ArrowDown');
  await expect(fase.locator('option:checked')).toHaveText('Inscrição');
  const campo = editor.getByLabel('Documento a exigir');
  await expect(campo).toBeVisible();
  await expect(campo).toBeEnabled();
  await campo.focus();
  await pagina.keyboard.type(nomeIncluido);
  const opcao = editor.getByRole('option', { name: nomeIncluido, exact: true });
  await expect(opcao).toBeVisible();
  await campo.press('ArrowDown');
  await expect(opcao).toHaveClass(/is-destacada/);
  await campo.press('Enter');
  const acrescentar = editor.getByRole('button', { name: 'Acrescentar documento', exact: true });
  await expect(acrescentar).toBeEnabled();
  await campo.press('Tab');
  await expect(acrescentar).toBeFocused();
  await acrescentar.press('Enter');
  const editar = editor.getByRole('button', { name: nomeIncluido, exact: true });
  await expect(editar).toBeFocused();
  await expect(editar).toHaveAttribute('aria-expanded', 'true');
  await preencherNorma(pagina);
  await escolherPrazoEValidade(editor);
  const incluido = pagina.getByRole('group', {
    name: `${nomeIncluido} — fase ${FASE}`,
    exact: true,
  });
  await expect(incluido).toContainText(`${nomeIncluido} — incluído`);
}

async function preencherNorma(pagina: Page): Promise<void> {
  const editor = pagina.locator('sel-exigencias-novas-da-retificacao');
  const norma = editor.getByLabel('Norma que exige o documento', { exact: true });
  await expect(norma).toBeVisible();
  await expect(norma).toBeEnabled();
  await norma.focus();
  await pagina.keyboard.type('Edital sintético de teste');
  const identificacao = editor.getByLabel('Identificação da norma', { exact: true });
  await expect(identificacao).toBeVisible();
  await expect(identificacao).toBeEnabled();
  await identificacao.focus();
  await identificacao.press('r');
  await expect(identificacao.locator('option:checked')).toHaveText('Resolvida');
}

async function escolherPrazoEValidade(editor: Locator): Promise<void> {
  for (const nome of ['Sem prazo', 'Não exige documento válido']) {
    const escolha = editor.getByRole('radio', { name: nome, exact: true });
    await expect(escolha).toBeVisible();
    await expect(escolha).toBeEnabled();
    await escolha.focus();
    await expect(escolha).toBeFocused();
    await escolha.press('Space');
    await expect(escolha).toBeChecked();
  }
}

async function conferirAcessibilidade(pagina: Page): Promise<void> {
  const resultado = await runAxeWcagAA(pagina, { include: '#exigencias-da-retificacao' });
  expect(resultado.violations).toEqual([]);
  expect(resultado.passes.some((regra) => regra.id === 'color-contrast')).toBe(true);
  await pagina.setViewportSize({ width: 320, height: 720 });
  const area = pagina.locator('sel-retificacao-do-processo');
  const sobra = await sobraHorizontalDe(area);
  const elementos = sobra > 1 ? await elementosForaDaArea(area) : [];
  expect(sobra, `Elementos fora da área: ${elementos.join(', ')}`).toBeLessThanOrEqual(1);
  await assertReflowContract(pagina);
}

async function conferirVersao(api: ApiDaRetificacao, numero: number, codigos: string[]) {
  const versao = await api.versao();
  expect(versao.documento.versao).toBe(numero);
  const documentos = versao.documento['documentosExigidos'] as {
    exigencias: {
      chave: string;
      tipoDocumentoCodigo: string;
      faseChave: string;
      prazoDeEmissao?: { escolha?: string } | null;
      validade?: { escolha?: string } | null;
    }[];
  };
  const tipos = documentos.exigencias.map((exigencia) => exigencia.tipoDocumentoCodigo);
  for (const codigo of codigos) expect(tipos).toContain(codigo);
  const faseInscricao = versao.documento.cronograma.fases.find(
    (fase) => fase.tipoFaseCodigo === 'INSCRICAO',
  ) as { chave: string } | undefined;
  const incluido = documentos.exigencias.find((item) => item.tipoDocumentoCodigo === TIPO_INCLUIDO);
  if (codigos.includes(TIPO_INCLUIDO)) {
    expect(faseInscricao?.chave).toBeTruthy();
    expect(incluido?.faseChave).toBe(faseInscricao?.chave);
    expect(incluido?.prazoDeEmissao?.escolha).toBe('SEM_PRAZO');
    expect(incluido?.validade?.escolha).toBe('NAO_EXIGE_DOCUMENTO_VALIDO');
  }
  return documentos.exigencias;
}

async function publicarAlteracoes(pagina: Page): Promise<void> {
  await preencherAto(pagina);
  await analisar(pagina);
  const dialogo = confirmacao(pagina);
  await expect(dialogo.getByRole('button', { name: 'Fechar', exact: true })).toBeFocused();
  const sobra = await sobraHorizontalDe(dialogo);
  const elementos = sobra > 1 ? await elementosForaDaArea(dialogo) : [];
  expect(sobra, `Elementos fora do diálogo: ${elementos.join(', ')}`).toBeLessThanOrEqual(1);
  await expect(dialogo.getByText(nomeNaFase(), { exact: false })).toHaveCount(1);
  await acionarPorTeclado(dialogo.getByRole('button', { name: 'Enviar retificação', exact: true }));
  await conferirTelaDePublicacoes(pagina);
}

test.describe('Documentos exigidos na retificação com a API', () => {
  test.beforeAll(async () => {
    test.setTimeout(180_000);
    await prepararCatalogos();
    const perfil = await garantirPerfil(
      'E2E retificação de documentos',
      'Acesso à retificação fictícia.',
      ['selecao:processos:configurar', 'selecao:processos:publicar'],
    );
    await garantirConcessao(PERSONA, perfil, await unidadeDoCertame());
    nomeRetirado = await nomeDoTipoDeDocumento(TIPO_RETIRADO);
    nomeIncluido = await nomeDoTipoDeDocumento(TIPO_INCLUIDO);
  });

  test('publica inclusão e retirada e depois restaura o documento retirado', async ({
    browser,
  }) => {
    test.setTimeout(900_000);
    const processoId = await criarPublicado();
    const api = new ApiDaRetificacao(processoId);
    const iniciais = await conferirVersao(api, 1, [TIPO_RETIRADO]);
    const versaoInicial = await api.versao();
    const faseInscricao = versaoInicial.documento.cronograma.fases.find(
      (fase) => fase.tipoFaseCodigo === 'INSCRICAO',
    ) as { chave: string } | undefined;
    const original = iniciais.find(
      (item) =>
        item.tipoDocumentoCodigo === TIPO_RETIRADO && item.faseChave === faseInscricao?.chave,
    );
    expect(original).toBeDefined();
    const pagina = await abrirDocumentos(browser, processoId);
    await retirar(pagina);
    await incluir(pagina);
    await conferirAcessibilidade(pagina);
    await publicarAlteracoes(pagina);
    const aposRetirada = await conferirVersao(api, 2, [TIPO_INCLUIDO]);
    expect(aposRetirada.some((item) => item.chave === original?.chave)).toBe(false);
    expect(aposRetirada.filter((item) => item.tipoDocumentoCodigo === TIPO_RETIRADO)).toHaveLength(
      iniciais.filter((item) => item.tipoDocumentoCodigo === TIPO_RETIRADO).length - 1,
    );
    await pagina.context().close();
    const segunda = await abrirDocumentos(browser, processoId);
    const restaurar = segunda.getByRole('button', {
      name: `Restaurar ${nomeNaFase().replace(' — fase ', ' da fase ')}`,
      exact: true,
    });
    await acionarPorTeclado(restaurar);
    await expect(segunda.getByText(`${nomeNaFase()} — restaurado`)).toBeVisible();
    const desfazer = segunda.getByRole('button', {
      name: `Desfazer a restauração de ${nomeNaFase().replace(' — fase ', ' da fase ')}`,
      exact: true,
    });
    await expect(desfazer).toBeFocused();
    await conferirResumo(segunda, 'Restaurado');
    await conferirAcessibilidade(segunda);
    await publicarAlteracoes(segunda);
    const restauradas = await conferirVersao(api, 3, [TIPO_RETIRADO, TIPO_INCLUIDO]);
    expect(restauradas.find((item) => item.chave === original?.chave)).toEqual(original);
    await segunda.context().close();
  });
});
