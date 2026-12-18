import { describe, expect, it } from 'vitest';

import { modalidadeDe, ofertaDe, opcaoDe } from './distribuicoes-do-processo.setup';
import {
  avisoDeInscricoesSemModalidade,
  concorrenciaDaModalidade,
  concorrenciaDaOpcao,
  inscricoesDaModalidade,
  ofertaCombinaComABusca,
  regimeDaOferta,
  rotuloDeVagas,
  semModalidadeApuradaEmNenhuma,
} from './apresentacao-das-distribuicoes';

describe('apresentação das distribuições', () => {
  it.each([
    [5, 5, true],
    [5, 3, false],
    [5, 0, false],
    [0, 0, false],
  ])('com total %s e %s sem modalidade apurada, "nenhuma apurada" é %s', (total, sem, esperado) => {
    const opcao = opcaoDe({ totalDeInscricoes: total, semModalidadeApurada: sem });
    expect(semModalidadeApuradaEmNenhuma(opcao)).toBe(esperado);
  });

  it('usa "Não apurado" nas modalidades só quando nenhuma inscrição foi apurada', () => {
    const modalidade = modalidadeDe({ inscricoes: 0, candidatosPorVaga: 0 });
    const nenhuma = opcaoDe({ totalDeInscricoes: 2, semModalidadeApurada: 2 });
    const parcial = opcaoDe({ totalDeInscricoes: 2, semModalidadeApurada: 1 });
    expect(inscricoesDaModalidade(nenhuma, modalidade)).toBe('Não apurado');
    expect(concorrenciaDaModalidade(nenhuma, modalidade)).toBe('Não apurado');
    expect(inscricoesDaModalidade(parcial, modalidade)).toBe('0');
    expect(concorrenciaDaModalidade(parcial, modalidade)).toBe('0');
  });

  it('mostra "Sem vaga" para concorrência nula e preserva o valor da opção sem apuração', () => {
    const semApuracao = opcaoDe({ totalDeInscricoes: 3, semModalidadeApurada: 3 });
    expect(concorrenciaDaOpcao({ ...semApuracao, candidatosPorVaga: null })).toBe('Sem vaga');
    expect(concorrenciaDaOpcao({ ...semApuracao, candidatosPorVaga: 1.5 })).toBe('1,5');
  });

  it('formata a concorrência da modalidade com até duas casas, sem recalcular', () => {
    const opcao = opcaoDe();
    expect(concorrenciaDaModalidade(opcao, modalidadeDe({ candidatosPorVaga: 2.12 }))).toBe('2,12');
    expect(concorrenciaDaModalidade(opcao, modalidadeDe({ candidatosPorVaga: null }))).toBe(
      'Sem vaga',
    );
  });

  it.each([
    [0, null],
    [1, '1 inscrição sem modalidade apurada.'],
    [1200, '1.200 inscrições sem modalidade apurada.'],
  ])('com %s sem modalidade apurada, o aviso é %s', (quantidade, aviso) => {
    expect(avisoDeInscricoesSemModalidade(opcaoDe({ semModalidadeApurada: quantidade }))).toBe(
      aviso,
    );
  });

  it.each([
    [0, '0 vagas'],
    [1, '1 vaga'],
    [40, '40 vagas'],
  ])('escreve %s no singular ou no plural', (vagas, texto) => {
    expect(rotuloDeVagas(vagas)).toBe(texto);
  });

  it('dá nome só aos regimes que o cadastro conhece', () => {
    expect(regimeDaOferta('REGULAR')).toBe('Regular');
    expect(regimeDaOferta('INTEGRAL')).toBe('Integral');
    expect(regimeDaOferta('OUTRO')).toBeNull();
  });

  it.each([
    ['', true],
    ['  ', true],
    ['marabá', true],
    ['MARABA', true],
    ['noturno', true],
    ['adm-mab', true],
    ['xinguara', false],
  ])('a busca "%s" combina com a oferta: %s', (busca, esperado) => {
    expect(ofertaCombinaComABusca(ofertaDe(), busca)).toBe(esperado);
  });

  it.each([
    ['curso', 'ADMINISTRAÇÃO', true],
    ['sigla do curso', 'adm', true],
    ['campus', 'campus de marabá', true],
    ['sigla do campus', 'mab', true],
    ['cidade do campus', 'Parauapebas', true],
    ['turno', 'vespertino', true],
    ['turno de outra oferta', 'matutino', false],
  ])(
    'com o nome publicado sem curso, campus nem turno, a busca por %s "%s" é %s',
    (_, busca, esperado) => {
      const oferta = ofertaDe({
        nome: 'Oferta 2027/1',
        codigo: 'X1',
        curso: { id: 'c', codigo: 'ADM', nome: 'Administração', grau: 'Bacharelado' },
        campus: { id: 'd', codigo: 'MAB', nome: 'Campus de Marabá', cidade: 'Parauapebas' },
        turnos: [{ codigo: 'VESPERTINO', rotulo: 'Vespertino' }],
      });
      expect(ofertaCombinaComABusca(oferta, busca)).toBe(esperado);
    },
  );

  it('continua buscando pelo nome publicado quando curso e campus não existem', () => {
    const oferta = ofertaDe({ curso: null, campus: null, turnos: [] });
    expect(ofertaCombinaComABusca(oferta, 'administração')).toBe(true);
    expect(ofertaCombinaComABusca(oferta, 'inexistente')).toBe(false);
  });
});
