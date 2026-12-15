import { describe, expect, it } from 'vitest';
import type {
  DocumentoDaConfiguracao,
  DocumentoDaConfiguracaoBanca,
} from '@uniplus/shared-data/selecao';
import { diferencasDasBancas } from './diferencas-das-bancas';

const banca: DocumentoDaConfiguracaoBanca = {
  chave: 'banca',
  tipoBancaCodigo: 'DOCUMENTAL',
  tipoBancaNome: 'Documental',
};

function documento(
  bancas: readonly DocumentoDaConfiguracaoBanca[],
  recurso = { prazoValor: 2 },
): DocumentoDaConfiguracao {
  return {
    formato: 'uniplus.selecao.configuracao',
    versaoFormato: 1,
    cronograma: {
      fases: [
        {
          chave: 'fase',
          tipoFaseCodigo: 'HABILITACAO',
          tipoFaseNome: 'Habilitação',
          noMesmoMomentoDaAnterior: false,
          bancasRequeridas: bancas,
          regraRecurso: recurso,
        },
      ],
    },
  } as DocumentoDaConfiguracao;
}

describe('Diferenças de bancas e recurso', () => {
  it('identifica inclusão, retirada e ausência de mudanças', () => {
    expect(diferencasDasBancas(documento([]), documento([banca]))[0].estado).toBe('incluida');
    expect(diferencasDasBancas(documento([banca]), documento([]))[0].estado).toBe('retirada');
    expect(diferencasDasBancas(documento([banca]), documento([banca]))).toEqual([]);
  });

  it.each([
    ['tipoBancaCodigo', 'OUTRA'],
    ['consequenciaDaAusencia', 'ELIMINACAO'],
    ['limiteDeCadastrosPorAvaliador', 30],
    ['formaDeAtribuicaoAosAvaliadores', 'MANUAL'],
    ['modalidadesDaConvocacao', ['MODALIDADE']],
  ])('identifica alteração de %s', (campo, valor) => {
    const alterada = { ...banca, [campo]: valor } as DocumentoDaConfiguracaoBanca;
    expect(diferencasDasBancas(documento([banca]), documento([alterada]))[0].campos[0].campo).toBe(
      campo,
    );
  });

  it.each([
    ['modo', 'ATO_INDIVIDUAL'],
    ['integrantes', 3],
    ['faixaDeIntegrantes', { minimo: 2, maximo: 4 }],
    ['temVicePresidente', true],
    ['suplentes', 2],
    ['quorum', 2],
    ['criterio', 'UNANIMIDADE'],
    ['desempate', 'NOVA_VOTACAO'],
    ['encerramento', 'TODOS'],
    ['semUnanimidade', 'FAVORAVEL'],
  ])('identifica alteração da regra: %s', (campo, valor) => {
    const alterada = {
      ...banca,
      regraDeDeliberacao: { [campo]: valor },
    } as DocumentoDaConfiguracaoBanca;
    expect(diferencasDasBancas(documento([banca]), documento([alterada]))[0].campos[0].campo).toBe(
      campo,
    );
  });

  it('compara parâmetros do recurso', () => {
    const diferenca = diferencasDasBancas(
      documento([banca]),
      documento([banca], { prazoValor: 4 }),
    );
    expect(diferenca[0]).toMatchObject({
      estado: 'recurso',
      campos: [{ campo: 'prazoValor', antes: '2', depois: '4' }],
    });
  });

  it.each([
    ['prazoUnidade', 'HORAS'],
    ['admiteInstanciaSuperior', true],
    ['efeitoSuspensivo', 'COM_EFEITO_SUSPENSIVO'],
    ['quemPodeRecorrer', 'TODOS_OS_PARTICIPANTES_DO_ATO'],
    ['formularioCodigo', 'FORMULARIO'],
    ['guardaDaVaga', 'ATE_O_RESULTADO_DEFINITIVO'],
    ['prazoSegundaInstanciaValor', 3],
    ['prazoSegundaInstanciaUnidade', 'HORAS'],
  ])('identifica alteração do recurso: %s', (campo, valor) => {
    const anterior = documento([banca]);
    const atual = documento([banca], { prazoValor: 2, [campo]: valor });
    expect(diferencasDasBancas(anterior, atual)[0].campos[0].campo).toBe(campo);
  });

  it('compara também o recurso de uma etapa', () => {
    const base = {
      ...documento([]),
      etapas: [
        { chave: 'etapa', nome: 'Avaliação', faseChave: 'fase', recursos: [{ prazoValor: 2 }] },
      ],
    } as DocumentoDaConfiguracao;
    const atual = {
      ...base,
      etapas: [{ ...base.etapas?.[0], chave: 'etapa', recursos: [{ prazoValor: 5 }] }],
    } as DocumentoDaConfiguracao;
    expect(diferencasDasBancas(base, atual)[0]).toMatchObject({
      estado: 'recurso',
      parte: { tipo: 'etapa', nome: 'Avaliação' },
      campos: [{ campo: 'prazoValor' }],
    });
  });

  it('identifica a ordem das modalidades', () => {
    const anterior = { ...banca, modalidadesDaConvocacao: ['A', 'B'], desconhecido: 'antes' };
    const atual = { ...banca, modalidadesDaConvocacao: ['B', 'A'], desconhecido: 'depois' };
    expect(diferencasDasBancas(documento([anterior]), documento([atual]))[0].campos[0].campo).toBe(
      'modalidadesDaConvocacao',
    );
  });

  it('não confunde uma banca com a mesma chave em outra fase', () => {
    const base = documento([banca]);
    const fase = base.cronograma?.fases?.[0];
    if (!fase) throw new Error('Fase ausente');
    const atual = {
      ...base,
      cronograma: {
        fases: [
          { ...fase, bancasRequeridas: [] },
          { ...fase, chave: 'outra', bancasRequeridas: [banca] },
        ],
      },
    };
    expect(diferencasDasBancas(base, atual).map((item) => item.estado)).toEqual([
      'retirada',
      'incluida',
    ]);
  });

  it('mantém a retirada na ordem das bancas anteriores', () => {
    const primeira = { ...banca, chave: 'primeira' };
    const segunda = { ...banca, chave: 'segunda' };
    const atual = { ...segunda, limiteDeCadastrosPorAvaliador: 30 };
    expect(
      diferencasDasBancas(documento([primeira, segunda]), documento([atual])).map(
        (item) => item.estado,
      ),
    ).toEqual(['retirada', 'alterada']);
  });
});

it.each([
  [undefined, [], true],
  [[], undefined, true],
  [undefined, ['A'], true],
  [['A'], undefined, true],
  [[], ['A'], true],
  [['A'], [], true],
  [['A'], ['A', 'B'], true],
  [['A', 'B'], ['B', 'A'], true],
  [undefined, undefined, false],
  [[], [], false],
  [['A'], ['A'], false],
])('compara modalidades %s e %s: mudança %s', (antes, depois, mudou) => {
  const anterior = { ...banca, modalidadesDaConvocacao: antes };
  const atual = { ...banca, modalidadesDaConvocacao: depois };
  const diferencas = diferencasDasBancas(documento([anterior]), documento([atual]));
  expect(diferencas.length > 0).toBe(mudou);
});

it('mostra a mudança de modalidades ausentes para lista vazia', () => {
  const atual = { ...banca, modalidadesDaConvocacao: [] };
  const diferencas = diferencasDasBancas(documento([banca]), documento([atual]));
  expect(diferencas[0].campos).toEqual([
    { campo: 'modalidadesDaConvocacao', antes: undefined, depois: [] },
  ]);
});

it('mostra escolha e retirada de motivos no lugar correspondente', () => {
  const base = documento([banca]);
  const motivo = {
    faseChave: 'fase',
    tipoDeDecisaoCodigo: 'HOMOLOGACAO_DAS_INSCRICOES',
    codigo: 'MOTIVO',
    descricao: 'Documento inválido',
  };
  const atual = { ...base, motivosDeDecisao: [motivo] } as DocumentoDaConfiguracao;
  expect(diferencasDasBancas(base, atual)[0].descricao).toContain('Documento inválido');
  expect(diferencasDasBancas(atual, base)[0].descricao).toContain('retirado');
});

it('distingue motivos pela etapa, tipo de decisão e código, ignorando rótulos', () => {
  const base = {
    ...documento([]),
    etapas: [{ chave: 'etapa', nome: 'Avaliação', faseChave: 'fase' }],
  } as DocumentoDaConfiguracao;
  const motivo = {
    faseChave: 'fase',
    tipoDeDecisaoCodigo: 'HOMOLOGACAO_DAS_INSCRICOES',
    codigo: 'MOTIVO',
    descricao: 'Motivo original',
  };
  const anterior = { ...base, motivosDeDecisao: [motivo] } as DocumentoDaConfiguracao;
  const apenasRotulo = {
    ...base,
    motivosDeDecisao: [{ ...motivo, descricao: 'Outro nome' }],
  } as DocumentoDaConfiguracao;
  expect(diferencasDasBancas(anterior, apenasRotulo)).toEqual([]);
  const movido = {
    ...base,
    motivosDeDecisao: [{ ...motivo, faseChave: undefined, etapaChave: 'etapa' }],
  } as DocumentoDaConfiguracao;
  expect(diferencasDasBancas(anterior, movido)).toMatchObject([
    { estado: 'motivo', parte: { tipo: 'fase' }, descricao: expect.stringContaining('retirado') },
    { estado: 'motivo', parte: { tipo: 'etapa' }, descricao: expect.stringContaining('incluído') },
  ]);
});
