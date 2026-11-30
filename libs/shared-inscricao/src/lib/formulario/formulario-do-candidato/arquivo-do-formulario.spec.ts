import { lerArquivoDoFormulario } from './arquivo-do-formulario';
import type { FormularioDoCandidato } from './formulario-do-candidato.model';
import { apresentacaoDaPagina, campoApresentado } from './formularios-de-exemplo.testing';
import { interpretarFormulario } from './interpretador/interpretador';

const casos = import.meta.glob<Record<string, unknown>>('./interpretador/casos/*.json', {
  eager: true,
  import: 'default',
});

const BASE = {
  regras: {},
  paginas: [],
  termos: [],
  coleta: { itens: [], grupos: [] },
  pressupostos: { dados: [] },
};
const APRESENTACAO = {
  rotulo: 'Parentesco',
  tipoDeCampo: { codigo: 'ESCOLHA_UNICA', rotulo: 'Escolha única' },
  pedirConfirmacao: false,
};
const OCORRENCIAS = { minimo: 0, incluiCandidato: false };
const SEMPRE = { obrigatoriedade: { tipo: 'SEMPRE' } };

describe('arquivo importado no simulador', () => {
  it('recusa tipo de restrição desconhecido nas regras importadas', () => {
    const item = { dadoCodigo: 'CAMPO', regras: { ...SEMPRE, restricoes: [{ tipo: 'OUTRO' }] } };
    const regras = { paginas: [{ codigo: 'DADOS', itens: [item] }] };

    expect(lerArquivoDoFormulario(JSON.stringify({ regras }))).toEqual({
      valido: false,
      caminho: 'regras.paginas[0].itens[0].regras.restricoes[0].tipo',
      mensagem:
        'O tipo da restrição é FAIXA_NUMERICA, TAMANHO_TEXTO, OPCOES_PERMITIDAS, OPCOES_DAS_RESPOSTAS, MUNICIPIOS_DA_UF ou FAIXA_DE_DATA.',
    });
  });

  it('recusa formato desconhecido nas regras importadas', () => {
    const item = { dadoCodigo: 'CAMPO', regras: SEMPRE, formato: 'INVENTADO' };
    const regras = { paginas: [{ codigo: 'DADOS', itens: [item] }] };

    expect(lerArquivoDoFormulario(JSON.stringify({ regras }))).toEqual({
      valido: false,
      caminho: 'regras.paginas[0].itens[0].formato',
      mensagem: "O formato de texto 'INVENTADO' não é do vocabulário do catálogo.",
    });
  });

  it('o arquivo fora da forma é recusado com o caminho do problema, antes de qualquer interpretação', () => {
    expect(
      lerArquivoDoFormulario(
        '{"regras": {}, "coleta": {"itens": [], "grupos": []}, "paginas": "x"}',
      ),
    ).toEqual({
      valido: false,
      caminho: 'paginas',
      mensagem: expect.any(String),
    });
    expect(lerArquivoDoFormulario('{').valido).toBe(false);
  });

  it('as regras do arquivo são conferidas antes de montar a apresentação, com o caminho dentro delas', () => {
    expect(lerArquivoDoFormulario('{"regras": {"paginas": {}}}')).toEqual({
      valido: false,
      caminho: 'regras.paginas',
      mensagem: expect.any(String),
    });
  });

  it('o elemento da apresentação fora da forma é recusado com o caminho dele', () => {
    const arquivo = { ...BASE, coleta: { itens: [null], grupos: [] } };

    expect(lerArquivoDoFormulario(JSON.stringify(arquivo))).toMatchObject({
      valido: false,
      caminho: 'coleta.itens[0]',
    });
  });

  it('o tipo do campo em texto, sem o código e o rótulo da resposta da API, é recusado com o caminho dele', () => {
    const subitem = {
      dadoCodigo: 'PARENTESCO_MEMBRO_FAMILIA',
      ordem: 0,
      apresentacao: { ...APRESENTACAO, tipoDeCampo: 'ESCOLHA_UNICA' },
    };
    const arquivo = { ...BASE, coleta: { itens: [subitem], grupos: [] } };

    expect(lerArquivoDoFormulario(JSON.stringify(arquivo))).toMatchObject({
      valido: false,
      caminho: 'coleta.itens[0].apresentacao.tipoDeCampo',
    });
  });

  it('os valores de um subitem de grupo são conferidos, com o caminho dentro do grupo', () => {
    const subitem = {
      dadoCodigo: 'PARENTESCO_MEMBRO_FAMILIA',
      ordem: 0,
      apresentacao: APRESENTACAO,
      valoresSelecionaveis: [null],
    };
    const grupo = { codigo: 'G', ordem: 0, rotulo: 'G', ocorrencias: OCORRENCIAS };
    const arquivo = { ...BASE, coleta: { itens: [], grupos: [{ ...grupo, subitens: [subitem] }] } };

    expect(lerArquivoDoFormulario(JSON.stringify(arquivo))).toMatchObject({
      valido: false,
      caminho: 'coleta.grupos[0].subitens[0].valoresSelecionaveis[0]',
    });
  });

  it('o indicador de inclusão do candidato e a base legal do termo são conferidos', () => {
    const grupo = { codigo: 'G', ordem: 0, rotulo: 'G', ocorrencias: { minimo: 0 }, subitens: [] };
    const termo = {
      codigo: 'T',
      codigoNasRegras: 'T',
      ordem: 0,
      conteudo: { nome: 'T', texto: 'x' },
    };

    const coleta = { itens: [], grupos: [grupo] };
    expect(lerArquivoDoFormulario(JSON.stringify({ ...BASE, coleta }))).toMatchObject({
      valido: false,
      caminho: 'coleta.grupos[0].ocorrencias.incluiCandidato',
    });
    expect(lerArquivoDoFormulario(JSON.stringify({ ...BASE, termos: [termo] }))).toMatchObject({
      valido: false,
      caminho: 'termos[0].conteudo.baseLegal',
    });
  });

  it('as respostas de um caso são conferidas na forma que a simulação lê', () => {
    expect(
      lerArquivoDoFormulario(JSON.stringify({ regras: {}, grupos: { BENS: {} } })),
    ).toMatchObject({ valido: false, caminho: 'grupos.BENS' });
    expect(
      lerArquivoDoFormulario(JSON.stringify({ regras: {}, paginasConcluidas: 1 })),
    ).toMatchObject({ valido: false, caminho: 'paginasConcluidas' });
  });

  it('os pressupostos do formulário importado são conferidos, com o caminho', () => {
    expect(
      lerArquivoDoFormulario(JSON.stringify({ ...BASE, pressupostos: { dados: 'TRABALHA' } })),
    ).toMatchObject({
      valido: false,
      caminho: 'pressupostos.dados',
    });
    expect(
      lerArquivoDoFormulario(
        JSON.stringify({
          ...BASE,
          pressupostos: { dados: [{ dadoCodigo: 'IDADE', calculadoDe: 'DATA_NASCIMENTO' }] },
        }),
      ),
    ).toMatchObject({
      valido: false,
      caminho: 'pressupostos.dados[0].calculadoDe',
    });
  });

  it('o termo de um caso aparece no bloco de revisão e aceite, que o caso não declara', () => {
    const caso = {
      regras: {
        paginas: [],
        termos: [{ codigo: 'VERACIDADE', regras: { obrigatoriedade: { tipo: 'SEMPRE' } } }],
      },
    };
    const lido = lerArquivoDoFormulario(JSON.stringify(caso));

    expect(lido.valido && lido.formulario.paginas.map((e) => e.bloco?.codigo ?? null)).toEqual([
      'REVISAO_E_ACEITE',
    ]);
  });

  it('o caso do corpus abre com a apresentação montada das regras e com as respostas dele', () => {
    const [caso] = Object.values(casos).filter((c) => JSON.stringify(c).includes('TIPO_ENDERECO'));
    const lido = lerArquivoDoFormulario(JSON.stringify(caso));

    expect(lido.valido).toBe(true);
    if (!lido.valido) return;
    expect(
      lido.formulario.coleta.itens.find((c) => c.dadoCodigo === 'TIPO_ENDERECO')?.apresentacao
        .tipoDeCampo.codigo,
    ).toBe('ESCOLHA_UNICA');
    expect(lido.simulacao?.respostas).toEqual({ TIPO_ENDERECO: 'URBANO' });
  });

  it('o campo cujas opções vêm de outras respostas abre como seleção no caso importado', () => {
    const caso = {
      regras: {
        paginas: [
          {
            codigo: 'DADOS',
            itens: [
              {
                dadoCodigo: 'CURSOS',
                regras: { obrigatoriedade: { tipo: 'NUNCA' } },
                oferta: ['MED', 'ENF'],
              },
              {
                dadoCodigo: 'ESPERA',
                regras: {
                  obrigatoriedade: { tipo: 'SEMPRE' },
                  restricoes: [{ tipo: 'OPCOES_DAS_RESPOSTAS', dados: ['CURSOS'] }],
                },
              },
            ],
          },
        ],
      },
    };
    const lido = lerArquivoDoFormulario(JSON.stringify(caso));

    expect(
      lido.valido &&
        lido.formulario.coleta.itens.find((c) => c.dadoCodigo === 'ESPERA')?.apresentacao
          .tipoDeCampo.codigo,
    ).toBe('ESCOLHA_UNICA');
  });

  it('o tipo do campo de um caso sai das condições que o citam, inclusive as de grupo', () => {
    const caso = {
      regras: {
        paginas: [
          {
            codigo: 'DADOS',
            itens: [
              { dadoCodigo: 'TEM_DEPENDENTES', regras: SEMPRE },
              { dadoCodigo: 'IDADE', regras: SEMPRE },
              {
                dadoCodigo: 'RESPONSAVEL',
                regras: {
                  ...SEMPRE,
                  exibicao: [[{ dado: 'IDADE', operador: 'MENOR_IGUAL', valor: 17 }]],
                },
              },
            ],
            grupos: [
              {
                codigo: 'DEPENDENTES',
                ocorrencias: { minimo: 0, incluiCandidato: false },
                regras: {
                  ...SEMPRE,
                  exibicao: [[{ dado: 'TEM_DEPENDENTES', operador: 'IGUAL', valor: true }]],
                },
                subitens: [],
              },
            ],
          },
        ],
      },
    };
    const lido = lerArquivoDoFormulario(JSON.stringify(caso));
    const tipo = (dado: string): string | undefined =>
      lido.valido
        ? lido.formulario.coleta.itens.find((c) => c.dadoCodigo === dado)?.apresentacao.tipoDeCampo
            .codigo
        : undefined;

    expect([tipo('TEM_DEPENDENTES'), tipo('IDADE')]).toEqual(['SIM_OU_NAO', 'NUMERO']);
  });

  it('o formulário exportado, importado de volta, produz a mesma simulação', () => {
    const formulario: FormularioDoCandidato = {
      paginas: [
        {
          codigo: 'DADOS',
          codigoNasRegras: 'DADOS',
          ordem: 0,
          tipo: { codigo: 'SECAO' },
          apresentacao: apresentacaoDaPagina('Dados'),
        },
      ],
      termos: [],
      coleta: { itens: [campoApresentado('IDADE', 'Idade', 'NUMERO')], grupos: [] },
      pressupostos: { dados: [] },
      regras: {
        paginas: [
          {
            codigo: 'DADOS',
            itens: [
              {
                dadoCodigo: 'IDADE',
                regras: { ...SEMPRE, restricoes: [{ tipo: 'FAIXA_NUMERICA', minimo: 16 }] },
              },
            ],
          },
        ],
      },
    };
    const simulacao = { respostas: { IDADE: 15 } };

    const lido = lerArquivoDoFormulario(JSON.stringify(formulario));

    expect(lido.valido && lido.formulario).toEqual(formulario);
    expect(lido.valido && interpretarFormulario(lido.formulario.regras, simulacao)).toEqual(
      interpretarFormulario(formulario.regras, simulacao),
    );
  });
});
