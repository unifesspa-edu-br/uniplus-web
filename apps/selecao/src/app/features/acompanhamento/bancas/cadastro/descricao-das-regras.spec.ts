import {
  ConsequenciaDoDescumprimentoCodigo,
  type AnaliseComBancasDto,
  type BancaDaAnaliseDto,
} from '@uniplus/shared-data/selecao';

import { PARAMETROS_DO_RECURSO } from '../../../processo-seletivo/wizard/shared/cronograma-do-servidor.testing';
import { analiseComBancas, bancaCadastrada } from './cadastro-das-bancas.testing';
import { regrasDoEdital } from './descricao-das-regras';

const DUAS = [
  { codigo: 'AC', nome: 'Ampla concorrência' },
  { codigo: 'LB_PPI', nome: 'Renda, pretos, pardos e indígenas' },
];

const ATOS = new Map([['RESULTADO_PRELIMINAR', 'Resultado preliminar']]);

function regra(termo: string, analise: Partial<AnaliseComBancasDto> = {}) {
  const regras = regrasDoEdital(analiseComBancas(analise), ATOS);
  return regras.find((candidata) => candidata.termo === termo);
}

function daBanca(termo: string, banca: Partial<BancaDaAnaliseDto>) {
  return regra(termo, { bancas: [bancaCadastrada(banca)] });
}

describe('regrasDoEdital: modalidades', () => {
  it('lista as modalidades atendidas quando a análise cita mais de uma', () => {
    expect(regra('Modalidades atendidas', { modalidadesAtendidas: DUAS })).toEqual({
      termo: 'Modalidades atendidas',
      texto: 'Somente 2 modalidades',
      itens: ['AC — Ampla concorrência', 'LB_PPI — Renda, pretos, pardos e indígenas'],
    });
  });

  it('não diz «somente» quando a análise atende todas as do processo', () => {
    const todas = { modalidadesAtendidas: DUAS, atendeTodasAsModalidades: true };
    expect(regra('Modalidades atendidas', todas)?.texto).toBe(
      'As 2 modalidades do processo, uma a uma',
    );
  });

  it('diz que o edital não informa quando a lista vem vazia', () => {
    expect(regra('Modalidades atendidas', { modalidadesAtendidas: [] })?.texto).toBe(
      'O edital não informa as modalidades desta banca',
    );
  });
});

describe('regrasDoEdital: banca do edital', () => {
  it('descreve a composição e a forma de decidir declaradas', () => {
    expect(regra('Composição e forma de decidir')?.texto).toBe(
      'De 3 a 7 titulares, 2 suplentes; Ato individual',
    );
  });

  it('diz que a banca não tem regra de deliberação quando o edital não declara', () => {
    const composicao = daBanca('Composição e forma de decidir', { regraDeDeliberacao: null });
    expect(composicao?.texto).toBe('Sem regra de deliberação declarada');
  });

  it('omite só as regras da banca quando a do edital não vem na lista', () => {
    const semADoEdital = { bancas: [bancaCadastrada({ bancaId: 'outra' })] };
    expect(regra('Composição e forma de decidir', semADoEdital)).toBeUndefined();
    expect(regra('Modalidades atendidas', semADoEdital)).toBeDefined();
  });

  it.each([
    [true, 'Permite designar vice-presidente'],
    [false, 'Não permite designar vice-presidente'],
    [undefined, undefined],
  ])('diz o que o edital declara sobre a vice-presidência: %s', (temVicePresidente, texto) => {
    const { regraDeDeliberacao } = bancaCadastrada();
    const declarada = regraDeDeliberacao && { ...regraDeDeliberacao, temVicePresidente };

    expect(daBanca('Vice-presidência', { regraDeDeliberacao: declarada })?.texto).toBe(texto);
  });

  it('só fala de ausência e de recurso nesta banca quando o edital declara', () => {
    expect(daBanca('Recurso nesta banca', {})).toBeUndefined();
    expect(daBanca('Consequência da ausência', {})).toBeUndefined();
  });

  it('diz o que o edital declara sobre o recurso e a ausência', () => {
    const declarada: Partial<BancaDaAnaliseDto> = {
      encerraRecursoNaPrimeiraInstancia: true,
      impedeQuemAvaliouDeJulgarORecurso: true,
      consequenciaDaAusencia: {
        codigo: ConsequenciaDoDescumprimentoCodigo.ELIMINA_DO_PROCESSO,
        rotulo: 'Elimina do processo',
      },
    };
    expect(daBanca('Recurso nesta banca', declarada)?.texto).toBe(
      'O recurso se encerra na 1ª instância. Quem avaliou não julga o recurso.',
    );
    expect(daBanca('Consequência da ausência', declarada)?.texto).toBe('Elimina do processo');
  });
});

describe('regrasDoEdital: recursos da fase e da etapa', () => {
  it('diz os parâmetros do recurso da fase', () => {
    expect(regra('Recurso da fase', { regraDeRecursoDaFase: PARAMETROS_DO_RECURSO })).toEqual({
      termo: 'Recurso da fase',
      texto: 'Prazo de interposição: 2 — Dias úteis',
      itens: [
        'Prazo para recorrer em 2ª instância: 3 — Dias úteis',
        'Efeito suspensivo na 1ª instância: Sem efeito suspensivo',
        'Quem pode recorrer: Cada candidato, contra o próprio resultado',
        `Guarda da vaga em disputa: ${PARAMETROS_DO_RECURSO.guardaDaVaga?.rotulo}`,
      ],
    });
  });

  it('diz que não há 2ª instância quando o edital não a admite', () => {
    const semSegunda = { ...PARAMETROS_DO_RECURSO, admiteInstanciaSuperior: false };
    expect(regra('Recurso da fase', { regraDeRecursoDaFase: semSegunda })?.itens?.[0]).toBe(
      'Não admite 2ª instância',
    );
  });

  it.each([
    ['RESULTADO_PRELIMINAR', 'Recurso da etapa contra Resultado preliminar'],
    ['GABARITO', 'Recurso da etapa contra GABARITO'],
  ])('nomeia o recurso da etapa pelo ato %s', (atoCodigo, termo) => {
    const regrasDeRecursoDaEtapa = [{ atoCodigo, parametros: PARAMETROS_DO_RECURSO }];
    expect(regra(termo, { regrasDeRecursoDaEtapa })).toBeDefined();
  });

  it('sem regra, não afirma nada sobre o recurso da fase ou da etapa', () => {
    const termos = regrasDoEdital(analiseComBancas(), ATOS).map(({ termo }) => termo);
    expect(termos.filter((termo) => termo.startsWith('Recurso'))).toEqual([]);
  });
});
