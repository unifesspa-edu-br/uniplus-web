import { apresentacaoDoCampo } from '@uniplus/shared-inscricao/formulario';
import { describe, expect, it } from 'vitest';

import { camposSemValoresOfertados, problemasDoFormulario } from './problemas-do-formulario';
import {
  ID_TITULO,
  item,
  inscricaoGravada,
  formularioCom,
  exigenciaCom,
  rascunhoCom,
  NENHUMA_EXIGENCIA,
  formularioDoRascunho,
} from './formulario-de-inscricao.testing';

describe('o que impede gravar o formulário', () => {
  const FASES_VIVAS = new Set(['INSCRICAO', 'HABILITACAO']);

  it('cobra a política quando alguma exigência condiciona por idade', () => {
    const problemas = problemasDoFormulario(
      formularioCom(inscricaoGravada()),
      rascunhoCom(
        exigenciaCom(ID_TITULO, [{ dado: 'FAIXA_ETARIA', operador: 'MAIOR_IGUAL', valor: '18' }]),
      ),
      FASES_VIVAS,
    );

    expect(problemas).toContainEqual(expect.stringContaining('idade'));
  });

  it('acusa a apuração ancorada em fase que saiu do cronograma', () => {
    const problemas = problemasDoFormulario(
      formularioCom(inscricaoGravada(), {
        referenciaTemporal: { tipo: 'INICIO_FASE', data: '', faseCodigo: 'HOMOLOGACAO_INSCRICOES' },
      }),
      NENHUMA_EXIGENCIA,
      FASES_VIVAS,
    );

    expect(problemas).toContainEqual(expect.stringContaining('não está no cronograma'));
  });

  it('cobra o rótulo que o candidato vai ler, também nos campos de grupo', () => {
    const problemas = problemasDoFormulario(
      formularioCom(
        inscricaoGravada({
          itens: [item('PCD', 0, 'S1', { apresentacao: apresentacaoDoCampo('  ', 'SIM_OU_NAO') })],
        }),
      ),
      NENHUMA_EXIGENCIA,
      FASES_VIVAS,
    );

    expect(problemas).toContainEqual(expect.stringContaining('rótulo'));
  });
});

describe('campos cujo domínio sai do atendimento especializado', () => {
  const semOferta = { condicoes: [], recursos: [], tiposDeficiencia: [] };
  const comCampos = (...campos: readonly [string, string][]) =>
    formularioCom(
      inscricaoGravada({
        itens: campos.map(([codigo, tipo], i) =>
          item(codigo, i, 'S1', { apresentacao: apresentacaoDoCampo(codigo, tipo) }),
        ),
      }),
    );

  it('acusa a condição de atendimento sem valor nenhum ofertado, e não o tipo de deficiência, que vem do cadastro', () => {
    const formulario = comCampos(
      ['TIPO_DEFICIENCIA', 'ESCOLHA_MULTIPLA'],
      ['CONDICAO_ATENDIMENTO', 'ESCOLHA_UNICA'],
    );

    expect(camposSemValoresOfertados(formulario, semOferta)).toEqual(['a condição de atendimento']);
  });

  it('acusa o recurso de acessibilidade perguntado como seleção com a oferta sem recursos', () => {
    const formulario = comCampos(['RECURSO_ACESSIBILIDADE', 'ESCOLHA_MULTIPLA']);

    expect(camposSemValoresOfertados(formulario, semOferta)).toEqual([
      'o recurso de acessibilidade',
    ]);
  });

  it('cala o recurso de acessibilidade com ao menos um recurso ofertado, ou fora de seleção', () => {
    const comRecurso = { ...semOferta, recursos: [{ id: 'r1', codigo: 'LIBRAS', nome: 'Libras' }] };

    expect(
      camposSemValoresOfertados(
        comCampos(['RECURSO_ACESSIBILIDADE', 'ESCOLHA_MULTIPLA']),
        comRecurso,
      ),
    ).toEqual([]);
    expect(
      camposSemValoresOfertados(comCampos(['RECURSO_ACESSIBILIDADE', 'TEXTO']), semOferta),
    ).toEqual([]);
  });

  it('acusa também o campo perguntado em outro formulário do processo', () => {
    const habilitacao = inscricaoGravada({
      itens: [
        item('CONDICAO_ATENDIMENTO', 0, 'S1', {
          apresentacao: apresentacaoDoCampo('CONDICAO_ATENDIMENTO', 'ESCOLHA_MULTIPLA'),
        }),
      ],
    });
    const formulario = formularioCom(inscricaoGravada(), {}, [
      formularioDoRascunho(habilitacao, { codigo: 'HABILITACAO', faseCodigo: 'HABILITACAO' }),
    ]);

    expect(camposSemValoresOfertados(formulario, semOferta)).toEqual(['a condição de atendimento']);
  });

  it('cala quando a oferta declara ao menos um valor, ou quando o campo não é de seleção', () => {
    const comOferta = { ...semOferta, condicoes: [{ id: 'c1', codigo: 'PCD', nome: 'PcD' }] };

    expect(
      camposSemValoresOfertados(comCampos(['CONDICAO_ATENDIMENTO', 'ESCOLHA_UNICA']), comOferta),
    ).toEqual([]);
    expect(
      camposSemValoresOfertados(comCampos(['CONDICAO_ATENDIMENTO', 'TEXTO']), semOferta),
    ).toEqual([]);
  });
});
