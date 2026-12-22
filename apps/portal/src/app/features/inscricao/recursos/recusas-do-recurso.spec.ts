import { describe, expect, it } from 'vitest';
import { mockCausaGeral, mockProblemDetails, mockValidationError } from '@uniplus/shared-testing';

import { FORMULARIO_DO_RECURSO, JUSTIFICATIVA, TERMO } from './recurso.testing';
import { type ConteudoEnviado, recusasDoRecurso } from './recusas-do-recurso';

const FORA_DO_PRAZO = 'uniplus.selecao.recurso.fora_do_prazo';
const ENVIADO: ConteudoEnviado = {
  formulario: FORMULARIO_DO_RECURSO,
  simulacao: { respostas: {} },
  nomesDasDecisoes: ['Classificação (Resultado Final)', null],
};

function recusar(...errors: Parameters<typeof mockValidationError>[0][]) {
  const causas = errors.map((e) =>
    e?.field === undefined ? mockCausaGeral(e) : mockValidationError(e),
  );
  return recusasDoRecurso(mockProblemDetails({ status: 422, errors: causas }), ENVIADO);
}

describe('recusasDoRecurso', () => {
  it('separa todas as recusas pelo lugar em que a tela as mostra, sem perder nenhuma', () => {
    const recusas = recusar(
      { code: 'a', message: 'Você não participou.' },
      { field: 'decisoes[0]', code: 'b', message: 'Decisão não contestável.' },
      { field: JUSTIFICATIVA, code: 'c', message: 'Escreva por que você discorda.' },
      { field: TERMO.codigoNasRegras, code: 'd', message: 'Aceite o termo.' },
    );

    expect(recusas.foraDoPrazo).toBe(false);
    expect(recusas.gerais).toEqual(['Você não participou.']);
    expect(recusas.dasDecisoes).toEqual([
      'Classificação (Resultado Final): Decisão não contestável.',
    ]);
    expect(recusas.doFormulario.map((r) => [r.campo, r.mensagem])).toEqual([
      [JUSTIFICATIVA, 'Escreva por que você discorda.'],
      [TERMO.codigoNasRegras, 'Aceite o termo.'],
    ]);
  });

  it('a recusa da lista de decisões e a da decisão sem nome vão com o texto da API', () => {
    const recusas = recusar(
      { field: 'decisoes', code: 'a', message: 'Informe ao menos uma decisão.' },
      { field: 'decisoes[1]', code: 'b', message: 'Informe cada decisão uma só vez.' },
    );

    expect(recusas.dasDecisoes).toEqual([
      'Informe ao menos uma decisão.',
      'Informe cada decisão uma só vez.',
    ]);
  });

  it('o campo que o formulário não tem vira recusa geral', () => {
    const recusas = recusar({ field: 'DESCONHECIDO', code: 'a', message: 'Campo recusado.' });

    expect(recusas.doFormulario).toEqual([]);
    expect(recusas.gerais).toEqual(['Campo recusado.']);
  });

  it('a recusa única sem campo vem da raiz do problema', () => {
    const problema = mockProblemDetails({
      status: 422,
      code: 'x',
      detail: 'Só recorre quem participou.',
    });

    expect(recusasDoRecurso(problema, ENVIADO).gerais).toEqual(['Só recorre quem participou.']);
  });

  it('reconhece o fim do prazo só na raiz, sem repeti-lo como recusa geral', () => {
    const recusas = recusasDoRecurso(
      mockProblemDetails({ status: 422, code: FORA_DO_PRAZO }),
      ENVIADO,
    );

    expect(recusas).toMatchObject({ foraDoPrazo: true, gerais: [], emTexto: [] });
  });

  it('reconhece o fim do prazo entre outras recusas e as mantém, com o nome do que foi recusado', () => {
    const recusas = recusar(
      { code: FORA_DO_PRAZO, message: 'Depois do fim do prazo, o recurso não é aceito.' },
      { field: 'decisoes[0]', code: 'b', message: 'Decisão não contestável.' },
      { field: JUSTIFICATIVA, code: 'c', message: 'Escreva por que você discorda.' },
    );

    expect(recusas.foraDoPrazo).toBe(true);
    expect(recusas.emTexto).toEqual([
      'Classificação (Resultado Final): Decisão não contestável.',
      'Justificativa: Escreva por que você discorda.',
    ]);
  });
});
