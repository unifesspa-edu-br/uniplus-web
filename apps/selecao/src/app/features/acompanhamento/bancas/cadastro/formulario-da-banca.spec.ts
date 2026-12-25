import { describe, expect, it } from 'vitest';

import {
  dadosDoFormulario,
  novoFormularioDaBanca,
  novoPeriodo,
  preencherFormulario,
} from './formulario-da-banca';

const DADOS = {
  nome: 'Banca da tarde',
  local: 'Bloco A, sala 3',
  periodosDeTrabalho: [
    {
      numeroDaChamada: 1,
      iniciaEm: '2027-01-25T17:00:00.000Z',
      terminaEm: '2027-01-25T21:00:00.000Z',
    },
  ],
};

describe('formulário da banca', () => {
  it('mostra o cadastro na hora de Belém e devolve os mesmos instantes', () => {
    const formulario = novoFormularioDaBanca();
    preencherFormulario(formulario, true, DADOS);

    const periodo = formulario.controls.periodos.at(0).getRawValue();
    expect(periodo.inicio).toContain('2027-01-25T14:00');
    const devolvido = dadosDoFormulario(formulario, true).periodosDeTrabalho[0];
    expect(Date.parse(devolvido.iniciaEm)).toBe(Date.parse(DADOS.periodosDeTrabalho[0].iniciaEm));
    expect(devolvido.numeroDaChamada).toBe(1);
    expect(formulario.valid).toBe(true);
  });

  it('não manda o número da chamada na fase sem chamadas, nem local em branco', () => {
    const formulario = novoFormularioDaBanca();
    preencherFormulario(formulario, false, { ...DADOS, local: null });
    formulario.controls.local.setValue('   ');
    formulario.controls.nome.setValue('  Banca da manhã ');

    const dados = dadosDoFormulario(formulario, false);

    expect(dados.nome).toBe('Banca da manhã');
    expect(dados.local).toBeNull();
    expect('numeroDaChamada' in dados.periodosDeTrabalho[0]).toBe(false);
  });

  it('esvazia o formulário para uma banca nova', () => {
    const formulario = novoFormularioDaBanca();
    preencherFormulario(formulario, true, DADOS);
    preencherFormulario(formulario, true);

    expect(dadosDoFormulario(formulario, true)).toEqual({
      nome: '',
      local: null,
      periodosDeTrabalho: [],
    });
    expect(formulario.controls.nome.hasError('required')).toBe(true);
  });

  it.each(['', '0', '1,5', 'um'])('recusa o número de chamada «%s»', (chamada) => {
    const periodo = novoPeriodo(true);
    periodo.controls.chamada.setValue(chamada);

    expect(periodo.controls.chamada.valid).toBe(false);
  });

  it('não exige chamada na fase sem chamadas', () => {
    expect(novoPeriodo(false).controls.chamada.valid).toBe(true);
  });

  it('exige o término depois do início', () => {
    const periodo = novoPeriodo(false);
    periodo.patchValue({ inicio: '2027-01-25T18:00', termino: '2027-01-25T18:00' });
    expect(periodo.hasError('terminoAntesDoInicio')).toBe(true);

    periodo.patchValue({ termino: '2027-01-25T19:00' });
    expect(periodo.valid).toBe(true);
  });
});
