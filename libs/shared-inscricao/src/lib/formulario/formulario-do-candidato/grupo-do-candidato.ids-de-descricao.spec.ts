import { describe, expect, it } from 'vitest';
import { CenarioDoFormularioDoCandidato } from './formulario-do-candidato.testing';
import { FORMULARIO_COM_GRUPO_DA_FAMILIA } from './formularios-de-exemplo.testing';

describe('descrições do grupo do candidato', () => {
  it.each([
    { nome: 'sem problema', erros: [], erro: false },
    {
      nome: 'com problema',
      erros: [
        {
          campo: 'FAMILIA',
          mensagem: 'Resposta recusada.',
          destino: { tipo: 'grupo' as const, grupo: 'FAMILIA' },
        },
      ],
      erro: true,
    },
  ])('associa as descrições do grupo $nome', ({ erros, erro }) => {
    const cenario = CenarioDoFormularioDoCandidato.preparar();
    const tela = cenario.montar(FORMULARIO_COM_GRUPO_DA_FAMILIA, {
      inicial: { grupos: { FAMILIA: [{ id: 'um', respostas: {} }] } },
      errosDoServidor: erros,
    });
    const grupo = tela.querySelector('insc-grupo-do-candidato fieldset');
    const limites = grupo?.querySelector('[id$="-limites"]');
    expect(grupo).not.toBeNull();
    expect(limites).not.toBeNull();
    const id = limites?.id.replace(/-limites$/, '');
    expect(grupo?.getAttribute('aria-describedby')).toBe(
      erro ? `${id}-limites ${id}-erro` : `${id}-limites`,
    );
  });
});
