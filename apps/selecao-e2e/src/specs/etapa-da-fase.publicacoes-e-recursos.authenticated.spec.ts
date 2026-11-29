import { expect, test, type Locator, type Page } from '@playwright/test';
import { mockPermissoesEfetivas } from '@uniplus/shared-e2e';
import { PERMISSOES_DO_LEANDRO } from '../support/permissoes';
import {
  abrirBloco,
  abrirFaseDeHabilitacao,
  acrescentarEtapa,
  blocoDaEtapa,
} from '../support/passos-da-etapa-da-fase';

test.beforeEach(async ({ page }) => {
  await mockPermissoesEfetivas(page, PERMISSOES_DO_LEANDRO);
});

/**
 * Marca a opção `opcao` do grupo de escolha de legenda `legenda`, pelo nome que a pessoa lê. O
 * controle nativo é coberto pela anatomia do design system: quem recebe o clique é o rótulo.
 */
async function escolher(recursos: Locator, legenda: string, opcao: string): Promise<void> {
  const grupo = recursos.getByRole('radiogroup', { name: legenda });
  await grupo.getByText(opcao, { exact: true }).click();
}

/** O valor e a unidade do prazo que o grupo de legenda `legenda` reúne, na posição dada. */
function prazo(recursos: Locator, legenda: string, posicao = 0) {
  const grupo = recursos.getByRole('group', { name: legenda }).nth(posicao);
  return {
    valor: grupo.getByLabel('Valor', { exact: true }),
    unidade: grupo.getByLabel('Unidade', { exact: true }),
  };
}

/** As escolhas do recurso, cada uma pela legenda do grupo e pelo nome da opção. */
const ESCOLHAS_DO_RECURSO = [
  ['Efeito suspensivo na 1ª instância', 'Sem efeito suspensivo'],
  ['Quem pode recorrer', 'Todos os que participaram do ato'],
  ['Guarda da vaga em disputa', 'Guarda a vaga até o resultado definitivo'],
] as const;

/** Acrescenta uma etapa com um recurso novo e devolve o bloco dos recursos dela. */
async function acrescentarRecurso(page: Page): Promise<Locator> {
  await acrescentarEtapa(page);
  await abrirBloco(page, 'Recursos que esta etapa admite');
  const recursos = blocoDaEtapa(page, 'Recursos que esta etapa admite');
  await recursos.getByRole('button', { name: 'Acrescentar recurso' }).click();
  return recursos;
}

/** Marca que o recurso admite instância superior e preenche o prazo da 2ª: 48 horas. */
async function declararASegundaInstancia(recursos: Locator): Promise<void> {
  await escolher(recursos, 'Admite instância superior?', 'Sim');
  const segunda = prazo(recursos, 'Prazo para recorrer em 2ª instância');
  await segunda.valor.fill('48');
  await segunda.unidade.selectOption('HORAS');
}

/**
 * O que a reformulação do eixo fase → etapa habilita, exercitado de ponta a ponta na
 * tela: qualquer fase se subdivide em etapas, e cada etapa declara o que publica e que
 * recursos admite.
 *
 * O CI do frontend sobe Keycloak, mas não a API: os catálogos são materializados por
 * rota, e o `PUT /etapas` é interceptado para conferir o comando que a tela monta — que
 * é o contrato de verdade entre as duas pontas.
 */

test.describe('Etapa da fase — o que ela publica e que recurso admite', () => {
  test.beforeEach(async ({ page }) => {
    await abrirFaseDeHabilitacao(page);
  });

  /** Só ato que o catálogo marca como resultado recebe papel no recurso. */
  test('a etapa declara o que publica, com papel', async ({ page }) => {
    await acrescentarEtapa(page);

    await abrirBloco(page, 'O que esta etapa publica');
    const bloco = blocoDaEtapa(page, 'O que esta etapa publica');
    await bloco.getByRole('button', { name: 'Acrescentar publicação' }).click();
    await bloco.getByLabel('Ato').selectOption('RESULTADO_PRELIMINAR');
    await bloco.getByLabel('Papel').selectOption('PRELIMINAR');

    await expect(bloco.getByLabel('Ato')).toHaveValue('RESULTADO_PRELIMINAR');
    await expect(bloco.getByLabel('Papel')).toHaveValue('PRELIMINAR');
  });

  /**
   * O caso que uma regra por fase tornava inexprimível: a mesma etapa abre dois recursos,
   * com prazos e relógios distintos — uma contra o que ela publica, outra contra a
   * decisão individual que alcança cada candidato.
   */
  test('a etapa abre dois recursos com prazos distintos', async ({ page }) => {
    await acrescentarEtapa(page);

    // Duas publicações preliminares: é contra cada uma que um recurso corre.
    await abrirBloco(page, 'O que esta etapa publica');
    const publica = blocoDaEtapa(page, 'O que esta etapa publica');
    await publica.getByRole('button', { name: 'Acrescentar publicação' }).click();
    await publica.getByLabel('Ato').nth(0).selectOption('RESULTADO_PRELIMINAR');
    await publica.getByLabel('Papel').nth(0).selectOption('PRELIMINAR');
    await publica.getByRole('button', { name: 'Acrescentar publicação' }).click();
    await publica.getByLabel('Ato').nth(1).selectOption('RESULTADO_FINAL');
    await publica.getByLabel('Papel').nth(1).selectOption('PRELIMINAR');

    await abrirBloco(page, 'Recursos que esta etapa admite');
    const recursos = blocoDaEtapa(page, 'Recursos que esta etapa admite');
    await recursos.getByRole('button', { name: 'Acrescentar recurso' }).click();
    await prazo(recursos, 'Prazo de interposição', 0).valor.fill('24');
    await prazo(recursos, 'Prazo de interposição', 0).unidade.selectOption('HORAS');

    await recursos.getByRole('button', { name: 'Acrescentar recurso' }).click();
    await recursos.getByLabel('Contra qual publicação').nth(1).selectOption('RESULTADO_FINAL');
    await prazo(recursos, 'Prazo de interposição', 1).valor.fill('2');
    await prazo(recursos, 'Prazo de interposição', 1).unidade.selectOption('DIAS_UTEIS');

    await expect(prazo(recursos, 'Prazo de interposição', 0).valor).toHaveValue('24');
    await expect(prazo(recursos, 'Prazo de interposição', 0).unidade).toHaveValue('HORAS');
    await expect(recursos.getByLabel('Contra qual publicação').nth(0)).toHaveValue(
      'RESULTADO_PRELIMINAR',
    );
    await expect(prazo(recursos, 'Prazo de interposição', 1).valor).toHaveValue('2');
    await expect(prazo(recursos, 'Prazo de interposição', 1).unidade).toHaveValue('DIAS_UTEIS');
    await expect(recursos.getByLabel('Contra qual publicação').nth(1)).toHaveValue(
      'RESULTADO_FINAL',
    );
  });

  /**
   * Os parâmetros do recurso da etapa: o servidor os guarda em colunas próprias e os devolve na
   * leitura, mas a tela não tinha onde declará-los e o comando saía em branco: bastava mexer
   * numa data do cronograma para o que estivesse gravado desaparecer. O prazo da 2ª instância só
   * existe quando o recurso admite instância superior.
   */
  test('as escolhas do recurso continuam marcadas depois de declarar a instância superior', async ({
    page,
  }) => {
    const recursos = await acrescentarRecurso(page);
    for (const [legenda, opcao] of ESCOLHAS_DO_RECURSO) await escolher(recursos, legenda, opcao);

    await declararASegundaInstancia(recursos);

    for (const [, opcao] of ESCOLHAS_DO_RECURSO) {
      await expect(recursos.getByRole('radio', { name: opcao })).toBeChecked();
    }
  });

  test('o prazo da 2ª instância só aparece quando o recurso admite instância superior', async ({
    page,
  }) => {
    const recursos = await acrescentarRecurso(page);
    const segunda = prazo(recursos, 'Prazo para recorrer em 2ª instância');
    await expect(segunda.valor).toHaveCount(0);

    await declararASegundaInstancia(recursos);

    await expect(segunda.valor).toHaveValue('48');
    await expect(segunda.unidade).toHaveValue('HORAS');
  });

  /** Com instância superior a vaga fica sempre guardada: "não guarda" deixa de ser oferecida. */
  test('com instância superior, a guarda da vaga não oferece "não guarda"', async ({ page }) => {
    await acrescentarEtapa(page);
    await abrirBloco(page, 'Recursos que esta etapa admite');
    const recursos = blocoDaEtapa(page, 'Recursos que esta etapa admite');
    await recursos.getByRole('button', { name: 'Acrescentar recurso' }).click();

    await expect(recursos.getByRole('radio', { name: 'Não guarda a vaga' })).toHaveCount(1);

    await escolher(recursos, 'Admite instância superior?', 'Sim');

    await expect(recursos.getByRole('radio', { name: 'Não guarda a vaga' })).toHaveCount(0);
  });

  /** O que a mudança desfaz por conta própria é anunciado, e nada volta sozinho ao desfazer. */
  test('marcar Não retira o prazo da 2ª instância e avisa', async ({ page }) => {
    await acrescentarEtapa(page);
    await abrirBloco(page, 'Recursos que esta etapa admite');
    const recursos = blocoDaEtapa(page, 'Recursos que esta etapa admite');
    await recursos.getByRole('button', { name: 'Acrescentar recurso' }).click();
    await escolher(recursos, 'Admite instância superior?', 'Sim');
    await prazo(recursos, 'Prazo para recorrer em 2ª instância').valor.fill('48');
    await prazo(recursos, 'Prazo para recorrer em 2ª instância').unidade.selectOption('HORAS');

    await escolher(recursos, 'Admite instância superior?', 'Não');

    await expect(
      recursos.getByRole('group', { name: 'Prazo para recorrer em 2ª instância' }),
    ).toHaveCount(0);
    await expect(recursos.getByRole('status')).toContainText(
      'O prazo da 2ª instância foi retirado porque o recurso não admite instância superior.',
    );
    await escolher(recursos, 'Admite instância superior?', 'Sim');
    await expect(prazo(recursos, 'Prazo para recorrer em 2ª instância').valor).toHaveValue('');
  });

  /** O prazo corre sempre da publicação do resultado preliminar, igual para todos. */
  test('o recurso não pergunta de onde o prazo corre e aponta o resultado preliminar', async ({
    page,
  }) => {
    await acrescentarEtapa(page);
    await abrirBloco(page, 'O que esta etapa publica');
    const publica = blocoDaEtapa(page, 'O que esta etapa publica');
    await publica.getByRole('button', { name: 'Acrescentar publicação' }).click();
    await publica.getByLabel('Ato').selectOption('RESULTADO_PRELIMINAR');
    await publica.getByLabel('Papel').selectOption('PRELIMINAR');

    await abrirBloco(page, 'Recursos que esta etapa admite');
    const recursos = blocoDaEtapa(page, 'Recursos que esta etapa admite');
    await recursos.getByRole('button', { name: 'Acrescentar recurso' }).click();

    await expect(recursos.getByLabel('O prazo corre de')).toHaveCount(0);
    await expect(recursos.getByText('Ciência do candidato')).toHaveCount(0);
    await expect(recursos.getByLabel('Contra qual publicação')).toHaveValue('RESULTADO_PRELIMINAR');
  });
});
