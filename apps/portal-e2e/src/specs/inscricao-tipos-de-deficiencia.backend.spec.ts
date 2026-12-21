import { expect, test, type Page } from '@playwright/test';
import type { FormularioApresentadoDoProcessoDto } from '@uniplus/shared-data/selecao';
import { verificarInscricaoAnterior } from '../support/inscricao-anterior-no-processo';
import { esperarListaCarregada } from '../support/lista-carregada';
import {
  comprovante,
  enviarPeloTeclado,
  esperarComprovanteDoEnvio,
} from '../support/passos-da-inscricao';
import {
  aceitarTermos,
  conferirExigenciaDeComprovanteDeResidencia,
  conferirSemAtendimentoEspecializado,
  escolher,
  irParaSecao,
  preencherDadosDoCandidato,
  preencherEnemEEnsinoMedio,
  preencherFator,
} from '../support/preenchimento-da-inscricao';
import { HELENA, PERSONA, PROCESSO_ID, type Persona } from '../support/persona-da-inscricao';

interface TiposOferecidos {
  rotulo: string;
  opcoes: string[];
}

function tiposOferecidosPeloFormulario(
  formularios: FormularioApresentadoDoProcessoDto[],
): TiposOferecidos {
  const campo = formularios
    .flatMap((formulario) => formulario.formulario.coleta.itens)
    .find((item) => item.dadoCodigo === 'TIPO_DEFICIENCIA');
  expect(campo?.valoresSelecionaveis).toBeTruthy();
  const opcoes = (campo?.valoresSelecionaveis ?? []).map((opcao) => {
    expect(opcao.descricao).toBeTruthy();
    return opcao.descricao ?? '';
  });
  return { rotulo: campo?.apresentacao.rotulo ?? '', opcoes };
}

async function obterOpcoes(page: Page): Promise<TiposOferecidos> {
  const resposta = page.waitForResponse(
    (resposta) =>
      /\/inscricao\/formularios$/.test(resposta.url()) && resposta.request().method() === 'GET',
  );
  await page.goto(`/inscricao/${PROCESSO_ID}`);
  await expect(page.getByRole('heading', { level: 1, name: 'Inscrição' })).toBeVisible();
  const formularios = (await (await resposta).json()) as FormularioApresentadoDoProcessoDto[];
  return tiposOferecidosPeloFormulario(formularios);
}

async function prepararInscricao(page: Page, pessoa: Persona): Promise<TiposOferecidos> {
  await page.clock.install({ time: new Date('2026-12-05T12:00:00Z') });
  await verificarInscricaoAnterior(page, pessoa);
  const tipos = await obterOpcoes(page);
  await preencherDadosDoCandidato(page, pessoa, pessoa === PERSONA);
  await preencherEnemEEnsinoMedio(page);
  await preencherFator(page);
  await irParaSecao(page, 'Reserva de vagas');
  await escolher(page, 'Você é pessoa com deficiência', 'Sim');
  return tipos;
}

async function marcarOpcoesPeloTeclado(
  page: Page,
  { rotulo, opcoes }: TiposOferecidos,
): Promise<void> {
  const grupo = page.getByRole('group', { name: rotulo });
  await expect(grupo).toBeVisible();
  const pergunta = page.getByRole('radiogroup', { name: 'Você é pessoa com deficiência' });
  const sim = pergunta.getByRole('radio', { name: 'Sim', exact: true });
  await sim.focus();
  await expect(sim).toBeFocused();
  for (const opcao of opcoes) {
    const caixa = grupo.getByRole('checkbox', { name: opcao, exact: true });
    await page.keyboard.press('Tab');
    await expect(caixa).toBeFocused();
    await page.keyboard.press('Space');
    await expect(caixa).toBeChecked();
  }
}

async function desmarcarOpcoes(page: Page, { rotulo, opcoes }: TiposOferecidos): Promise<void> {
  const grupo = page.getByRole('group', { name: rotulo });
  for (const opcao of opcoes) {
    const caixa = grupo.getByRole('checkbox', { name: opcao, exact: true });
    if (await caixa.isChecked()) await grupo.getByText(opcao, { exact: true }).click();
  }
}

async function conferirOpcoesPeloTeclado(page: Page, tipos: TiposOferecidos): Promise<void> {
  const { rotulo, opcoes } = tipos;
  const grupo = page.getByRole('group', { name: rotulo });
  const caixas = grupo.getByRole('checkbox');
  expect(opcoes.length).toBeGreaterThan(0);
  expect(opcoes).not.toContain('Deficiência múltipla');
  await expect(grupo.getByRole('checkbox', { name: 'Deficiência múltipla' })).toHaveCount(0);
  await expect(caixas).toHaveCount(opcoes.length);
  await desmarcarOpcoes(page, tipos);
  await marcarOpcoesPeloTeclado(page, tipos);
  await desmarcarOpcoes(page, tipos);
}

async function conferirAmplaConcorrencia(page: Page): Promise<void> {
  const modalidades = page.locator('insc-modalidades-da-inscricao');
  await esperarListaCarregada(modalidades);
  const lista = modalidades.getByRole('list', { name: 'Modalidades em que você concorre' });
  await expect(
    lista.getByRole('listitem').filter({ hasText: /^AC — Ampla concorrência$/i }),
  ).toBeVisible();
}

async function seguirEtapasDaInscricao(page: Page): Promise<void> {
  await conferirSemAtendimentoEspecializado(page);
  await irParaSecao(page, 'Modalidades de concorrência');
  await conferirAmplaConcorrencia(page);
  await conferirExigenciaDeComprovanteDeResidencia(page, false);
  await irParaSecao(page, 'Revisão e aceite');
  await conferirAmplaConcorrencia(page);
  await aceitarTermos(page);
}

async function enviarComTipos(
  page: Page,
  pessoa: Persona,
  tipos: readonly string[],
): Promise<void> {
  const oferecidos = await prepararInscricao(page, pessoa);
  await conferirOpcoesPeloTeclado(page, oferecidos);
  const grupo = page.getByRole('group', { name: oferecidos.rotulo });
  for (const tipo of tipos) {
    await grupo.getByText(tipo, { exact: true }).click();
    await expect(grupo.getByRole('checkbox', { name: tipo, exact: true })).toBeChecked();
  }
  const concorrencia = page.getByRole('radiogroup', {
    name: /^Deseja concorrer às vagas.*deficiência/,
  });
  if (await concorrencia.isVisible()) await concorrencia.getByText('Não', { exact: true }).click();
  await seguirEtapasDaInscricao(page);
  await enviarPeloTeclado(page);
  await esperarComprovanteDoEnvio(page);
}

test('a inscrição com dois tipos confirma auditiva e visual', async ({ page }) => {
  await enviarComTipos(page, PERSONA, ['Deficiência auditiva', 'Deficiência visual']);
  await expect(comprovante(page)).toContainText('Deficiência auditiva');
  await expect(comprovante(page)).toContainText('Deficiência visual');
});

test('a inscrição com deficiência auditiva continua sendo aceita', async ({ page }) => {
  await enviarComTipos(page, HELENA, ['Deficiência auditiva']);
  await expect(comprovante(page)).toContainText('Deficiência auditiva');
  await expect(comprovante(page)).not.toContainText('Deficiência visual');
});
