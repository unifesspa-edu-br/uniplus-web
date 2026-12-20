import { beforeEach, describe, expect, it } from 'vitest';

import {
  CenarioDoEditorDeFormulario,
  conteudo,
  FAMILIA,
  dado,
  item,
} from './editor-de-formulario.testing';

describe('EditorDeFormularioComponent: no processo', () => {
  let cenario: CenarioDoEditorDeFormulario;

  beforeEach(() => {
    cenario = CenarioDoEditorDeFormulario.preparar();
    cenario.montar();
  });

  it('as condições citam os dados da inscrição, que não são gravados, e a seção de pressupostos some', () => {
    cenario.entrada('finalidade', 'HABILITACAO');
    cenario.entrada('catalogo', [dado('A'), dado('B'), dado('C'), dado('DA_INSCRICAO')]);
    cenario.entrada('dadosDaInscricao', ['DA_INSCRICAO']);
    cenario.detectar();

    // O campo A é o primeiro: só o dado da inscrição é conhecido antes dele, e a condição nova nasce sobre ele.
    const alternativa = [
      ...cenario.tela.querySelectorAll('insc-item-do-formulario'),
    ][0].querySelector(
      'insc-editor-de-condicoes:last-of-type button:last-of-type',
    ) as HTMLButtonElement;
    alternativa.click();
    cenario.detectar();

    const editado = cenario.emitidos.at(-1);
    expect(editado?.itens?.find((i) => i.dadoCodigo === 'A')?.regras.exibicao?.[0]?.[0]?.dado).toBe(
      'DA_INSCRICAO',
    );
    expect(editado?.pressupostos ?? [], 'o dado da inscrição não é gravado').toEqual([]);
    expect(cenario.tela.textContent).not.toContain('Dados pressupostos');
    expect(
      cenario.ofertadosEm('f-pagina-S1-acrescentar'),
      'o dado que a inscrição coleta não é oferecido como campo',
    ).not.toContain('DA_INSCRICAO');
  });

  it('o campo de membro de um grupo da inscrição não é citável nas outras finalidades', () => {
    cenario.entrada('finalidade', 'HABILITACAO');
    cenario.entrada('catalogo', [
      dado('A'),
      dado('B'),
      dado('C'),
      { ...dado('PARENTESCO_MEMBRO_FAMILIA'), escopo: 'MEMBRO_GRUPO' },
    ]);
    cenario.entrada('dadosDaInscricao', ['PARENTESCO_MEMBRO_FAMILIA']);
    cenario.detectar();

    const alternativa = [
      ...cenario.tela.querySelectorAll('insc-item-do-formulario'),
    ][0].querySelector(
      'insc-editor-de-condicoes:last-of-type button:last-of-type',
    ) as HTMLButtonElement;

    expect(
      alternativa.getAttribute('aria-disabled'),
      'só o dado de membro viria antes, e ele não é citável',
    ).toBe('true');
    const emitidosAntes = cenario.emitidos.length;
    alternativa.click();
    expect(cenario.emitidos).toHaveLength(emitidosAntes);

    const grupoNovo = [
      ...((cenario.tela.querySelector('#f-pagina-S1-grupo-campo') as HTMLSelectElement | null)
        ?.options ?? []),
    ].map((o) => o.value);
    expect(
      grupoNovo,
      'nem por isso o dado de membro da inscrição volta a ser coletável aqui',
    ).not.toContain('PARENTESCO_MEMBRO_FAMILIA');
  });

  it('na própria inscrição, os dados dela não viram conhecidos antes: o primeiro campo não cita o que vem depois', () => {
    cenario.entrada('dadosDaInscricao', ['A', 'B', 'C']);
    cenario.detectar();

    const alternativa = [
      ...cenario.tela.querySelectorAll('insc-item-do-formulario'),
    ][0].querySelector(
      'insc-editor-de-condicoes:last-of-type button:last-of-type',
    ) as HTMLButtonElement;

    expect(
      alternativa.getAttribute('aria-disabled'),
      'nada vem antes do primeiro campo da inscrição',
    ).toBe('true');
    const emitidosAntes = cenario.emitidos.length;
    alternativa.click();
    expect(cenario.emitidos).toHaveLength(emitidosAntes);
  });

  it('o campo citado por negação noutro formulário fica obrigatório também aqui', () => {
    cenario.entrada('dadosQueExigemRespostaPorFora', ['C']);
    cenario.detectar();

    const opcional = (
      cenario.tela.querySelector('#f-item-C-obrigatoriedade') as HTMLSelectElement
    ).querySelector('option[value="NUNCA"]') as HTMLOptionElement;
    expect(opcional.disabled).toBe(true);
  });

  it('o dado de outra finalidade não é oferecido, e o campo travado não sai e diz por quê', () => {
    cenario.entrada('catalogo', [dado('A'), dado('B'), dado('C'), dado('DE_OUTRA'), dado('LIVRE')]);
    cenario.entrada('dadosIndisponiveis', ['DE_OUTRA']);
    cenario.entrada(
      'remocoesTravadas',
      new Map([['A', 'Uma exigência documental cita este campo.']]),
    );
    cenario.detectar();

    const ofertados = cenario.ofertadosEm('f-pagina-S1-acrescentar');
    expect(ofertados).toContain('LIVRE');
    expect(ofertados).not.toContain('DE_OUTRA');

    const remover = [...cenario.tela.querySelectorAll('button')].find(
      (b) => b.getAttribute('aria-label') === 'Remover o campo Campo A',
    ) as HTMLButtonElement;
    expect(remover.disabled).toBe(true);
    expect(cenario.tela.textContent).toContain('Uma exigência documental cita este campo.');
  });

  it('o grupo cujo campo está travado não pode ser removido, e diz por quê', () => {
    const grupo = { ...FAMILIA, subitens: [item('RENDA', 0, { paginaCodigo: null })] };
    cenario.entrada('conteudo', { ...conteudo, grupos: [grupo] });
    cenario.entrada(
      'remocoesTravadas',
      new Map([['RENDA', 'Uma exigência documental cita a renda.']]),
    );
    cenario.detectar();

    const remover = [...cenario.tela.querySelectorAll('button')].find(
      (b) => b.getAttribute('aria-label') === 'Remover o grupo Família',
    ) as HTMLButtonElement;
    expect(remover.disabled).toBe(true);
    expect(cenario.tela.textContent).toContain(
      'O grupo não pode ser removido: Uma exigência documental cita a renda.',
    );
  });
});
