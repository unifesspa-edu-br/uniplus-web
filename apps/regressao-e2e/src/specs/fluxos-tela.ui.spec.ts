import type { ComprovanteDaInscricaoDto, ReciboDaInscricaoDto } from '@uniplus/shared-data/selecao';
import { escapeRegExp, keycloakLogin } from '@uniplus/shared-e2e';
import { ErroMensagemSegura, executarComMotivoSeguro } from '../relatorio/erro-mensagem-segura';
import { expect, type Page } from '@playwright/test';
import { test } from '../config/requisicoes-seguras';
import { carregarConfiguracaoAmbiente } from '../config/ambiente';
import { verificarResultadoDoCenario } from '../cliente/assercoes-cenario';
import { PRAZO_LOGIN_MS } from '../cliente/modelo-publicacao-tela';
import { executarCenarioViaApi } from '../cliente/execucao-cenario';
import { resolverProcessoParaExecucao } from '../cliente/processo-isolado';
import { conferirCodigosDosTermos } from '../cliente/termos-da-tela';
import { carregarArquivoCenarios } from '../dados/carregar-cenarios';
import type { CenarioRegressao } from '../config/tipos';

function obterCenarioObrigatorio(id: string): CenarioRegressao {
  const encontrado = carregarArquivoCenarios().cenarios.find((c) => c.id === id);
  if (!encontrado) {
    throw new ErroMensagemSegura(`Cenário obrigatório não encontrado na massa: ${id}`);
  }
  return encontrado;
}

function exigirRecibo(
  recibo: ReciboDaInscricaoDto | undefined,
  cenarioId: string,
): ReciboDaInscricaoDto {
  if (!recibo) {
    throw new ErroMensagemSegura(
      `Envio do cenário ${cenarioId} não retornou recibo de comprovante.`,
    );
  }
  return recibo;
}

function exigirDadosDoComprovante(comprovante: ComprovanteDaInscricaoDto | null): {
  readonly numeroInscricao: string;
  readonly hashIntegridade: string;
  readonly cpfMascarado: string;
} {
  const numeroInscricao = comprovante?.inscricao?.envio.numeroInscricao;
  const hashIntegridade = comprovante?.inscricao?.envio.hashIntegridade;
  const cpfMascarado = comprovante?.candidato?.cpfMascarado;
  if (!numeroInscricao || !hashIntegridade || !cpfMascarado) {
    throw new ErroMensagemSegura(
      'Comprovante emitido não trouxe número, hash de integridade ou CPF mascarado.',
    );
  }
  return { numeroInscricao, hashIntegridade, cpfMascarado };
}

async function autenticarNoPortal(
  page: Page,
  usuario: string,
  senha: string,
  urlDestino: string,
): Promise<void> {
  await page.goto(urlDestino);
  const campoUsuario = page.locator('#username');
  const autenticado = page.getByRole('heading', { level: 1, name: /^(Inscrição|Comprovante)/i });
  const destino = new RegExp(escapeRegExp(urlDestino));
  await expect(campoUsuario.or(autenticado).first()).toBeVisible();
  const precisaLogin = await campoUsuario.isVisible();
  if (precisaLogin) {
    await keycloakLogin(page, usuario, senha, {
      expectRedirectTo: destino,
      prazoMs: PRAZO_LOGIN_MS,
    });
  }
  await expect(page).toHaveURL(destino);
}

test.describe('Regressão pela tela — Inscrição completa, lista de espera, comprovante e correção', () => {
  test.describe.configure({ mode: 'serial' });

  test('TELA-01 — PSR 2027: envia inscrição com lista de espera, confere comprovante emitido na tela e entra em correção', async ({
    page,
    request,
  }, testInfo) => {
    await executarComMotivoSeguro(testInfo, async () => {
      const config = carregarConfiguracaoAmbiente();
      const cenario = obterCenarioObrigatorio('ESP-01-PSR-DUAS-OPCOES-SEGUNDA');
      const processoId = await resolverProcessoParaExecucao(request, config, 'PSR_2027');
      const executado = await executarCenarioViaApi(request, config, cenario, testInfo);
      verificarResultadoDoCenario(cenario, executado);
      const { inscricaoId, numeroDoComprovante } = exigirRecibo(executado.envio.recibo, cenario.id);
      const dadosComprovante = exigirDadosDoComprovante(executado.comprovante);

      const urlComprovante = `${config.portalBaseUrl}/inscricao/comprovante/${inscricaoId}/${numeroDoComprovante}`;
      await autenticarNoPortal(
        page,
        config.credenciais.usuarioCandidato,
        config.credenciais.senhaCandidato,
        urlComprovante,
      );
      await expect(page.getByRole('heading', { level: 1, name: /Comprovante/i })).toBeVisible();
      await expect(page.getByText(dadosComprovante.numeroInscricao)).toBeVisible();
      await expect(page.getByText(dadosComprovante.hashIntegridade)).toBeVisible();
      await expect(
        page.getByText(dadosComprovante.cpfMascarado).filter({ visible: true }),
      ).toBeVisible();
      await expect(page.getByText(/Lista de espera/i)).toBeVisible();
      await expect(page.getByRole('button', { name: /Imprimir comprovante/i })).toBeVisible();
      if (process.env['REGRESSAO_CAPTURAR_MIDIA_SUCESSO'] === 'true') {
        await testInfo.attach('comprovante-psr-2027', {
          body: await page.screenshot({ fullPage: true }),
          contentType: 'image/png',
        });
      }

      await page.getByRole('link', { name: /Corrigir dados/i }).click();
      await expect(page).toHaveURL(new RegExp(`/inscricao/${processoId}`));
      await expect(page.getByRole('heading', { level: 1, name: /Inscrição/i })).toBeVisible();
      await expect(page.getByRole('button', { name: /Revisão e aceite/i })).toBeVisible();
    });
  });

  test('TELA-02 — Medicina 2027: abre /inscricao/:id preenchida sem lista de espera e exibe revisão com termos', async ({
    page,
    request,
  }, testInfo) => {
    await executarComMotivoSeguro(testInfo, async () => {
      const config = carregarConfiguracaoAmbiente();
      const cenario = obterCenarioObrigatorio('MOD-01-AC');
      const processoId = await resolverProcessoParaExecucao(request, config, 'MEDICINA_2027');
      const executado = await executarCenarioViaApi(request, config, cenario, testInfo);
      verificarResultadoDoCenario(cenario, executado);
      const url = `${config.portalBaseUrl}/inscricao/${processoId}`;

      await autenticarNoPortal(
        page,
        config.credenciais.usuarioCandidato,
        config.credenciais.senhaCandidato,
        url,
      );
      await expect(page.getByRole('heading', { level: 1, name: /Inscrição/i })).toBeVisible();
      // Com uma só oferta não há passo de escolha: o curso aparece escrito no topo.
      await expect(page.getByText(/^Curso: Medicina/)).toBeVisible();
      await expect(page.getByRole('button', { name: /^Curso$/i })).toHaveCount(0);
      await expect(
        page.getByRole('radiogroup', { name: /Em qual curso você quer ficar na lista de espera/i }),
      ).toHaveCount(0);
      await page.getByRole('button', { name: /Revisão e aceite/i }).click();
      await expect(page.getByRole('heading', { name: /Revisão e aceite/i })).toBeVisible();
      const termos = page.locator('article.formulario-candidato__termo:visible');
      const codigos = await termos.evaluateAll((artigos) =>
        artigos.map((artigo) => (artigo.getAttribute('data-campo') ?? '').split(':').pop() ?? ''),
      );
      conferirCodigosDosTermos(
        codigos,
        cenario.expectativa.termosEsperados ?? [],
        cenario.expectativa.termosAusentes ?? [],
      );
    });
  });
});
