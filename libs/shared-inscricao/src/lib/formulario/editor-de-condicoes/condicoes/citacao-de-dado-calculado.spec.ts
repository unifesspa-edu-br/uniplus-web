import { describe, expect, it } from 'vitest';
import { dadoCalculadoCitavel, ehDadoCalculado, ehDadoDeCampo } from './citacao-de-dado-calculado';

describe('citação de dado calculado', () => {
  const concorrencia = {
    codigo: 'CONCORRENCIA',
    binding: 'REGRA_DE_CALCULO:MODALIDADE',
    pontoResolucao: 'INSCRICAO',
  };
  const convocacao = {
    codigo: 'CONVOCACAO',
    binding: 'CLASSIFICACAO:MODALIDADE',
    pontoResolucao: 'CONVOCACAO',
  };

  it('restringe a inscrição aos pontos das fases que coletam inscrição', () => {
    const lugar = { pontosConhecidos: new Set(['INSCRICAO']) };
    expect(dadoCalculadoCitavel(concorrencia, lugar)).toBe(true);
    expect(dadoCalculadoCitavel(convocacao, lugar)).toBe(false);
  });
  it('permite ambos no modelo de outra fase', () => {
    expect(dadoCalculadoCitavel(concorrencia, {})).toBe(true);
    expect(dadoCalculadoCitavel(convocacao, {})).toBe(true);
  });
  it('restringe o processo aos pontos conhecidos até a fase', () => {
    const lugar = { pontosConhecidos: new Set(['INSCRICAO', 'AVALIACAO']) };
    expect(dadoCalculadoCitavel(concorrencia, lugar)).toBe(true);
    expect(dadoCalculadoCitavel(convocacao, lugar)).toBe(false);
    expect(dadoCalculadoCitavel({ ...convocacao, pontoResolucao: 'AVALIACAO' }, lugar)).toBe(true);
  });
  it('aceita dado novo e ignora sua origem', () => {
    const dado = { codigo: 'NOVO', binding: 'NOVO:VALOR', pontoResolucao: 'INSCRICAO' };
    const lugar = { pontosConhecidos: new Set(['INSCRICAO']) };
    const calculado = { ...dado, origem: 'CALCULADO' };
    const integrado = { ...dado, origem: 'INTEGRACAO' };
    expect(dadoCalculadoCitavel(calculado, lugar)).toBe(true);
    expect(dadoCalculadoCitavel(integrado, lugar)).toBe(true);
  });
  it('reconhece o campo de formulário', () => {
    expect(ehDadoDeCampo('CAMPO_FORMULARIO:X')).toBe(true);
    expect(ehDadoCalculado('CAMPO_FORMULARIO:X')).toBe(false);
  });
  it.each(['INTEGRACAO:X', 'INTEGRACAO_EXTERNA:X'])('exclui integração %s', (binding) => {
    expect(ehDadoCalculado(binding)).toBe(false);
  });
});
