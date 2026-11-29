import { describe, expect, it } from 'vitest';
import type { ProblemDetails } from '@uniplus/shared-core/http';
import { recusasDoControle } from '../../../shared/formulario';
import { CampoDoMotivo } from './campo-do-motivo';

const CAUSA_GERAL = { code: 'bloqueada', message: 'A versão está bloqueada.' };

function problema(errors: ProblemDetails['errors']): ProblemDetails {
  return {
    type: 'x',
    title: 'Dados inválidos',
    status: 422,
    code: 'validacao',
    traceId: '',
    errors,
  };
}

describe('CampoDoMotivo.recusar', () => {
  it('marca no campo todas as recusas do motivo e devolve as demais causas, sem perder nenhuma', () => {
    const campo = new CampoDoMotivo();
    const indexada = { field: 'itens[0].id', code: 'item', message: 'Item inválido.' };
    const desconhecida = { field: 'Outro', code: 'outro', message: 'Outro inválido.' };

    const demais = campo.recusar(
      problema([
        { field: 'Motivo', code: 'motivo_longo', message: 'Motivo longo.' },
        indexada,
        { field: 'motivo', code: 'motivo_vago', message: 'Motivo vago.' },
        desconhecida,
        CAUSA_GERAL,
      ]),
    );

    expect(recusasDoControle(campo.controle).map((r) => r.mensagem)).toEqual([
      'Motivo longo.',
      'Motivo vago.',
    ]);
    expect(demais).toEqual([indexada, desconhecida, CAUSA_GERAL]);
    expect(campo.pedidoDeFoco()).toBe(1);
  });

  it('só com o motivo recusado, não sobra causa para a área geral', () => {
    const campo = new CampoDoMotivo();

    const demais = campo.recusar(
      problema([{ field: 'motivo', code: 'motivo_invalido', message: 'Motivo longo.' }]),
    );

    expect(demais).toEqual([]);
  });

  it('devolve nulo, sem marcar o campo, quando a recusa é só de causa geral ou de outro campo', () => {
    const campo = new CampoDoMotivo();

    const soGeral = campo.recusar(problema([CAUSA_GERAL]));
    const outroCampo = campo.recusar(problema([{ field: 'Outro', code: 'x', message: 'Outro.' }]));

    expect([soGeral, outroCampo]).toEqual([null, null]);
    expect(recusasDoControle(campo.controle)).toHaveLength(0);
    expect(campo.pedidoDeFoco()).toBe(0);
  });
});
