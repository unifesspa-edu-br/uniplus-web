import { expect, test, type Page } from '@playwright/test';
import {
  entrarComoPersona,
  garantirConcessao,
  garantirPerfil,
  PRAZO_DA_RESPOSTA_DA_API_REAL_MS,
} from '@uniplus/shared-e2e';
import {
  criarProcessoComResultadoPrevisto,
  unidadeDaFaseDeResultado,
} from '../fixtures/ciclo-novo-da-api';
import { prepararCatalogos } from '../fixtures/retificacao-da-api';
import { arquivoPdf, conferirArquivosVerificados } from '../support/envio-de-arquivos-na-tela';
import { marcarOpcao } from '../support/opcoes-do-design-system';

/**
 * Quem só tem a permissão de publicar os documentos na unidade da fase publica e abre o documento
 * do item dela, sem a permissão de publicar o processo.
 *
 * Roda com `E2E_BACKEND_REAL=1`, a stack da uniplus-api no ar e `E2E_ROTEIRO_DO_PROCESSO` com o
 * caminho de `scripts/roteiro-processo-teste-inscricao.sh` da API.
 */
const APP = process.env['BASE_URL'] ?? 'http://localhost:4200';
const SO_NA_FASE = 'paulo.rodrigues';
const DOCUMENTO = 'resultado-preliminar-ficticio.pdf';

const caminhoDe = (url: string) => new URL(url).pathname;

/** Os pedidos de arquivo que a tela fez à API, para conferir por qual rota foram. */
function anotarPedidosDeArquivo(pagina: Page): string[] {
  const caminhos: string[] = [];
  pagina.on('request', (pedido) => {
    const caminho = caminhoDe(pedido.url());
    // O endereço do armazenamento também traz o nome da pasta: só contam os pedidos à API.
    if (caminho.includes('/processos-seletivos/') && caminho.includes('/documentos-a-publicar'))
      caminhos.push(caminho);
  });
  return caminhos;
}

async function publicarOPreliminar(pagina: Page): Promise<void> {
  await pagina
    .getByRole('button', { name: /^Publicar Resultado/ })
    .first()
    .click();
  await pagina.locator('#pub-assinante').fill('Pró-reitoria de Ensino');
  await pagina.locator('#pub-principal').setInputFiles(arquivoPdf(DOCUMENTO));
  await conferirArquivosVerificados(pagina, 'Documento principal', 1);
  await marcarOpcao(pagina, pagina.locator('#pub-politica'));
  await pagina.locator('button[form="pub-form"]').click();
  await pagina.locator('dialog[open] [data-testid="confirm-dialog-confirm"]').click();
  await expect(pagina.locator('#pub-form')).toBeHidden();
}

async function abrirODocumentoPublicado(pagina: Page): Promise<number> {
  const acesso = pagina.waitForResponse((r) => caminhoDe(r.url()).endsWith('/acesso'));
  await pagina
    .getByRole('button', { name: new RegExp(DOCUMENTO) })
    .first()
    .click();
  return (await acesso).status();
}

test.describe('Publicações pela unidade da fase, com a API', () => {
  let processoId = '';

  test.beforeAll(async () => {
    test.setTimeout(900_000);
    await prepararCatalogos();
    processoId = await criarProcessoComResultadoPrevisto();
    const perfil = await garantirPerfil(
      'E2E publicação pela fase',
      'Publica os documentos das fases da unidade.',
      ['selecao:documentos-da-fase:publicar'],
    );
    await garantirConcessao(SO_NA_FASE, perfil, await unidadeDaFaseDeResultado(processoId));
  });

  test('publica o resultado da fase e abre o documento pela rota da fase', async ({ browser }) => {
    test.setTimeout(900_000);
    const rota = `/processo-seletivo/${processoId}/publicacoes`;
    const pagina = await entrarComoPersona(browser, APP, SO_NA_FASE, rota);
    pagina.setDefaultTimeout(PRAZO_DA_RESPOSTA_DA_API_REAL_MS);
    const caminhos = anotarPedidosDeArquivo(pagina);
    // O item previsto na tela diz que a página carregou: só então a falta do botão vale.
    await expect(pagina.getByRole('button', { name: /^Publicar Resultado/ }).first()).toBeVisible();
    await expect(pagina.getByRole('button', { name: 'Publicar documento' })).toHaveCount(0);

    await publicarOPreliminar(pagina);
    const situacao = await abrirODocumentoPublicado(pagina);

    expect(situacao).toBe(200);
    expect(caminhos.length).toBeGreaterThan(0);
    expect(caminhos.filter((caminho) => !caminho.includes('/fases/'))).toEqual([]);
  });
});
