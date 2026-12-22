import { expect, test } from '@playwright/test';
import { problema } from '../support/escritas-retidas';
import { mockConfiguracaoRuntimeConfig } from '../support/runtime-config';
import {
  PRIMEIRA_TURMA,
  SEGUNDA_TURMA,
  abrirTurmas,
  anuncio,
  avisos,
  confirmacao,
  confirmarRemocao,
  expectSemViolacoes,
  formulario,
  linha,
  nova,
  preencherTurma,
  remover,
  titulo,
} from '../support/turmas-de-ingresso';

/**
 * Recusas da API nas turmas de ingresso: as causas juntas, cada uma no campo e todas no resumo, e a
 * turma que outra pessoa já removeu. API mockada por `page.route`; autenticação real pelo projeto
 * `fluxo-chromium`.
 */

const PREFIXO = 'uniplus.configuracao.turma_de_ingresso.';

const causa = (field: string, codigo: string, message: string) => ({
  field,
  code: `${PREFIXO}${codigo}`,
  message,
});

const SOMA = causa(
  'totalDeVagas',
  'vagas_do_ano_acima_das_autorizadas',
  'A soma das turmas de 2027 passa das vagas anuais autorizadas',
);
const NUMERO = causa('numero', 'numero_ja_em_uso_no_ano', 'Já existe uma turma 1 em 2027');
const NOME = causa('nome', 'nome_ja_em_uso_no_periodo', 'Este nome já é usado no período');

const RECUSAS_JUNTAS = {
  status: 422,
  corpo: problema(422, SOMA.code, SOMA.message, [SOMA, NUMERO, NOME]),
};

const NAO_ENCONTRADA = `${PREFIXO}nao_encontrada`;
const JA_REMOVIDA = {
  status: 422,
  corpo: problema(422, NAO_ENCONTRADA, 'Turma não encontrada', [
    { code: NAO_ENCONTRADA, message: 'Turma não encontrada' },
  ]),
  listaMudou: true,
};

test.describe('Turmas de ingresso — recusas', () => {
  test.beforeEach(async ({ page }) => {
    await mockConfiguracaoRuntimeConfig(page);
  });

  test('soma, número e nome recusados aparecem juntos nos campos e no resumo', async ({ page }) => {
    await abrirTurmas(page, { turmas: [PRIMEIRA_TURMA], recusas: [RECUSAS_JUNTAS] });
    await nova(page).click();
    const drawer = formulario(page);
    await preencherTurma(drawer, { ...SEGUNDA_TURMA, totalDeVagas: 100 });
    await drawer.getByRole('button', { name: 'Cadastrar turma' }).click();

    const resumo = drawer.getByRole('alert').filter({ hasText: 'Não foi possível salvar' });
    for (const [rotulo, { message }] of [
      ['Número da turma', NUMERO],
      ['Total de vagas', SOMA],
      ['Nome', NOME],
    ] as const) {
      const campo = drawer.getByRole('textbox', { name: rotulo });
      await expect(campo).toHaveAttribute('aria-invalid', 'true');
      await expect(campo).toHaveAccessibleDescription(new RegExp(message));
      await expect(resumo).toContainText(message);
    }
    await expect(drawer.getByRole('textbox', { name: 'Número da turma' })).toBeFocused();
    await expectSemViolacoes(page);
  });

  test('a turma que outra pessoa removeu é avisada pelo nome e sai da lista', async ({ page }) => {
    await abrirTurmas(page, { recusas: [JA_REMOVIDA] });
    await remover(page, 1).click();
    await confirmarRemocao(page).click();

    const desfecho = 'A turma 1 de 2027 já não existia nesta oferta';
    await expect(confirmacao(page)).toBeHidden();
    await expect(avisos(page)).toContainText(desfecho);
    await expect(anuncio(page, `${desfecho}.`)).toHaveCount(1);
    await expect(linha(page, 1)).toHaveCount(0);
    await expect(linha(page, 2)).toBeVisible();
    await expect(titulo(page)).toBeFocused();
  });
});
