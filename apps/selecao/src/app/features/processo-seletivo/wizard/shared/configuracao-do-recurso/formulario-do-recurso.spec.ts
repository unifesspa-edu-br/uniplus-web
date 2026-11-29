import axe from 'axe-core';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';

import {
  montarParametrosDoRecurso,
  PARAMETROS_SEM_INSTANCIA_SUPERIOR,
} from './parametros-do-recurso.testing';
import { umaRecusa } from './prazo-do-recurso.testing';

const FORMULARIOS = [{ codigo: 'RECURSO_HOMOLOGACAO', rotulo: 'Recurso de homologação' }];
const CODIGOS = ['nao_declarado', 'inexistente', 'de_outra_fase', 'obrigatorio'];
const CENARIOS = [
  ['formulário da fase', { formularios: FORMULARIOS }],
  ['sem formulário', {}],
  [
    'formulário apagado',
    { parametros: { ...PARAMETROS_SEM_INSTANCIA_SUPERIOR, formularioCodigo: 'APAGADO' } },
  ],
  ['recusa da publicação', { recusas: [umaRecusa('formularioCodigo')] }],
  [
    'formulário da etapa',
    { formularios: [{ codigo: 'RECURSO_CLASSIFICACAO', rotulo: 'Recurso da classificação' }] },
  ],
] as const;

describe('formulário do recurso', () => {
  beforeEach(() => TestBed.resetTestingModule());

  it('oferece os formulários recebidos e permite escolhê-los', () => {
    const { raiz, alteracoes } = montarParametrosDoRecurso({ formularios: FORMULARIOS });
    const campo = raiz.querySelector('select#rec-formulario') as HTMLSelectElement;
    campo.value = 'RECURSO_HOMOLOGACAO';
    campo.dispatchEvent(new Event('change'));
    expect(alteracoes).toEqual([{ campo: 'formularioCodigo', valor: 'RECURSO_HOMOLOGACAO' }]);
  });

  it('mantém o código ausente marcado como não encontrado', () => {
    const parametros = { ...PARAMETROS_SEM_INSTANCIA_SUPERIOR, formularioCodigo: 'RECURSO_NOTAS' };
    const { raiz } = montarParametrosDoRecurso({ parametros, formularios: FORMULARIOS });
    const campo = raiz.querySelector('select#rec-formulario') as HTMLSelectElement;
    expect(campo.selectedOptions[0].textContent?.trim()).toBe('RECURSO_NOTAS (não encontrado)');
  });

  it.each(CODIGOS)('liga a recusa %s ao campo e à página de erro', (codigo) => {
    const recusa = {
      ...umaRecusa('formularioCodigo'),
      codigo: `uniplus.selecao.formulario_do_recurso.${codigo}`,
    };
    const { raiz } = montarParametrosDoRecurso({ recusas: [recusa] });
    const campo = raiz.querySelector('#rec-formulario');
    expect(campo?.getAttribute('aria-invalid')).toBe('true');
    expect(campo?.getAttribute('aria-describedby')).toBe(
      'rec-formulario-ajuda rec-formulario-recusas',
    );
    expect(raiz.querySelector('#rec-formulario-recusas a')?.getAttribute('href')).toBe(
      recusa.pagina,
    );
  });

  it.each(CENARIOS)('não apresenta violações axe: %s', async (_nome, entradas) => {
    const { raiz } = montarParametrosDoRecurso(entradas);
    document.body.append(raiz);
    const resultado = await axe.run(raiz, { rules: { region: { enabled: false } } });
    raiz.remove();
    expect(resultado.violations).toEqual([]);
  });
});
