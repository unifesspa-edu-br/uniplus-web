import { describe, expect, it } from 'vitest';

import { corpoDoRecurso } from './corpo-do-recurso';
import {
  ACEITE,
  CLASSIFICACAO,
  FORMULARIO_DO_RECURSO,
  JUSTIFICATIVA,
  preenchimento,
} from './recurso.testing';

const DECISOES = [CLASSIFICACAO.decisao];

describe('corpoDoRecurso', () => {
  it('leva as decisões como vieram, as respostas e o aceite com a versão do termo', () => {
    const corpo = corpoDoRecurso(FORMULARIO_DO_RECURSO, preenchimento('Peço revisão.'), DECISOES);

    expect(corpo).toEqual({
      decisoes: DECISOES,
      respostas: { [JUSTIFICATIVA]: 'Peço revisão.' },
      grupos: {},
      aceites: [ACEITE],
    });
    expect(corpo.decisoes?.[0]).toBe(CLASSIFICACAO.decisao);
  });

  it('a resposta apagada não vai no corpo, nem como nula', () => {
    const semTexto = preenchimento('', { simulacao: { respostas: {} } });

    expect(corpoDoRecurso(FORMULARIO_DO_RECURSO, semTexto, DECISOES).respostas).toEqual({});
  });

  it('o termo que deixou de ser aceito sai do corpo', () => {
    const semAceite = preenchimento('Peço revisão.', { termosAceitos: [] });

    expect(corpoDoRecurso(FORMULARIO_DO_RECURSO, semAceite, DECISOES).aceites).toEqual([]);
  });

  it('leva as ocorrências dos grupos só com o identificador e as respostas', () => {
    const grupos = { PROVAS: [{ id: 'prova-1', respostas: { NOTA: 700 } }, { id: 'prova-2' }] };
    const comGrupo = preenchimento('Peço revisão.', { simulacao: { grupos } });

    expect(corpoDoRecurso(FORMULARIO_DO_RECURSO, comGrupo, DECISOES).grupos).toEqual({
      PROVAS: [
        { id: 'prova-1', respostas: { NOTA: 700 } },
        { id: 'prova-2', respostas: {} },
      ],
    });
  });
});
