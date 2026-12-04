import { describe, expect, it } from 'vitest';

import {
  campoDaRecusaNaTela,
  camposAlterados,
  recusaAoGravarODesempate,
  recusasNosCampos,
} from './recusas-do-desempate';
import { AREAS_OFICIAIS, criterio } from './quadro-do-desempate.testing';

describe('recusaAoGravarODesempate', () => {
  const PREFIXO = 'uniplus.selecao.processo_seletivo.';
  const criterios = [criterio(['REDACAO']), criterio(['MATEMATICA', 'REDACAO'])];
  const rotulo = (codigo: string) =>
    AREAS_OFICIAIS.find((area) => area.codigo === codigo)?.rotulo ?? codigo;

  it('diz o critério e a área que o campo aponta', () => {
    expect(
      recusaAoGravarODesempate(
        { field: 'criterios[1].areas[0]', code: `${PREFIXO}desempate_area_enem_fora_do_quadro` },
        criterios,
        rotulo,
      ),
    ).toBe(
      'Critério de desempate 2: a área Matemática não é comum a todos os grupos da resolução de Peso por Área.',
    );
  });

  it('a área citada por outro critério diz qual é o outro', () => {
    expect(
      recusaAoGravarODesempate(
        { field: 'criterios[1].areas[1]', code: `${PREFIXO}area_enem_citada_por_outro_criterio` },
        criterios,
        rotulo,
      ),
    ).toBe('Critério de desempate 2: a área Redação já é citada pelo critério 1.');
  });

  it('a área repetida no mesmo critério continua "repetida"', () => {
    expect(
      recusaAoGravarODesempate(
        {
          field: 'criterios[0].areas[0]',
          code: 'uniplus.selecao.criterio_desempate.area_repetida',
        },
        criterios,
        rotulo,
      ),
    ).toBe(
      'Critério de desempate 1: a área Redação aparece mais de uma vez na ordem de desempate.',
    );
  });

  it('sem critério no campo, a frase começa pela maiúscula e fala de uma das áreas', () => {
    expect(
      recusaAoGravarODesempate(
        { field: 'criterios', code: `${PREFIXO}area_enem_citada_por_outro_criterio` },
        criterios,
        rotulo,
      ),
    ).toBe('Uma das áreas já é citada por outro critério de desempate.');
  });

  it('leva ao critério a recusa sem tratamento próprio de predicado incompleto, pela mensagem da API', () => {
    expect(
      recusaAoGravarODesempate(
        {
          field: 'classificacao.criterios[1].parametros.dado',
          code: 'uniplus.selecao.criterio_desempate.predicado_dado_incompleto',
          message: 'Dado, operador e valor são obrigatórios para o critério.',
        },
        criterios,
        rotulo,
      ),
    ).toBe('Critério de desempate 2: Dado, operador e valor são obrigatórios para o critério.');
  });

  it('soma a recusa do dado e a da área, cada uma no critério dela', () => {
    const erros = [
      { field: 'criterios[0].parametros.dado', code: 'x.y', message: 'Dado não coletado' },
      { field: 'criterios[1].areas[0]', code: `${PREFIXO}desempate_area_enem_fora_do_quadro` },
    ];

    expect(erros.map((erro) => recusaAoGravarODesempate(erro, criterios, rotulo))).toEqual([
      'Critério de desempate 1: Dado não coletado.',
      'Critério de desempate 2: a área Matemática não é comum a todos os grupos da resolução de Peso por Área.',
    ]);
  });

  it('sem mensagem, a recusa do dado cai no texto geral da tela', () => {
    expect(
      recusaAoGravarODesempate(
        { field: 'criterios[0].parametros.dado', code: 'x.y', message: ' ' },
        criterios,
        rotulo,
      ),
    ).toBeNull();
  });

  it('devolve null para o code que a tela não explica', () => {
    expect(
      recusaAoGravarODesempate({ field: 'criterios[0]', code: 'outro' }, criterios, rotulo),
    ).toBeNull();
  });
});

describe('recusas junto dos campos dos critérios', () => {
  const criterios = [criterio(['REDACAO'])];
  const rotulo = (codigo: string) => codigo;

  it('reconhece o campo pelo último nome conhecido do caminho, com ou sem prefixo', () => {
    expect(campoDaRecusaNaTela('$.criterios[0].regra.codigo', criterios)).toEqual({
      indice: 0,
      campo: 'regra',
    });
    expect(campoDaRecusaNaTela('criterios[0].parametros.areas[1]', criterios)?.campo).toBe('areas');
  });

  it('não leva ao campo a recusa de um campo que a regra do critério não mostra', () => {
    expect(campoDaRecusaNaTela('criterios[0].parametros.etapaRef', criterios)).toBeNull();
    expect(campoDaRecusaNaTela('criterios[0]', criterios)).toBeNull();
    expect(campoDaRecusaNaTela('criterios[3].areas', criterios)).toBeNull();
    expect(campoDaRecusaNaTela('criterios[0].areas[0].desconhecido', criterios)).toBeNull();
  });

  it('junta as causas do mesmo campo e usa a mensagem da API para o código desconhecido', () => {
    const recusas = recusasNosCampos(
      [
        { field: 'criterios[0].areas', code: 'a', message: 'Primeira.' },
        { field: 'criterios[0].areas[0]', code: 'b', message: 'Segunda.' },
      ],
      criterios,
      rotulo,
    );

    expect(recusas.get(0)?.get('areas')).toBe('Primeira. Segunda.');
  });

  const REPETIDA = 'uniplus.selecao.criterio_desempate.area_repetida';

  it('com uma causa só do código no campo, usa a frase da tela', () => {
    const erros = [{ field: 'criterios[0].areas[0]', code: REPETIDA, message: 'Da API.' }];

    const texto = recusasNosCampos(erros, criterios, rotulo).get(0)?.get('areas');

    expect(texto).toBe('A área REDACAO aparece mais de uma vez na ordem de desempate.');
  });

  it('com duas causas do mesmo código no campo, mostra a mensagem da API de cada uma', () => {
    const erros = [
      { field: 'criterios[0].areas[0]', code: REPETIDA, message: 'Primeira da API.' },
      { field: 'criterios[0].areas[1]', code: REPETIDA, message: 'Segunda da API.' },
    ];

    const texto = recusasNosCampos(erros, criterios, rotulo).get(0)?.get('areas');

    expect(texto).toBe('Primeira da API. Segunda da API.');
  });

  it('não devolve campo para um nome que a tela não mostra', () => {
    expect(camposAlterados({ ordem: 1, areas: [] })).toEqual(['areas']);
  });

  it('diz que campos uma alteração do critério muda', () => {
    expect(camposAlterados({ dado: 'X', operador: 'IGUAL', areas: [] })).toEqual([
      'condicao',
      'areas',
    ]);
  });
});
