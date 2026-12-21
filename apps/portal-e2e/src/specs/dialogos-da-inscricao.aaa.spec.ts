import { expect, test, type Locator, type Page } from '@playwright/test';
import { SENHA_DAS_PERSONAS } from '@uniplus/shared-e2e';
import {
  inscricaoCanceladaComMotivo,
  inscricaoParaCancelar,
  inscricaoParaDescartar,
  simularAcaoDaInscricao,
  type AcaoSimulada,
} from '../support/acoes-da-inscricao-simuladas';
import {
  conferirAcessibilidadeDuranteOEnvio,
  abrirDialogo,
  confirmarCancelamento,
  confirmarDescarte,
  conferirCancelamento,
  conferirDescarte,
  conferirEnvioEmCurso,
  conferirMotivo,
  MOTIVO,
} from '../support/conferencias-do-dialogo-da-inscricao';
import { entrarNaListaDeInscricoes } from '../support/entrada-na-lista-de-inscricoes';
import { resetPasswords } from '../support/keycloak-login';
import {
  instalarPreferencia,
  preferenciaDoProjeto,
  type PreferenciaDaMatriz,
} from '../support/preferencia-de-acessibilidade';

const USUARIO = 'yasmin.assuncao';
const CANCELAR = 'Cancelar inscrição';
const DESCARTAR = 'Descartar rascunho';
const FRASE_CANCELAR = 'Aguarde o cancelamento da inscrição terminar.';
const FRASE_DESCARTAR = 'Aguarde o descarte do rascunho terminar.';

function motivoRecebido(corpo: unknown): string | null {
  if (typeof corpo !== 'object' || corpo === null || !('motivo' in corpo)) return null;
  return typeof corpo.motivo === 'string' ? corpo.motivo : null;
}

test.describe('Diálogos da inscrição @aaa', () => {
  let preferencia: PreferenciaDaMatriz;
  let acao: AcaoSimulada;
  test.beforeAll(async () => {
    await resetPasswords([{ username: USUARIO, password: SENHA_DAS_PERSONAS }]);
  });
  test.afterEach(() => {
    acao?.liberar();
  });

  test.describe('Cancelar inscrição', () => {
    test.beforeEach(async ({ page }, testInfo) => {
      preferencia = preferenciaDoProjeto(testInfo.project.name);
      await instalarPreferencia(page, preferencia);
      acao = await simularAcaoDaInscricao(page, {
        acao: 'cancelar',
        antes: inscricaoParaCancelar(),
        depois: (corpo) => [inscricaoCanceladaComMotivo(motivoRecebido(corpo))],
      });
      await entrarNaListaDeInscricoes(page, USUARIO, preferencia);
    });
    async function iniciar(page: Page): Promise<Locator> {
      const dialogo = await abrirDialogo(page, CANCELAR);
      await confirmarCancelamento(dialogo);
      await expect.poll(() => acao.pedidosRecebidos()).toBe(1);
      return dialogo;
    }
    test('mantém o diálogo durante o cancelamento', async ({ page }) => {
      const dialogo = await iniciar(page);
      await expect(dialogo).toBeVisible();
      await conferirEnvioEmCurso(page, dialogo, CANCELAR, FRASE_CANCELAR);
      await conferirMotivo(dialogo);
    });
    test('apresenta a inscrição cancelada', async ({ page }) => {
      const dialogo = await iniciar(page);
      acao.liberar();
      await conferirCancelamento(page, dialogo);
      expect(acao.pedidoRecebido()).toEqual({ metodo: 'POST', corpo: { motivo: MOTIVO } });
      expect(acao.recusas()).toEqual([]);
    });
    test('mantém a acessibilidade durante o cancelamento', async ({ page }) => {
      const dialogo = await iniciar(page);
      await expect(dialogo).toBeVisible();
      await conferirAcessibilidadeDuranteOEnvio(page, preferencia);
    });
  });

  test.describe('Descartar rascunho', () => {
    test.beforeEach(async ({ page }, testInfo) => {
      preferencia = preferenciaDoProjeto(testInfo.project.name);
      await instalarPreferencia(page, preferencia);
      acao = await simularAcaoDaInscricao(page, {
        acao: 'descartar',
        antes: inscricaoParaDescartar(),
        depois: () => [],
      });
      await entrarNaListaDeInscricoes(page, USUARIO, preferencia);
    });
    async function iniciar(page: Page): Promise<Locator> {
      const dialogo = await abrirDialogo(page, DESCARTAR);
      await confirmarDescarte(dialogo);
      await expect.poll(() => acao.pedidosRecebidos()).toBe(1);
      return dialogo;
    }
    test('mantém o diálogo durante o descarte', async ({ page }) => {
      const dialogo = await iniciar(page);
      await expect(dialogo).toBeVisible();
      await conferirEnvioEmCurso(page, dialogo, DESCARTAR, FRASE_DESCARTAR);
    });
    test('apresenta a lista sem o rascunho', async ({ page }) => {
      const dialogo = await iniciar(page);
      acao.liberar();
      await conferirDescarte(page, dialogo);
      expect(acao.pedidoRecebido()).toEqual({ metodo: 'DELETE', corpo: null });
      expect(acao.recusas()).toEqual([]);
    });
    test('mantém a acessibilidade durante o descarte', async ({ page }) => {
      const dialogo = await iniciar(page);
      await expect(dialogo).toBeVisible();
      await conferirAcessibilidadeDuranteOEnvio(page, preferencia);
    });
  });
});
