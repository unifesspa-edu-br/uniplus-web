import { expect, it } from 'vitest';
import {
  FormaDeComprovacaoDaConfiguracao,
  PapelDaPublicacaoPrevista,
  TipoDeDecisaoDoDocumento,
} from '@uniplus/shared-data/selecao';
import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { incorporarConfiguracaoPreparada as incorporar } from './incorporar-configuracao-preparada';

function incorporarConfiguracaoPreparada(
  base: DocumentoDaConfiguracao,
  preparada: DocumentoDaConfiguracao,
) {
  return incorporar(base, base, preparada);
}

function documento(partes: Partial<DocumentoDaConfiguracao> = {}): DocumentoDaConfiguracao {
  return { formato: 'uniplus.selecao.configuracao', versaoFormato: 1, ...partes };
}

it('ignora somente os campos de leitura do contrato em seu contexto', () => {
  const base = documento({
    identificacao: { nome: 'Edital', tipoProcessoNome: 'Anterior' },
    fada: { aplica: false, descricao: 'Anterior' },
  });
  const preparada = documento({
    identificacao: { nome: 'Edital', tipoProcessoNome: 'Novo' },
    fada: { aplica: false, descricao: 'Nova' },
  });
  const resultado = incorporarConfiguracaoPreparada(base, preparada);
  expect('deixadoDeFora' in resultado && resultado.deixadoDeFora).toEqual([]);
});

it('mantém na comparação campos editáveis com nomes também usados em descritivos', () => {
  const base = documento({ formularios: [{ codigo: 'ANTIGO', titulo: 'Publicado' }] });
  const preparada = documento({ formularios: [{ codigo: 'ANTIGO', titulo: 'Alterado' }] });
  const resultado = incorporarConfiguracaoPreparada(base, preparada);
  expect('deixadoDeFora' in resultado && resultado.deixadoDeFora).toEqual(['Formulários']);
});

it('incorpora regra com referências compartilhadas entre base e inclusão', () => {
  const antiga = { chave: 'antiga', faseChave: 'anterior', obrigatorio: true };
  const nova = { chave: 'nova', faseChave: 'seguinte', obrigatorio: true };
  const regra = {
    forma: FormaDeComprovacaoDaConfiguracao.TODOS_OS_ITENS,
    itens: [
      { forma: FormaDeComprovacaoDaConfiguracao.DOCUMENTO, exigenciaChave: 'antiga' },
      { forma: FormaDeComprovacaoDaConfiguracao.DOCUMENTO, exigenciaChave: 'nova' },
    ],
  };
  const base = documento({
    documentosExigidos: { exigencias: [antiga], regrasDeComprovacao: [regra.itens[0]] },
  });
  const preparada = documento({
    cronograma: {
      fases: [{ chave: 'seguinte', tipoFaseCodigo: 'ANALISE', noMesmoMomentoDaAnterior: false }],
    },
    documentosExigidos: { exigencias: [nova], regrasDeComprovacao: [regra] },
  });
  const resultado = incorporarConfiguracaoPreparada(base, preparada);
  expect(
    'documento' in resultado && resultado.documento.documentosExigidos?.regrasDeComprovacao,
  ).toEqual([regra.itens[0], regra]);
});

it('recusa referência ausente no conjunto aceito', () => {
  const preparada = documento({ etapas: [{ chave: 'nova', faseChave: 'ausente' }] });
  expect(incorporarConfiguracaoPreparada(documento(), preparada)).toEqual({
    recusas: [
      'O arquivo menciona uma informação que não foi encontrada. Confira as informações relacionadas ou escolha outro arquivo.',
    ],
  });
});

it('reúne todas as recusas independentes na sequência completa', () => {
  const base = documento({ identificacao: { identificadorLegivel: 'um' } });
  const preparada = documento({
    versaoFormato: 2 as unknown as 1,
    identificacao: { identificadorLegivel: 'outro' },
    etapas: [{ chave: 'nova', faseChave: 'ausente' }, { chave: 'nova' }],
  });
  expect(incorporarConfiguracaoPreparada(base, preparada)).toEqual({
    recusas: [
      'Não foi possível usar este arquivo. Escolha um arquivo de configuração compatível.',
      'O documento pertence a outro processo.',
      'Dois itens usam o mesmo identificador interno. Corrija o arquivo e envie novamente.',
      'O arquivo menciona uma informação que não foi encontrada. Confira as informações relacionadas ou escolha outro arquivo.',
    ],
  });
});

it('recusa regra que combina exigência incorporada e referência ausente', () => {
  const preparada = documento({
    cronograma: {
      fases: [{ chave: 'nova', tipoFaseCodigo: 'ANALISE', noMesmoMomentoDaAnterior: false }],
    },
    documentosExigidos: {
      exigencias: [{ chave: 'presente', faseChave: 'nova', obrigatorio: true }],
      regrasDeComprovacao: [
        {
          forma: FormaDeComprovacaoDaConfiguracao.TODOS_OS_ITENS,
          itens: [
            { forma: FormaDeComprovacaoDaConfiguracao.DOCUMENTO, exigenciaChave: 'presente' },
            { forma: FormaDeComprovacaoDaConfiguracao.DOCUMENTO, exigenciaChave: 'ausente' },
          ],
        },
      ],
    },
  });
  expect(incorporarConfiguracaoPreparada(documento(), preparada)).toEqual({
    recusas: [
      'O arquivo menciona uma informação que não foi encontrada. Confira as informações relacionadas ou escolha outro arquivo.',
    ],
  });
});

it('recusa exigência que aponta para formulário não incorporado', () => {
  const preparada = documento({
    cronograma: {
      fases: [{ chave: 'nova', tipoFaseCodigo: 'ANALISE', noMesmoMomentoDaAnterior: false }],
    },
    documentosExigidos: {
      exigencias: [
        { chave: 'exigencia', faseChave: 'nova', formularioCodigo: 'AUSENTE', obrigatorio: true },
      ],
    },
  });
  expect(incorporarConfiguracaoPreparada(documento(), preparada)).toEqual({
    recusas: [
      'O arquivo menciona uma informação que não foi encontrada. Confira as informações relacionadas ou escolha outro arquivo.',
    ],
  });
});

it('incorpora formulário citado pela regra de recurso da fase nova', () => {
  const preparada = documento({
    cronograma: {
      fases: [
        {
          chave: 'nova',
          tipoFaseCodigo: 'ANALISE',
          noMesmoMomentoDaAnterior: false,
          regraRecurso: { formularioCodigo: 'RECURSO' },
        },
      ],
    },
    formularios: [{ codigo: 'RECURSO' }],
  });
  const resultado = incorporarConfiguracaoPreparada(documento(), preparada);
  expect('documento' in resultado && resultado.documento.formularios).toEqual([
    { codigo: 'RECURSO' },
  ]);
});

it('incorpora formulário citado por exigência de fase nova', () => {
  const formulario = { codigo: 'FORMULARIO' };
  const preparada = documento({
    cronograma: {
      fases: [{ chave: 'nova', tipoFaseCodigo: 'ANALISE', noMesmoMomentoDaAnterior: false }],
    },
    documentosExigidos: {
      exigencias: [
        {
          chave: 'exigencia',
          faseChave: 'nova',
          formularioCodigo: 'FORMULARIO',
          obrigatorio: true,
        },
      ],
    },
    formularios: [formulario],
  });
  const resultado = incorporarConfiguracaoPreparada(documento(), preparada);
  expect('documento' in resultado && resultado.documento.formularios).toEqual([formulario]);
});

it('recusa ato de referência ausente na fase incorporada', () => {
  const preparada = documento({
    cronograma: {
      fases: [
        {
          chave: 'nova',
          tipoFaseCodigo: 'ANALISE',
          noMesmoMomentoDaAnterior: false,
          regraRecurso: { publicacaoDeReferenciaAtoCodigo: 'AUSENTE' },
        },
      ],
    },
  });
  expect(incorporarConfiguracaoPreparada(documento(), preparada)).toEqual({
    recusas: [
      'O arquivo menciona uma informação que não foi encontrada. Confira as informações relacionadas ou escolha outro arquivo.',
    ],
  });
});

it('não recusa referência ausente em regra deixada de fora', () => {
  const preparada = documento({
    documentosExigidos: {
      regrasDeComprovacao: [
        { forma: FormaDeComprovacaoDaConfiguracao.DOCUMENTO, exigenciaChave: 'ausente' },
      ],
    },
  });
  const resultado = incorporarConfiguracaoPreparada(documento(), preparada);
  expect('documento' in resultado).toBe(true);
});

it('avisa sobre regra de comprovação publicada alterada', () => {
  const base = documento({
    documentosExigidos: {
      regrasDeComprovacao: [
        { forma: FormaDeComprovacaoDaConfiguracao.DOCUMENTO, exigenciaChave: 'antiga' },
      ],
    },
  });
  const preparada = documento({
    documentosExigidos: {
      regrasDeComprovacao: [
        { forma: FormaDeComprovacaoDaConfiguracao.DOCUMENTO, exigenciaChave: 'outra' },
      ],
    },
  });
  const resultado = incorporarConfiguracaoPreparada(base, preparada);
  expect('deixadoDeFora' in resultado && resultado.deixadoDeFora).toContain(
    'Regras de comprovação',
  );
});

it('avisa sobre motivo publicado alterado', () => {
  const fase = { chave: 'antiga', tipoFaseCodigo: 'ANALISE', noMesmoMomentoDaAnterior: false };
  const motivo = {
    faseChave: 'antiga',
    tipoDeDecisaoCodigo: TipoDeDecisaoDoDocumento.HOMOLOGACAO_DAS_INSCRICOES,
    codigo: 'MOTIVO',
  };
  const base = documento({ cronograma: { fases: [fase] }, motivosDeDecisao: [motivo] });
  const preparada = documento({
    cronograma: { fases: [fase] },
    motivosDeDecisao: [{ ...motivo, justificativaDaInclusao: 'Outra' }],
  });
  const resultado = incorporarConfiguracaoPreparada(base, preparada);
  expect('deixadoDeFora' in resultado && resultado.deixadoDeFora).toContain('Motivos de decisão');
});

it('ignora descritivos somente de leitura de motivo publicado', () => {
  const fase = { chave: 'antiga', tipoFaseCodigo: 'ANALISE', noMesmoMomentoDaAnterior: false };
  const motivo = {
    faseChave: 'antiga',
    tipoDeDecisaoCodigo: TipoDeDecisaoDoDocumento.HOMOLOGACAO_DAS_INSCRICOES,
    codigo: 'MOTIVO',
  };
  const base = documento({
    cronograma: { fases: [fase] },
    motivosDeDecisao: [{ ...motivo, descricao: 'Anterior' }],
  });
  const preparada = documento({
    cronograma: { fases: [fase] },
    motivosDeDecisao: [{ ...motivo, descricao: 'Atual' }],
  });
  const resultado = incorporarConfiguracaoPreparada(base, preparada);
  expect('deixadoDeFora' in resultado && resultado.deixadoDeFora).not.toContain(
    'Motivos de decisão',
  );
});

it.each(['itens', 'grupos'] as const)(
  'recusa página ausente nos %s do formulário incorporado',
  (campo) => {
    const formulario = {
      codigo: 'NOVO',
      faseChave: 'nova',
      [campo]: [{ paginaCodigo: 'ausente' }],
    };
    const preparada = documento({
      cronograma: {
        fases: [{ chave: 'nova', tipoFaseCodigo: 'ANALISE', noMesmoMomentoDaAnterior: false }],
      },
      formularios: [formulario],
    });
    expect(incorporarConfiguracaoPreparada(documento(), preparada)).toEqual({
      recusas: [
        'O arquivo menciona uma informação que não foi encontrada. Confira as informações relacionadas ou escolha outro arquivo.',
      ],
    });
  },
);

it('recusa ato ausente na regra de recurso de etapa incorporada', () => {
  const preparada = documento({
    etapas: [{ chave: 'nova', recursos: [{ publicacaoDeReferenciaAtoCodigo: 'ausente' }] }],
  });
  expect(incorporarConfiguracaoPreparada(documento(), preparada)).toEqual({
    recusas: [
      'O arquivo menciona uma informação que não foi encontrada. Confira as informações relacionadas ou escolha outro arquivo.',
    ],
  });
});

it('recusa item de avaliação ausente no procedimento da etapa', () => {
  const preparada = documento({
    etapas: [
      {
        chave: 'nova',
        recursos: [
          {
            procedimentosDeRecurso: [
              {
                tipoDeDecisao: TipoDeDecisaoDoDocumento.NOTA_DA_ETAPA,
                regra: {},
                alvo: { itemDeAvaliacaoChave: 'ausente' },
              },
            ],
          },
        ],
      },
    ],
  });
  expect(incorporarConfiguracaoPreparada(documento(), preparada)).toEqual({
    recusas: [
      'O arquivo menciona uma informação que não foi encontrada. Confira as informações relacionadas ou escolha outro arquivo.',
    ],
  });
});

it('recusa ato ausente no resultado de homologação da fase', () => {
  const preparada = documento({
    cronograma: {
      fases: [
        {
          chave: 'nova',
          tipoFaseCodigo: 'ANALISE',
          noMesmoMomentoDaAnterior: false,
          regraDeHomologacao: { resultadoAtoCodigo: 'ausente' },
        },
      ],
    },
  });
  expect(incorporarConfiguracaoPreparada(documento(), preparada)).toEqual({
    recusas: [
      'O arquivo menciona uma informação que não foi encontrada. Confira as informações relacionadas ou escolha outro arquivo.',
    ],
  });
});

it('aceita ato preliminar da fase na regra de recurso da etapa', () => {
  const fase = {
    chave: 'fase',
    tipoFaseCodigo: 'ANALISE',
    noMesmoMomentoDaAnterior: false,
    publicacoesPrevistas: [{ atoCodigo: 'ATO', papel: PapelDaPublicacaoPrevista.PRELIMINAR }],
  };
  const preparada = documento({
    cronograma: { fases: [fase] },
    etapas: [
      { chave: 'nova', faseChave: 'fase', recursos: [{ publicacaoDeReferenciaAtoCodigo: 'ATO' }] },
    ],
  });
  expect('documento' in incorporarConfiguracaoPreparada(documento(), preparada)).toBe(true);
});

it('avisa sem recusar referência ausente em formulário publicado deixado de fora', () => {
  const base = documento({ formularios: [{ codigo: 'ANTIGO' }] });
  const preparada = documento({
    formularios: [{ codigo: 'ANTIGO', itens: [{ codigoDoDado: 'DADO', paginaCodigo: 'ausente' }] }],
  });
  const resultado = incorporarConfiguracaoPreparada(base, preparada);
  expect('deixadoDeFora' in resultado && resultado.deixadoDeFora).toContain('Formulários');
});
