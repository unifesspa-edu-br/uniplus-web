import { describe, expect, it } from 'vitest';

import type { SimulacaoDoFormulario } from './interpretador/regras-do-formulario';
import { chaveDoLugar, comRespostaNoLugar, respostaNoLugar } from './lugar-da-resposta';

const PROPRIA = { dado: 'RENDA' };
const DO_SEGUNDO = { dado: 'RENDA', ocorrencia: { grupo: 'FAMILIA', id: 'membro-2' } };
const PREENCHIMENTO: SimulacaoDoFormulario = {
  respostas: { RENDA: 100, NOME: 'Fulana' },
  grupos: {
    FAMILIA: [
      { id: 'membro-1', respostas: { RENDA: 200 } },
      { id: 'membro-2', respostas: { RENDA: 300, PROFISSAO: 'Docente' } },
    ],
  },
};

describe('lugar da resposta', () => {
  it('nomeia a resposta como o servidor, com o grupo e a ocorrência quando ela é de uma', () => {
    expect([chaveDoLugar(PROPRIA), chaveDoLugar(DO_SEGUNDO)]).toEqual([
      'RENDA',
      'FAMILIA.membro-2.RENDA',
    ]);
  });

  it('lê a resposta própria e a da ocorrência pedida', () => {
    expect(respostaNoLugar(PREENCHIMENTO, PROPRIA)).toBe(100);
    expect(respostaNoLugar(PREENCHIMENTO, DO_SEGUNDO)).toBe(300);
    expect(respostaNoLugar({}, DO_SEGUNDO)).toBeUndefined();
  });

  it('troca só a resposta da ocorrência pedida', () => {
    expect(comRespostaNoLugar(PREENCHIMENTO, DO_SEGUNDO, 350)).toEqual({
      respostas: { RENDA: 100, NOME: 'Fulana' },
      grupos: {
        FAMILIA: [
          { id: 'membro-1', respostas: { RENDA: 200 } },
          { id: 'membro-2', respostas: { RENDA: 350, PROFISSAO: 'Docente' } },
        ],
      },
    });
  });

  it('sem valor, retira a resposta e conserva as outras', () => {
    const { respostas, grupos } = comRespostaNoLugar(PREENCHIMENTO, PROPRIA, undefined);

    expect(respostas).toEqual({ NOME: 'Fulana' });
    expect(grupos).toEqual(PREENCHIMENTO.grupos);
  });

  it('não cria a ocorrência que não existe', () => {
    const outra = { dado: 'RENDA', ocorrencia: { grupo: 'FAMILIA', id: 'membro-9' } };

    expect(comRespostaNoLugar(PREENCHIMENTO, outra, 1)).toEqual(PREENCHIMENTO);
  });
});
