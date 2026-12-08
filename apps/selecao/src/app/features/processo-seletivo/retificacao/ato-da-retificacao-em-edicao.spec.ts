import { describe, expect, it } from 'vitest';
import { AtoDaRetificacaoEmEdicao } from './ato-da-retificacao-em-edicao';

describe('AtoDaRetificacaoEmEdicao', () => {
  it('considera a data incompleta preenchida e a limpa ao descartar', () => {
    const edicao = new AtoDaRetificacaoEmEdicao();
    edicao.dataDoAtoIncompleta.set(true);
    expect(edicao.preenchido()).toBe(true);
    expect(edicao.faltas().filter((falta) => falta.campo === 'ato.dataDoAto')).toEqual([
      { campo: 'ato.dataDoAto', mensagem: 'Complete a data do ato.', mostraAntesDoEnvio: true },
    ]);
    edicao.limpar();
    expect(edicao.dataDoAtoIncompleta()).toBe(false);
    expect(edicao.preenchido()).toBe(false);
  });
  it('acumula todas as faltas na ordem', () => {
    const edicao = new AtoDaRetificacaoEmEdicao();
    edicao.numero.set('x'.repeat(61));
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
    const edicao = new AtoDaRetificacaoEmEdicao();
    edicao.motivo.set('e\u0301'.repeat(1000));
    expect(edicao.comprimentoDoMotivo()).toBe(1000);
    expect(edicao.faltas().some((falta) => falta.campo === 'motivo')).toBe(false);
    edicao.motivo.update((texto) => texto + 'x');
    expect(edicao.motivo()).toHaveLength(2001);
    expect(edicao.faltas().some((falta) => falta.campo === 'motivo')).toBe(true);
  });
  it('omite número vazio e limpa os dados', () => {
    const edicao = new AtoDaRetificacaoEmEdicao();
    edicao.ano.set('2026');
    edicao.motivo.set('Motivo');
    edicao.numero.set(' ');
    expect(edicao.preenchido()).toBe(true);
    expect(edicao.declaracao()).not.toHaveProperty('numero');
    edicao.limpar();
    expect(edicao.preenchido()).toBe(false);
  });
});
