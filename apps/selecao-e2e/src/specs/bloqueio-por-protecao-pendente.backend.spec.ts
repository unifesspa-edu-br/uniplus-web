import { test, expect } from '@playwright/test';
import { chamarApi, prepararAcessosDaSimulacao } from '@uniplus/shared-e2e';
import { formularioDeInscricao, gravarFormulario } from '../support/api-dos-documentos-exigidos';
import {
  abrirCronogramaDoProcesso,
  abrirHabilitacaoEBuscarTipo,
  CODIGO_DA_RECUSA_POR_PROTECAO_PENDENTE,
  exigirTipoPendente,
} from '../support/passos-da-protecao-pendente';
import { rascunhoParaConfiguracao } from '../fixtures/cenario-da-projecao';

const FORMULARIO_DA_FASE = 'HABILITACAO';

/**
 * O tipo de documento que aguarda a aprovação da proteção de dados não pode ser exigido na
 * configuração do processo (cenário "item pendente na configuração do processo"):
 * a API recusa o vínculo e a tela mostra o item indisponível, com o motivo.
 */
test.describe('Configuração do processo com item de catálogo pendente', () => {
  const sufixo = Date.now();
  const nome = `Comprovante pendente ${sufixo}`;
  let processoId: string;
  let tipoId: string;
  let faseId: string;

  test.beforeAll(async () => {
    test.setTimeout(900_000);
    await prepararAcessosDaSimulacao();
    ({ processoId, faseHabilitacaoId: faseId } = await rascunhoParaConfiguracao());
    const formulario = await gravarFormulario(
      processoId,
      FORMULARIO_DA_FASE,
      formularioDeInscricao(faseId),
    );
    expect(formulario.status).toBe(204);
    const criado = await chamarApi<string>(
      'isabella.figueiredo',
      'POST',
      '/api/configuracao/admin/tipos-documento',
      {
        corpo: {
          formatosAceitos: ['PDF'],
          tamanhoMaximoBytes: 10 * 1024 * 1024,
          codigo: `COMPROVANTE_PENDENTE_${sufixo}`,
          nome,
          categoria: 'IDENTIFICACAO',
          classificacaoProtecao: 'INTERNO',
          hipoteseLegal: 'CUMPRIMENTO_OBRIGACAO_LEGAL',
          finalidadeTratamento:
            'Conferência do bloqueio de item pendente na configuração do processo.',
        },
      },
    );
    expect(criado.status).toBe(201);
    tipoId = criado.corpo;
  });

  test('a API recusa exigir o tipo pendente', async () => {
    const resposta = await exigirTipoPendente(processoId, tipoId, faseId, FORMULARIO_DA_FASE);

    expect(resposta.status).toBe(422);
    expect(resposta.corpo.code).toBe(CODIGO_DA_RECUSA_POR_PROTECAO_PENDENTE);
  });

  test('a tela oferece o tipo pendente como indisponível, aguardando a proteção de dados', async ({
    browser,
  }) => {
    const pagina = await abrirCronogramaDoProcesso(browser, processoId);
    await expect(pagina.getByRole('heading', { name: /Passo 5/ })).toBeVisible();

    const opcao = await abrirHabilitacaoEBuscarTipo(pagina, nome);

    await expect(opcao).toBeVisible();
    await expect(opcao).toHaveAttribute('aria-disabled', 'true');
  });
});
