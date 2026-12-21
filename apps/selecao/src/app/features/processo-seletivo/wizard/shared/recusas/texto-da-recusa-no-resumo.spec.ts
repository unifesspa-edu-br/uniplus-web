import { describe, expect, it } from 'vitest';

import type { ProblemDetails } from '@uniplus/shared-core/http';

import {
  resumoDaGravacaoRecusada,
  resumoDasCausas,
  textoDaRecusaNoResumo,
} from './texto-da-recusa-no-resumo';

const PAGINAS = 'https://exemplo.unifesspa.edu.br/erros/';

function problema(errors: ProblemDetails['errors']): ProblemDetails {
  return {
    type: `${PAGINAS}uniplus.validacao`,
    code: 'uniplus.validacao',
    title: 'Validação',
    status: 422,
    traceId: '',
    errors,
  };
}

describe('textoDaRecusaNoResumo', () => {
  it('não fabrica código quando a recusa não o traz', () => {
    expect(textoDaRecusaNoResumo({ mensagem: 'Confira os dados.', codigo: '', pagina: null })).toBe(
      'Confira os dados.',
    );
  });

  it('diz a mensagem da API e o código', () => {
    expect(
      textoDaRecusaNoResumo({ mensagem: 'A fase não existe.', codigo: 'uniplus.x', pagina: null }),
    ).toBe('A fase não existe. (código uniplus.x)');
  });

  it('acrescenta a página quando a API a oferece', () => {
    const texto = textoDaRecusaNoResumo({
      mensagem: 'A fase não existe.',
      codigo: 'uniplus.x',
      pagina: 'https://exemplo.unifesspa.edu.br/erros/uniplus.x',
    });

    expect(texto).toBe(
      'A fase não existe. (código uniplus.x; entenda a recusa em https://exemplo.unifesspa.edu.br/erros/uniplus.x)',
    );
  });

  it('usa o lugar informado para identificar a publicação', () => {
    const texto = textoDaRecusaNoResumo({
      lugar: 'Fase — Publicação 2',
      mensagem: 'Sem ato.',
      codigo: 'uniplus.x',
      pagina: null,
    });

    expect(texto).toBe('Fase — Publicação 2: Sem ato. (código uniplus.x)');
  });
});

describe('resumo das causas', () => {
  const campo = { field: 'etapas[0].nome', code: 'uniplus.x', message: 'Nome inválido.' };
  const geral = { code: 'uniplus.y', message: 'Causa geral.' };
  const texto = (mensagem: string, codigo: string) =>
    `${mensagem} (código ${codigo}; entenda a recusa em ${PAGINAS}${codigo})`;

  it('mantém a ordem recebida entre causas gerais e de campo', () => {
    expect(resumoDasCausas(problema([geral, campo]))).toEqual([
      texto('Causa geral.', 'uniplus.y'),
      texto('Nome inválido.', 'uniplus.x'),
    ]);
  });

  it('mostra uma vez a mesma linha de campos sem lugar conhecido', () => {
    expect(resumoDasCausas(problema([campo, { ...campo, field: 'etapas[1].nome' }]))).toEqual([
      texto('Nome inválido.', 'uniplus.x'),
    ]);
  });

  it('mantém as linhas quando os lugares são diferentes', () => {
    const causas = [campo, { ...campo, field: 'etapas[1].nome' }];
    expect(resumoDasCausas(problema(causas), (field) => field)).toEqual([
      `etapas[0].nome: ${texto('Nome inválido.', 'uniplus.x')}`,
      `etapas[1].nome: ${texto('Nome inválido.', 'uniplus.x')}`,
    ]);
  });

  it('mantém na ordem as mensagens diferentes de causas gerais com o mesmo código', () => {
    expect(resumoDasCausas(problema([geral, { ...geral, message: 'Outra causa geral.' }]))).toEqual(
      [texto('Causa geral.', 'uniplus.y'), texto('Outra causa geral.', 'uniplus.y')],
    );
  });

  it('mantém mensagens diferentes para o mesmo campo e código', () => {
    expect(
      resumoDasCausas(problema([campo, { ...campo, message: 'Outro nome inválido.' }])),
    ).toEqual([texto('Nome inválido.', 'uniplus.x'), texto('Outro nome inválido.', 'uniplus.x')]);
  });

  it('mostra uma vez a causa com mesmo campo, código e mensagem', () => {
    expect(resumoDasCausas(problema([campo, { ...campo }]))).toEqual([
      texto('Nome inválido.', 'uniplus.x'),
    ]);
  });

  it('preserva campos diferentes e remove apenas repetições exatas quando solicitado', () => {
    const causas = [campo, { ...campo, field: 'etapas[1].nome' }, { ...campo }];
    expect(resumoDasCausas(problema(causas), () => 'Fase', 'causas recebidas')).toEqual([
      `Fase: ${texto('Nome inválido.', 'uniplus.x')}`,
      `Fase: ${texto('Nome inválido.', 'uniplus.x')}`,
    ]);
  });

  it('distingue campo ausente de campo vazio quando solicitado', () => {
    const causas = [geral, { ...geral, field: '' }, { ...geral }];
    expect(resumoDasCausas(problema(causas), () => undefined, 'causas recebidas')).toEqual([
      texto('Causa geral.', 'uniplus.y'),
      texto('Causa geral.', 'uniplus.y'),
    ]);
  });

  it('mostra o nome do lugar quando conhecido', () => {
    expect(resumoDasCausas(problema([campo, geral]), () => 'Etapa 1')).toEqual([
      `Etapa 1: ${texto('Nome inválido.', 'uniplus.x')}`,
      texto('Causa geral.', 'uniplus.y'),
    ]);
  });

  it('usa o motivo quando não há causas', () => {
    expect(
      resumoDaGravacaoRecusada(problema([]), { doCodigo: null, motivo: () => 'Motivo.' }),
    ).toEqual(['Motivo.']);
  });

  it('prefere o texto do código quando não há causas', () => {
    expect(
      resumoDaGravacaoRecusada(problema(undefined), {
        doCodigo: 'Código.',
        motivo: () => 'Motivo.',
      }),
    ).toEqual(['Código.']);
  });

  it('lista as causas após o texto do código sem usar o detalhe da raiz', () => {
    const resposta = { ...problema([campo]), detail: 'Detalhe da raiz.' };
    expect(
      resumoDaGravacaoRecusada(resposta, { doCodigo: 'Código.', motivo: () => 'Motivo.' }),
    ).toEqual(['Código.', texto('Nome inválido.', 'uniplus.x')]);
  });
});
