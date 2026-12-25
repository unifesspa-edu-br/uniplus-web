import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { garantirCadastrosDoRoteiro } from '@uniplus/shared-e2e';
import { conferirRotulosDeVagasERemanejamento, modalidadeNaApi } from '../support/modalidade-real';
import { TELAS_COM_VOCABULARIO } from '../support/telas-com-vocabulario';
import {
  acharTermoNaLista,
  criarTermoPelaTela,
  removerTermo,
  termoNaApi,
} from '../support/termo-real';
import {
  PERSONA_DA_CONFIGURACAO,
  comPagina,
  lerOpcoesDoVocabulario,
  lerVocabulario,
} from '../support/vocabularios-reais';

/**
 * Os enums de configuração pela API real: a tela oferece, em cada campo, o rótulo que o vocabulário
 * da API devolve e envia só o código. A persona é a que mantém todos os cadastros de configuração.
 * Os registros que a spec cria levam um identificador único no código ou no nome e são removidos ao
 * fim; a base pode já ter dados.
 */
const EXECUCAO = randomUUID().replaceAll('-', '').toUpperCase();

const ESPERA_DAS_OPCOES_DA_API_NA_TELA_MS = 20_000;

test.beforeAll(async () => {
  test.setTimeout(600_000);
  await garantirCadastrosDoRoteiro(PERSONA_DA_CONFIGURACAO);
});

test.describe('Opções dos enums nas telas de configuração', () => {
  for (const tela of TELAS_COM_VOCABULARIO) {
    test(`${tela.nome}: cada campo oferece os rótulos que a API devolve`, async ({ browser }) => {
      await comPagina(browser, tela.rota, async (pagina) => {
        await tela.abrirFormulario(pagina);
        for (const campo of tela.campos) {
          const vocabulario = await lerVocabulario(campo.vocabulario);
          await expect
            .poll(() => lerOpcoesDoVocabulario(campo.localizar(pagina), vocabulario, campo.ler), {
              timeout: ESPERA_DAS_OPCOES_DA_API_NA_TELA_MS,
              message: 'As opções da tela devem ser as que a API devolve',
            })
            .toEqual(vocabulario.map(({ codigo, rotulo }) => ({ valor: codigo, texto: rotulo })));
        }
      });
    });
  }
});

test.describe('Modalidade de concorrência, da tela à API', () => {
  test('mostra os rótulos da modalidade do sistema', async ({ browser }) => {
    const gravada = await modalidadeNaApi('LB_PPI');
    await comPagina(browser, `/modalidades/${gravada.id}`, async (pagina) => {
      await expect(
        pagina.getByText(gravada.naturezaLegal.rotulo, { exact: true }).first(),
      ).toBeVisible();
      await conferirRotulosDeVagasERemanejamento(pagina, gravada);
    });
  });
});

test.describe('Termo de consentimento, da tela à API', () => {
  const nome = `Termo de teste dos vocabulários ${EXECUCAO}`;

  test.afterAll(async () => {
    await removerTermo(nome);
  });

  test('cria pela tela e encontra o termo na lista e na API', async ({ browser }) => {
    await comPagina(browser, '/termos-consentimento/novo', async (pagina) => {
      await criarTermoPelaTela(pagina, nome);
      const linha = await acharTermoNaLista(pagina, nome);
      await expect(linha).toContainText(nome);
    });

    const gravado = await termoNaApi(nome);
    expect(gravado?.nome).toBe(nome);
  });
});
