import type { CausaDeCampo } from '@uniplus/shared-core/http';
import { describe, expect, it } from 'vitest';

import { recusasDaFormula as recusasComAClassificacao } from './recusas-da-formula';

const FORA_DO_QUADRO = 'uniplus.selecao.processo_seletivo.desempate_area_enem_fora_do_quadro';
const SEM_QUADRO = 'uniplus.selecao.processo_seletivo.desempate_area_enem_sem_quadro';

const COM_RESOLUCAO = { regraCalculoCodigo: 'FORMULA_MEDIA_PONDERADA', baseadoEmEnem: true };
const SEM_RESOLUCAO = { ...COM_RESOLUCAO, baseadoEmEnem: false };

/** As recusas com a resolução na tela, como na classificação do ENEM pela média ponderada. */
function recusasDaFormula(erros: readonly CausaDeCampo[]) {
  return recusasComAClassificacao(erros, COM_RESOLUCAO);
}

function causa(field: string, code: string, message: string): CausaDeCampo {
  return { field, code, message };
}

describe('recusasDaFormula', () => {
  it('sem causa no campo da resolução, ela não é julgada', () => {
    const recusas = recusasDaFormula([causa('casasArredondamento', 'a', 'Das casas.')]);

    expect(recusas.daResolucao).toEqual({ julgada: false });
  });

  it('com só causas de desempate no campo da resolução, ela é julgada sem recusa', () => {
    const recusas = recusasDaFormula([
      causa('resolucaoPesoAreaEnem', FORA_DO_QUADRO, 'Do critério.'),
    ]);

    expect(recusas.daResolucao).toEqual({ julgada: true, recusa: null });
  });

  it('com causas da resolução que não são de desempate, guarda todas, como vieram', () => {
    const recusas = recusasDaFormula([
      causa('resolucaoPesoAreaEnem', FORA_DO_QUADRO, 'Do critério.'),
      causa('resolucaoPesoAreaEnem', 'outra', 'a primeira da resolução'),
      causa('resolucaoPesoAreaEnem', 'outra', 'A segunda.'),
    ]);

    expect(recusas.daResolucao).toEqual({
      julgada: true,
      recusa: 'a primeira da resolução A segunda.',
    });
  });

  it.each(['baseadoEmEnem', 'resolucaoPesoAreaEnem', '$.ResolucaoPesoAreaEnem'])(
    'reconhece o desempate pelo código no campo %s, onde a tela mostra essa recusa',
    (campo) => {
      const recusas = recusasDaFormula([causa(campo, SEM_QUADRO, 'Mensagem do critério.')]);

      expect(recusas.peloDesempate).toBe('Mensagem do critério.');
    },
  );

  it.each(['regraCalculoCodigo', 'qualquerOutro'])(
    'o código do desempate no campo %s não faz a causa ir à recusa pelo desempate',
    (campo) => {
      const recusas = recusasDaFormula([causa(campo, SEM_QUADRO, 'Mensagem do critério.')]);

      expect(recusas.peloDesempate).toBeNull();
    },
  );

  it('junta as mensagens distintas de dois critérios, uma vez cada', () => {
    const recusas = recusasDaFormula([
      causa('baseadoEmEnem', SEM_QUADRO, 'Critério da ordem 1.'),
      causa('baseadoEmEnem', SEM_QUADRO, 'Critério da ordem 2.'),
      causa('resolucaoPesoAreaEnem', FORA_DO_QUADRO, 'Critério da ordem 1.'),
    ]);

    expect(recusas.peloDesempate).toBe('Critério da ordem 1. Critério da ordem 2.');
  });

  it('sem código de desempate, a recusa pelo desempate não vem', () => {
    const recusas = recusasDaFormula([causa('resolucaoPesoAreaEnem', 'outra', 'Da resolução.')]);

    expect(recusas.peloDesempate).toBeNull();
  });

  it('a escala é a mensagem da causa do campo; sem causa dela, não vem', () => {
    expect(recusasDaFormula([causa('escalaNotaFinal', 'a', 'Da escala.')]).daEscala).toBe(
      'Da escala.',
    );
    expect(recusasDaFormula([]).daEscala).toBeNull();
  });

  it('a causa com o código do desempate no campo da escala fica na escala, junto da própria dela', () => {
    const recusas = recusasDaFormula([
      causa('escalaNotaFinal', SEM_QUADRO, 'Do critério.'),
      causa('escalaNotaFinal', 'a', 'Da escala.'),
    ]);

    expect(recusas.daEscala).toBe('Do critério. Da escala.');
    expect(recusas.peloDesempate).toBeNull();
  });

  it('com a resolução fora da tela, a causa dela com o código do desempate não vai à recusa pelo desempate', () => {
    const erros = [
      causa('resolucaoPesoAreaEnem', SEM_QUADRO, 'Na resolução.'),
      causa('baseadoEmEnem', SEM_QUADRO, 'Na escolha do ENEM.'),
    ];

    expect(recusasComAClassificacao(erros, SEM_RESOLUCAO).peloDesempate).toBe(
      'Na escolha do ENEM.',
    );
  });
});
