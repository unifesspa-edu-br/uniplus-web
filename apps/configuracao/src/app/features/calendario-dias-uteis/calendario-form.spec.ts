import { AbrangenciaCodigo } from '@uniplus/shared-data/configuracao';
import { describe, expect, it } from 'vitest';
import {
  comandoDeCriacaoDoCalendario,
  criarFormularioDeCalendario,
  dataEstaDuplicada,
  coberturaDoFormulario,
  controleDoCabecalho,
  erroDaCobertura,
  restricoesDaData,
} from './calendario-form';
import { DATA_INVALIDA } from './cobertura-do-calendario';
import { aplicarAbrangencia, criarGrupoDeDiaNaoUtil } from './dia-nao-util-form';

function formularioComDias(...dias: Array<[AbrangenciaCodigo, string]>) {
  const form = criarFormularioDeCalendario();
  form.controls.versaoDoCalendario.setValue('2026.1');
  form.controls.inicioDaCobertura.setValue('2026-01-01');
  form.controls.fimDaCobertura.setValue('2026-12-31');
  for (const [abrangencia, data] of dias) {
    const grupo = criarGrupoDeDiaNaoUtil();
    grupo.controls.abrangencia.setValue(abrangencia);
    aplicarAbrangencia(grupo);
    grupo.controls.data.setValue(data);
    grupo.controls.descricao.setValue('Independência do Brasil');
    form.controls.diasNaoUteis.push(grupo);
  }
  return form;
}

describe('formulário de calendário', () => {
  it('permite a mesma data em abrangências diferentes', () => {
    const form = formularioComDias(
      [AbrangenciaCodigo.NACIONAL, '2026-09-07'],
      [AbrangenciaCodigo.INSTITUCIONAL, '2026-09-07'],
    );

    expect(form.controls.diasNaoUteis.errors).toBeNull();
    expect(form.valid).toBe(true);
  });

  it('recusa a mesma data na mesma abrangência e região, nas duas linhas, até uma ser corrigida', () => {
    const form = formularioComDias(
      [AbrangenciaCodigo.NACIONAL, '2026-09-07'],
      [AbrangenciaCodigo.NACIONAL, '2026-09-07'],
    );
    const dias = form.controls.diasNaoUteis;

    expect(dias.errors?.['dataDuplicada']).toBe(true);
    expect(form.invalid).toBe(true);
    expect(dataEstaDuplicada(dias, dias.at(0))).toBe(true);
    expect(dataEstaDuplicada(dias, dias.at(1))).toBe(true);

    dias.at(1).controls.data.setValue('2026-09-08');

    expect(dias.errors).toBeNull();
    expect(dataEstaDuplicada(dias, dias.at(0))).toBe(false);
    expect(dataEstaDuplicada(dias, dias.at(1))).toBe(false);
    expect(form.valid).toBe(true);
  });

  it('o mesmo dia estadual em UFs diferentes não se repete', () => {
    const form = formularioComDias(
      [AbrangenciaCodigo.ESTADUAL, '2026-08-15'],
      [AbrangenciaCodigo.ESTADUAL, '2026-08-15'],
    );
    form.controls.diasNaoUteis.at(1).controls.uf.setValue('SP');

    expect(form.controls.diasNaoUteis.errors).toBeNull();
  });

  it('o dia municipal só é comparável depois da escolha do município', () => {
    const form = formularioComDias(
      [AbrangenciaCodigo.MUNICIPAL, '2026-04-05'],
      [AbrangenciaCodigo.MUNICIPAL, '2026-04-05'],
    );

    expect(form.controls.diasNaoUteis.errors).toBeNull();
  });

  it('bloqueia a versão do dataset composta só por espaços', () => {
    const form = criarFormularioDeCalendario();
    form.controls.versaoDoCalendario.setValue('   ');

    expect(form.controls.versaoDoCalendario.errors?.['required']).toBe(true);
  });

  it('recusa a versão acima de 60 caracteres', () => {
    const form = criarFormularioDeCalendario();
    form.controls.versaoDoCalendario.setValue('v'.repeat(61));

    expect(form.controls.versaoDoCalendario.errors?.['maxlength']).toBeDefined();
  });

  it('o comando leva a versão aparada e os dias na ordem da tela', () => {
    const form = formularioComDias(
      [AbrangenciaCodigo.NACIONAL, '2026-09-07'],
      [AbrangenciaCodigo.INSTITUCIONAL, '2026-10-01'],
    );
    form.controls.versaoDoCalendario.setValue('  2026.1 ');

    const comando = comandoDeCriacaoDoCalendario(form);

    expect(comando?.versaoDoCalendario).toBe('2026.1');
    expect(comando?.inicioDaCobertura).toBe('2026-01-01');
    expect(comando?.fimDaCobertura).toBe('2026-12-31');
    expect(comando?.diasNaoUteis.map((dia) => dia.data)).toEqual(['2026-09-07', '2026-10-01']);
  });

  it('exige as duas datas e recusa ano com cinco dígitos', () => {
    const form = criarFormularioDeCalendario();
    expect(form.controls.inicioDaCobertura.hasError('required')).toBe(true);
    expect(form.controls.fimDaCobertura.hasError('required')).toBe(true);
    form.markAllAsTouched();
    expect(erroDaCobertura('inicioDaCobertura', form.controls.inicioDaCobertura)).toBe(
      'Informe o primeiro dia coberto pelo calendário.',
    );
    expect(erroDaCobertura('fimDaCobertura', form.controls.fimDaCobertura)).toBe(
      'Informe o último dia coberto pelo calendário.',
    );
    form.controls.inicioDaCobertura.setValue('12026-01-01');
    form.controls.inicioDaCobertura.markAsTouched();
    expect(erroDaCobertura('inicioDaCobertura', form.controls.inicioDaCobertura)).toBe(
      'Informe uma data válida.',
    );
    expect(coberturaDoFormulario(form)).toBeNull();
  });

  it.each(['inicioDaCobertura', 'fimDaCobertura'] as const)(
    'valida dias existentes em %s',
    (campo) => {
      const form = formularioComDias();
      const controle = form.controls[campo];
      controle.markAsTouched();
      for (const data of ['2026-02-31', '2026-13-01']) {
        controle.setValue(data);
        expect(erroDaCobertura(campo, controle)).toBe(DATA_INVALIDA);
        expect(coberturaDoFormulario(form)).toBeNull();
      }
      controle.setValue('2026-02-28');
      expect(controle.valid).toBe(true);
    },
  );

  it('confere a ordem apenas quando ambos os dias existem', () => {
    const form = formularioComDias();
    form.controls.inicioDaCobertura.setValue('2026-13-01');
    form.controls.fimDaCobertura.setValue('2026-02-28');
    expect(form.controls.fimDaCobertura.hasError('fimAnteriorAoInicio')).toBe(false);
    form.controls.inicioDaCobertura.setValue('2026-12-31');
    form.controls.fimDaCobertura.setValue('2026-02-31');
    expect(form.controls.fimDaCobertura.hasError('fimAnteriorAoInicio')).toBe(false);
    form.controls.fimDaCobertura.setValue('2026-02-28');
    expect(form.controls.fimDaCobertura.hasError('fimAnteriorAoInicio')).toBe(true);
  });

  it('recusa fim anterior e revalida quando o início é corrigido', () => {
    const form = formularioComDias();
    form.controls.inicioDaCobertura.setValue('2026-12-31');
    form.controls.fimDaCobertura.setValue('2026-06-01');
    form.controls.fimDaCobertura.markAsTouched();
    expect(form.controls.fimDaCobertura.hasError('fimAnteriorAoInicio')).toBe(true);
    expect(erroDaCobertura('fimDaCobertura', form.controls.fimDaCobertura)).toContain('último dia');
    form.controls.inicioDaCobertura.setValue('2026-01-01');
    expect(form.controls.fimDaCobertura.valid).toBe(true);
  });

  it('acumula duplicidade e dia fora da cobertura e deixa de conferir sem período completo', () => {
    const form = formularioComDias(
      [AbrangenciaCodigo.NACIONAL, '2026-09-07'],
      [AbrangenciaCodigo.NACIONAL, '2026-09-07'],
    );
    form.controls.fimDaCobertura.setValue('2026-06-01');
    const dia = form.controls.diasNaoUteis.at(0);
    expect(form.hasError('diaForaDaCobertura')).toBe(true);
    expect(restricoesDaData(form, dia)).toEqual({ duplicada: true, foraDaCobertura: true });
    form.controls.fimDaCobertura.setValue('');
    expect(form.hasError('diaForaDaCobertura')).toBe(false);
    expect(restricoesDaData(form, dia).foraDaCobertura).toBe(false);
  });

  it('encontra os campos do cabeçalho apontados pelo servidor', () => {
    const form = formularioComDias();
    expect(controleDoCabecalho(form, 'VersaoDoCalendario')).toBe(form.controls.versaoDoCalendario);
    expect(controleDoCabecalho(form, 'InicioDaCobertura')).toBe(form.controls.inicioDaCobertura);
    expect(controleDoCabecalho(form, 'FimDaCobertura')).toBe(form.controls.fimDaCobertura);
    expect(controleDoCabecalho(form, 'Outro')).toBeNull();
  });
});
