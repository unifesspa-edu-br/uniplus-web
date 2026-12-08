import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { AtoDaRetificacaoEmEdicao } from './ato-da-retificacao-em-edicao';

describe('AtoDaRetificacaoEmEdicao', () => {
  it('considera a data incompleta preenchida e a limpa ao descartar', () => {
    const edicao = TestBed.runInInjectionContext(() => new AtoDaRetificacaoEmEdicao());
    edicao.formulario.controls.ato.controls.dataDoAto.setValue({ texto: '', incompleta: true });
    expect(edicao.preenchido()).toBe(true);
    expect(edicao.faltas().filter((falta) => falta.campo === 'ato.dataDoAto')).toEqual([
      { campo: 'ato.dataDoAto', mensagem: 'Complete a data do ato.', mostraAntesDoEnvio: true },
    ]);
    edicao.limpar();
    expect(edicao.formulario.controls.ato.controls.dataDoAto.value.incompleta).toBe(false);
    expect(edicao.preenchido()).toBe(false);
  });
  it('acumula todas as faltas na ordem', () => {
    const edicao = TestBed.runInInjectionContext(() => new AtoDaRetificacaoEmEdicao());
    edicao.formulario.controls.numero.setValue('x'.repeat(61));
    expect(edicao.faltas().map((falta) => falta.campo)).toEqual([
      'motivo',
      'numero',
      'ato.tipoAtoCodigo',
      'ato.orgao',
      'ato.serie',
      'ato.ano',
      'ato.dataDoAto',
      'ato.assinante',
    ]);
  });
  it('mede o motivo normalizado e não corta o texto', () => {
    const edicao = TestBed.runInInjectionContext(() => new AtoDaRetificacaoEmEdicao());
    edicao.formulario.controls.motivo.setValue('e\u0301'.repeat(1000));
    expect(edicao.comprimentoDoMotivo()).toBe(1000);
    expect(edicao.faltas().some((falta) => falta.campo === 'motivo')).toBe(false);
    edicao.formulario.controls.motivo.setValue(edicao.formulario.controls.motivo.value + 'x');
    expect(edicao.formulario.controls.motivo.value).toHaveLength(2001);
    expect(edicao.faltas().some((falta) => falta.campo === 'motivo')).toBe(true);
  });
  it('omite número vazio e limpa os dados', () => {
    const edicao = TestBed.runInInjectionContext(() => new AtoDaRetificacaoEmEdicao());
    edicao.formulario.controls.ato.controls.ano.setValue('2026');
    edicao.formulario.controls.motivo.setValue('Motivo');
    edicao.formulario.controls.numero.setValue(' ');
    expect(edicao.preenchido()).toBe(true);
    expect(edicao.declaracao()).not.toHaveProperty('numero');
    edicao.limpar();
    expect(edicao.preenchido()).toBe(false);
  });
});
