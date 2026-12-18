import axe from 'axe-core';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { PERMISSAO } from '@uniplus/shared-auth/bootstrap';
import {
  CenarioDasDistribuicoes,
  modalidadeDe,
  ofertaDe,
  opcaoDe,
} from './distribuicoes-do-processo.setup';

const SEGUNDA_OFERTA = ofertaDe({
  ofertaCursoId: 'a1b2c3d4-0000-4000-8000-000000000002',
  codigo: 'DIR-XIN-MAT',
  nome: 'Direito (Bacharelado) — Campus de Xinguara — Xinguara — Matutino',
});

describe('DistribuicoesDoProcessoComponent: apresentação', () => {
  let cenario: CenarioDasDistribuicoes;

  beforeEach(() => {
    cenario = new CenarioDasDistribuicoes();
    cenario.codigosPermitidos.set([PERMISSAO.selecao.processosAcompanhar]);
  });

  afterEach(() => cenario.http.verify({ ignoreCancelled: true }));

  const secoesDasOpcoes = () => Array.from(cenario.tela.querySelectorAll('div.opcao'));
  const textoDaCelula = (celula: Element) => {
    const partes = Array.from(celula.querySelectorAll('span'));
    return (
      partes.length > 0 ? partes.map((p) => p.textContent).join(' ') : (celula.textContent ?? '')
    ).trim();
  };
  const buscar = async (termo: string) => {
    const campo = cenario.tela.querySelector<HTMLInputElement>('input[type="search"]');
    expect(campo).not.toBeNull();
    if (campo === null) return;
    campo.value = termo;
    campo.dispatchEvent(new Event('input'));
    await cenario.atualizarTela();
  };
  const celulas = (secao: Element) =>
    Array.from(secao.querySelectorAll('tbody tr')).map((linha) =>
      Array.from(linha.querySelectorAll('th, td')).map((c) => textoDaCelula(c)),
    );

  it('mostra as ofertas na ordem recebida, inclusive as de zeros', async () => {
    const zerada = ofertaDe({
      ...SEGUNDA_OFERTA,
      vagas: 0,
      opcoes: [
        opcaoDe({
          totalDeInscricoes: 0,
          vagas: 0,
          candidatosPorVaga: null,
          modalidades: [modalidadeDe({ inscricoes: 0, vagas: 0, candidatosPorVaga: null })],
        }),
      ],
    });
    await cenario.mostrarComOfertas([zerada, ofertaDe()]);
    const nomes = Array.from(cenario.tela.querySelectorAll('.oferta__titulo strong')).map(
      (nome) => nome.textContent,
    );
    expect(nomes).toEqual([zerada.nome, ofertaDe().nome]);
    expect(celulas(secoesDasOpcoes()[0])).toEqual([
      ['Ampla concorrência AC', '0', '0', 'Sem vaga'],
    ]);
  });

  it('não mostra segunda opção quando o processo traz só a primeira', async () => {
    await cenario.mostrarComOfertas([ofertaDe()]);
    expect(secoesDasOpcoes()).toHaveLength(1);
    expect(cenario.texto).toContain('1ª opção');
    expect(cenario.texto).not.toContain('2ª opção');
  });

  it('põe cada modalidade na opção correspondente, com vagas e candidatos por vaga da API', async () => {
    const oferta = ofertaDe({
      opcoes: [
        opcaoDe({
          modalidades: [modalidadeDe({ codigo: 'AC', nome: 'Ampla concorrência' })],
        }),
        opcaoDe({
          ordem: 2,
          totalDeInscricoes: 17,
          vagas: 8,
          candidatosPorVaga: 2.12,
          modalidades: [
            modalidadeDe({
              codigo: 'LB_EP',
              nome: 'Escola pública',
              inscricoes: 17,
              vagas: 8,
              candidatosPorVaga: 2.12,
            }),
          ],
        }),
      ],
    });
    await cenario.mostrarComOfertas([oferta]);
    const [primeira, segunda] = secoesDasOpcoes();
    expect(celulas(primeira)).toEqual([['Ampla concorrência AC', '4', '8', '2']]);
    expect(celulas(segunda)).toEqual([['Escola pública LB_EP', '8', '17', '2,12']]);
    expect(segunda.textContent).toContain('2,12');
  });

  it('mostra "Sem vaga" quando não há vaga e zero quando há vaga e nenhuma inscrição', async () => {
    const oferta = ofertaDe({
      opcoes: [
        opcaoDe({
          modalidades: [
            modalidadeDe({
              codigo: 'SV',
              nome: 'Sem vaga aqui',
              vagas: 0,
              candidatosPorVaga: null,
            }),
            modalidadeDe({ codigo: 'CV', nome: 'Com vaga', inscricoes: 0, candidatosPorVaga: 0 }),
          ],
        }),
      ],
    });
    await cenario.mostrarComOfertas([oferta]);
    expect(celulas(secoesDasOpcoes()[0])).toEqual([
      ['Sem vaga aqui SV', '0', '8', 'Sem vaga'],
      ['Com vaga CV', '4', '0', '0'],
    ]);
  });

  it('com nenhuma inscrição apurada, mostra "Não apurado" nas modalidades e preserva o total e as vagas', async () => {
    const oferta = ofertaDe({
      opcoes: [
        opcaoDe({
          totalDeInscricoes: 5,
          semModalidadeApurada: 5,
          vagas: 4,
          candidatosPorVaga: 1.25,
          modalidades: [modalidadeDe({ inscricoes: 0, candidatosPorVaga: 0 })],
        }),
      ],
    });
    await cenario.mostrarComOfertas([oferta]);
    const secao = secoesDasOpcoes()[0];
    expect(celulas(secao)).toEqual([['Ampla concorrência AC', '4', 'Não apurado', 'Não apurado']]);
    const resumo = Array.from(secao.querySelectorAll('.resumo-da-opcao dd')).map((dd) =>
      dd.textContent?.trim(),
    );
    expect(resumo).toEqual(['4', '5', '1,25']);
    expect(secao.textContent).toContain('5 inscrições sem modalidade apurada.');
  });

  it('com apuração parcial, preserva os números da API e informa quantas inscrições faltam', async () => {
    const oferta = ofertaDe({
      opcoes: [opcaoDe({ totalDeInscricoes: 8, semModalidadeApurada: 1 })],
    });
    await cenario.mostrarComOfertas([oferta]);
    const secao = secoesDasOpcoes()[0];
    expect(celulas(secao)).toEqual([['Ampla concorrência AC', '4', '8', '2']]);
    expect(secao.textContent).toContain('1 inscrição sem modalidade apurada.');
    expect(secao.textContent).not.toContain('Não apurado');
  });

  it('sem inscrições, mostra os zeros e não indica falta de apuração', async () => {
    const oferta = ofertaDe({
      opcoes: [
        opcaoDe({
          totalDeInscricoes: 0,
          semModalidadeApurada: 0,
          candidatosPorVaga: 0,
          modalidades: [modalidadeDe({ inscricoes: 0, candidatosPorVaga: 0 })],
        }),
      ],
    });
    await cenario.mostrarComOfertas([oferta]);
    expect(celulas(secoesDasOpcoes()[0])).toEqual([['Ampla concorrência AC', '4', '0', '0']]);
    expect(cenario.texto).not.toContain('Não apurado');
    expect(cenario.texto).not.toContain('sem modalidade apurada');
  });

  it('mantém o nome publicado e explica quando curso e campus não existem', async () => {
    await cenario.mostrarComOfertas([ofertaDe({ curso: null, campus: null })]);
    expect(cenario.tela.querySelector('.oferta__titulo strong')?.textContent).toBe(ofertaDe().nome);
    expect(cenario.texto).toContain('Curso não encontrado no cadastro atual');
    expect(cenario.texto).toContain('Campus não informado para esta oferta');
    expect(cenario.texto).not.toContain('Grau');
    expect(cenario.texto).not.toContain('Cidade');
  });

  it('mostra curso, grau, campus, cidade, regime e turnos quando existem', async () => {
    await cenario.mostrarComOfertas([ofertaDe()]);
    const identificacao = cenario.tela.querySelector('.identificacao')?.textContent ?? '';
    for (const texto of ['Administração (ADM)', 'Bacharelado', 'Campus de Marabá (MAB)', 'Marabá'])
      expect(identificacao).toContain(texto);
    expect(identificacao).toContain('Regular');
    expect(identificacao).toContain('Noturno');
    expect(identificacao).not.toContain('NOTURNO');
  });

  it('exibe as vagas da oferta e o total de cada opção como a API devolve', async () => {
    const oferta = ofertaDe({ vagas: 40, opcoes: [opcaoDe({ totalDeInscricoes: 80 })] });
    await cenario.mostrarComOfertas([oferta]);
    const resumo = cenario.tela.querySelector('summary')?.textContent?.replace(/\s+/g, ' ');
    expect(resumo).toContain('40 vagas');
    expect(resumo).toContain('1ª opção 80');
  });

  it('informa que a soma das modalidades pode passar o total e não soma os grupos', async () => {
    const oferta = ofertaDe({
      opcoes: [
        opcaoDe({
          totalDeInscricoes: 80,
          modalidades: [
            modalidadeDe({ inscricoes: 80 }),
            modalidadeDe({ codigo: 'LI_EP', nome: 'Escola pública', inscricoes: 25 }),
          ],
        }),
      ],
    });
    await cenario.mostrarComOfertas([oferta]);
    expect(cenario.texto).toContain('a soma das modalidades pode ser maior que o total');
    expect(cenario.texto).not.toContain('105');
  });

  it('filtra as ofertas pela busca, sem acento, e limpa a busca', async () => {
    await cenario.mostrarComOfertas([ofertaDe(), SEGUNDA_OFERTA]);
    await buscar('xinguará');
    expect(cenario.tela.querySelectorAll('details')).toHaveLength(1);
    expect(cenario.texto).toContain('Exibindo 1 de 2 ofertas');
    await buscar('inexistente');
    expect(cenario.texto).toContain('Nenhuma oferta encontrada');
    cenario.botao('Limpar busca')?.click();
    await cenario.atualizarTela();
    expect(cenario.tela.querySelectorAll('details')).toHaveLength(2);
  });

  it('a busca acha pelo campus e pelo turno mesmo quando o nome publicado não os traz', async () => {
    const semCampusNoNome = ofertaDe({
      ...SEGUNDA_OFERTA,
      nome: 'Oferta 2027/1',
      campus: { id: 'd2', codigo: 'XIN', nome: 'Campus de Xinguara', cidade: 'Xinguara' },
      turnos: [{ codigo: 'MATUTINO', rotulo: 'Matutino' }],
    });
    await cenario.mostrarComOfertas([ofertaDe(), semCampusNoNome]);
    await buscar('campus de xinguara');
    const nomes = () =>
      Array.from(cenario.tela.querySelectorAll('.oferta__titulo strong')).map((n) => n.textContent);
    expect(nomes()).toEqual(['Oferta 2027/1']);
    await buscar('MATUTINO');
    expect(nomes()).toEqual(['Oferta 2027/1']);
  });

  it('expande e recolhe todas as ofertas', async () => {
    await cenario.mostrarComOfertas([ofertaDe(), SEGUNDA_OFERTA]);
    const abertas = () => cenario.tela.querySelectorAll('details[open]').length;
    expect(abertas()).toBe(0);
    cenario.botao('Expandir todas')?.click();
    expect(abertas()).toBe(2);
    cenario.botao('Recolher todas')?.click();
    expect(abertas()).toBe(0);
  });

  it('a análise automática do axe, com as ofertas abertas, não aponta violação de estrutura e de nomes (sem contraste)', async () => {
    await cenario.mostrarComOfertas([ofertaDe(), SEGUNDA_OFERTA]);
    cenario.botao('Expandir todas')?.click();
    const resultado = await axe.run(cenario.tela, {
      rules: { region: { enabled: false }, 'color-contrast': { enabled: false } },
    });
    expect(resultado.violations).toEqual([]);
  });
});
