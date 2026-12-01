import type {
  FormularioApresentado,
  TipoRestricaoValorCodigo,
} from '@uniplus/shared-data/configuracao';
import type { JsonDaApi } from '@uniplus/shared-e2e';

type Formulario = JsonDaApi<FormularioApresentado>;
type Pagina = Formulario['paginas'][number];
type Campo = Formulario['coleta']['itens'][number];
type Grupo = Formulario['coleta']['grupos'][number];
type TipoDeCampo = Campo['apresentacao']['tipoDeCampo'];

const SEMPRE = { tipo: 'SEMPRE', predicado: null };

const CONDICAO_DA_ALDEIA = { dado: 'TIPO_ENDERECO', operador: 'IGUAL', valor: 'ALDEIA' };

const OCORRENCIAS_DA_COMPOSICAO = { minimo: 1, maximo: 3, incluiCandidato: false };

type Condicao = Record<string, unknown>;

const TIPOS_DE_CAMPO = {
  ESCOLHA_UNICA: { codigo: 'ESCOLHA_UNICA', rotulo: 'Escolha única' },
  TEXTO: { codigo: 'TEXTO', rotulo: 'Texto' },
  NUMERO: { codigo: 'NUMERO', rotulo: 'Número' },
} as const satisfies Record<string, TipoDeCampo>;

const PAGINA_DO_TIPO_SECAO: Pagina['tipo'] = { codigo: 'SECAO', rotulo: 'Seção' };

function apresentacaoDoCampo(
  rotulo: string,
  tipoDeCampo: TipoDeCampo,
  ajuda: string | null = null,
): Campo['apresentacao'] {
  return { rotulo, tipoDeCampo, ajuda, pedirConfirmacao: false };
}

function secao(codigo: string, ordem: number, titulo: string, descricao: string | null): Pagina {
  return {
    codigo,
    codigoNasRegras: codigo,
    ordem,
    tipo: PAGINA_DO_TIPO_SECAO,
    bloco: null,
    apresentacao: { titulo, descricao, aviso: null },
  };
}

const ITENS_DA_COLETA: readonly Campo[] = [
  {
    dadoCodigo: 'TIPO_ENDERECO',
    ordem: 0,
    paginaCodigo: 'ENDERECO',
    apresentacao: apresentacaoDoCampo('Tipo de endereço', TIPOS_DE_CAMPO.ESCOLHA_UNICA),
    valoresSelecionaveis: [
      { codigo: 'URBANO', descricao: 'Urbano', ordem: 0 },
      { codigo: 'ALDEIA', descricao: 'Aldeia indígena', ordem: 1 },
    ],
    formato: null,
  },
  {
    dadoCodigo: 'NOME_ALDEIA',
    ordem: 1,
    paginaCodigo: 'ENDERECO',
    apresentacao: apresentacaoDoCampo(
      'Nome da aldeia',
      TIPOS_DE_CAMPO.TEXTO,
      'Como a comunidade é conhecida.',
    ),
    formato: null,
    valoresSelecionaveis: null,
  },
];

const GRUPOS_DA_COLETA: readonly Grupo[] = [
  {
    codigo: 'COMPOSICAO',
    ordem: 0,
    paginaCodigo: 'FAMILIA',
    rotulo: 'Integrante',
    ocorrencias: OCORRENCIAS_DA_COMPOSICAO,
    subitens: [
      {
        dadoCodigo: 'RENDA',
        ordem: 0,
        paginaCodigo: 'FAMILIA',
        apresentacao: apresentacaoDoCampo('Renda mensal', TIPOS_DE_CAMPO.NUMERO),
        formato: null,
        valoresSelecionaveis: null,
      },
    ],
  },
];

function paginaDoEndereco(condicaoDaAldeia: Condicao) {
  const regrasDoItem = { obrigatoriedade: SEMPRE, restricoes: [] };
  return {
    codigo: 'ENDERECO',
    exibicao: null,
    itens: [
      { dadoCodigo: 'TIPO_ENDERECO', oferta: ['ALDEIA', 'URBANO'], regras: regrasDoItem },
      {
        dadoCodigo: 'NOME_ALDEIA',
        regras: { ...regrasDoItem, exibicao: [[condicaoDaAldeia]] },
      },
    ],
    grupos: [],
  };
}

const RENDA_DA_COMPOSICAO = {
  dadoCodigo: 'RENDA',
  regras: {
    obrigatoriedade: SEMPRE,
    restricoes: [{ tipo: 'FAIXA_NUMERICA' satisfies `${TipoRestricaoValorCodigo}`, minimo: 0 }],
  },
};

const GRUPO_DA_COMPOSICAO = {
  codigo: 'COMPOSICAO',
  ocorrencias: OCORRENCIAS_DA_COMPOSICAO,
  regras: { obrigatoriedade: SEMPRE },
  subitens: [RENDA_DA_COMPOSICAO],
};

const PAGINA_DA_FAMILIA = {
  codigo: 'FAMILIA',
  exibicao: null,
  itens: [],
  grupos: [GRUPO_DA_COMPOSICAO],
};

const SECOES: readonly Pagina[] = [
  secao('ENDERECO', 0, 'Endereço', 'Onde você mora.'),
  secao('FAMILIA', 1, 'Composição familiar', null),
];

const SEM_TERMOS_NEM_DERIVACOES = { termos: [], derivacoes: [], agregados: [] };

/**
 * O formulário exportado que o simulador abre, na forma do formulário apresentado: apresentação em
 * `paginas`, o que se pergunta em `coleta`, as regras em `regras` e os dados de fora em `pressupostos`.
 * A condição de exibição do campo da aldeia é a que o caso quer exercitar; o operador fora do
 * vocabulário só cabe por extenso, porque o tipo gerado não o admitiria.
 */
export function formularioDoSimulador(condicaoDaAldeia: Condicao = CONDICAO_DA_ALDEIA) {
  return {
    finalidade: 'INSCRICAO',
    titulo: 'Inscrição',
    paginas: SECOES,
    termos: [],
    coleta: { itens: ITENS_DA_COLETA, grupos: GRUPOS_DA_COLETA },
    regras: {
      paginas: [paginaDoEndereco(condicaoDaAldeia), PAGINA_DA_FAMILIA],
      ...SEM_TERMOS_NEM_DERIVACOES,
    },
    pressupostos: { dados: [] },
  };
}
