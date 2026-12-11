import type { CepEncontrado } from '@uniplus/shared-ui/components';

import type { CodigoDoFormato } from '../codigos-do-contrato';
import type {
  ApresentacaoDaPagina,
  ApresentacaoDoCampo,
} from '../editor-de-formulario/modelo/tipos';

import type { CampoApresentado, FormularioDoCandidato } from './formulario-do-candidato.model';
import type {
  GrupoDasRegras,
  ItemDasRegras,
  RegrasDoItemDasRegras,
} from './interpretador/regras-do-formulario';

export const CODIGO_DA_SECAO_DE_DADOS = 'Inscricao:DADOS';

type OutrosDoItem = Partial<Pick<ItemDasRegras, 'oferta' | 'formato'>> &
  Partial<RegrasDoItemDasRegras>;

/** O campo das regras: sempre obrigatório e sem restrição, salvo o que `outros` disser. */
export const itemDasRegras = (dadoCodigo: string, outros: OutrosDoItem = {}): ItemDasRegras => {
  const { oferta, formato, ...regras } = outros;
  return {
    dadoCodigo,
    regras: { obrigatoriedade: { tipo: 'SEMPRE' }, restricoes: [], ...regras },
    oferta,
    formato,
  };
};

/** O grupo das regras: de um a dois integrantes, obrigatório, salvo o que `outros` disser. */
export const grupoDasRegras = (
  codigo: string,
  subitens: ItemDasRegras[],
  outros: Partial<GrupoDasRegras> = {},
): GrupoDasRegras => ({
  codigo,
  ocorrencias: { minimo: 1, maximo: 2, incluiCandidato: false },
  regras: { obrigatoriedade: { tipo: 'SEMPRE' } },
  subitens,
  ...outros,
});

/** O que o campo de exemplo aceita além do rótulo e do tipo; o formato vai só pelo código. */
type OutrosDoCampo = Partial<Omit<CampoApresentado, 'apresentacao' | 'formato'>> &
  Partial<Pick<ApresentacaoDoCampo, 'ajuda' | 'pedirConfirmacao'>> & {
    readonly formato?: CodigoDoFormato;
  };

export const campoApresentado = (
  dadoCodigo: string,
  rotulo: string,
  tipoDeCampo: string,
  { ajuda, pedirConfirmacao = false, formato, ...outros }: OutrosDoCampo = {},
): CampoApresentado => ({
  dadoCodigo,
  ordem: 0,
  apresentacao: { rotulo, tipoDeCampo: { codigo: tipoDeCampo }, ajuda, pedirConfirmacao },
  ...(formato === undefined ? {} : { formato: { codigo: formato } }),
  ...outros,
});

export const apresentacaoDaPagina = (titulo: string): ApresentacaoDaPagina => ({
  titulo,
  descricao: null,
  aviso: null,
});

export const FORMULARIO_DE_ENDERECO_COM_ALDEIA: FormularioDoCandidato = {
  paginas: [
    {
      codigo: 'DADOS',
      codigoNasRegras: CODIGO_DA_SECAO_DE_DADOS,
      ordem: 0,
      tipo: { codigo: 'SECAO' },
      apresentacao: apresentacaoDaPagina('Dados'),
    },
  ],
  termos: [],
  coleta: {
    itens: [
      campoApresentado('TIPO_ENDERECO', 'Tipo de endereço', 'ESCOLHA_UNICA', {
        valoresSelecionaveis: [
          { codigo: 'URBANO', descricao: 'Urbano', ordem: 0 },
          { codigo: 'ALDEIA', descricao: 'Aldeia', ordem: 1 },
        ],
      }),
      campoApresentado('NOME_ALDEIA', 'Nome da aldeia', 'TEXTO', { ordem: 1 }),
    ],
    grupos: [],
  },
  pressupostos: { dados: [] },
  regras: {
    paginas: [
      {
        codigo: CODIGO_DA_SECAO_DE_DADOS,
        itens: [
          itemDasRegras('TIPO_ENDERECO', { oferta: ['ALDEIA', 'URBANO'] }),
          itemDasRegras('NOME_ALDEIA', {
            exibicao: [[{ dado: 'TIPO_ENDERECO', operador: 'IGUAL', valor: 'ALDEIA' }]],
          }),
        ],
      },
    ],
  },
};

export const MUNICIPIO_DE_MARABA = { codigoIbge: '1504208', nome: 'Marabá', uf: 'PA' };
export const CEP_DE_MARABA: CepEncontrado = {
  cep: '68507590',
  tipo: 'Rua',
  logradouro: 'Folha 31',
  complemento: null,
  bairro: 'Nova Marabá',
  distrito: null,
  cidade: 'Marabá',
  codigoIbge: '1504208',
  uf: 'PA',
  latitude: null,
  longitude: null,
  nivelResolucao: 'logradouro',
  origem: 'logradouro',
};
export const FORMULARIO_DE_ENDERECO_RESIDENCIAL: FormularioDoCandidato = {
  ...FORMULARIO_DE_ENDERECO_COM_ALDEIA,
  coleta: {
    itens: [campoApresentado('ENDERECO_RESIDENCIAL', 'Endereço residencial', 'ENDERECO')],
    grupos: [],
  },
  regras: {
    paginas: [{ codigo: CODIGO_DA_SECAO_DE_DADOS, itens: [itemDasRegras('ENDERECO_RESIDENCIAL')] }],
  },
};

export const FORMULARIO_COM_TERMO_DE_VERACIDADE: FormularioDoCandidato = {
  ...FORMULARIO_DE_ENDERECO_COM_ALDEIA,
  coleta: { itens: [], grupos: [] },
  paginas: [
    {
      codigo: 'REVISAO',
      codigoNasRegras: null,
      ordem: 0,
      tipo: { codigo: 'BLOCO' },
      bloco: { codigo: 'REVISAO_E_ACEITE' },
      apresentacao: apresentacaoDaPagina('Revisão e aceite'),
    },
  ],
  termos: [
    {
      codigo: 'VERACIDADE',
      codigoNasRegras: 'Inscricao:VERACIDADE',
      ordem: 0,
      conteudo: { nome: 'Veracidade', texto: 'Declaro.', baseLegal: 'Lei' },
    },
  ],
  regras: {
    paginas: [],
    termos: [{ codigo: 'Inscricao:VERACIDADE', regras: { obrigatoriedade: { tipo: 'SEMPRE' } } }],
  },
};

function termoDeExemplo(codigo: string, ordem: number): FormularioDoCandidato['termos'][number] {
  return {
    codigo,
    codigoNasRegras: `Inscricao:${codigo}`,
    ordem,
    conteudo: { nome: codigo, texto: 'Declaro.', baseLegal: 'Lei' },
  };
}

/** Dois termos obrigatórios, VERACIDADE e LGPD, e um opcional, DIVULGACAO. */
export const FORMULARIO_COM_TERMOS_OBRIGATORIOS_E_OPCIONAL: FormularioDoCandidato = {
  ...FORMULARIO_COM_TERMO_DE_VERACIDADE,
  termos: [
    termoDeExemplo('VERACIDADE', 0),
    termoDeExemplo('LGPD', 1),
    termoDeExemplo('DIVULGACAO', 2),
  ],
  regras: {
    paginas: [],
    termos: [
      { codigo: 'Inscricao:VERACIDADE', regras: { obrigatoriedade: { tipo: 'SEMPRE' } } },
      { codigo: 'Inscricao:LGPD', regras: { obrigatoriedade: { tipo: 'SEMPRE' } } },
      { codigo: 'Inscricao:DIVULGACAO', regras: { obrigatoriedade: { tipo: 'NUNCA' } } },
    ],
  },
};

export const FORMULARIO_DE_DUAS_SECOES: FormularioDoCandidato = {
  paginas: [
    {
      codigo: 'CONTATO',
      codigoNasRegras: 'Inscricao:CONTATO',
      ordem: 0,
      tipo: { codigo: 'SECAO' },
      apresentacao: apresentacaoDaPagina('Contato'),
    },
    {
      codigo: 'NOME',
      codigoNasRegras: 'Inscricao:NOME',
      ordem: 1,
      tipo: { codigo: 'SECAO' },
      apresentacao: apresentacaoDaPagina('Nome'),
    },
  ],
  termos: [],
  coleta: {
    itens: [
      campoApresentado('EMAIL', 'E-mail', 'TEXTO'),
      campoApresentado('NOME_SOCIAL', 'Nome social', 'TEXTO', { ordem: 1 }),
    ],
    grupos: [],
  },
  pressupostos: { dados: [] },
  regras: {
    paginas: [
      { codigo: 'Inscricao:CONTATO', itens: [itemDasRegras('EMAIL')] },
      { codigo: 'Inscricao:NOME', itens: [itemDasRegras('NOME_SOCIAL')] },
    ],
  },
};

export const FORMULARIO_COM_GRUPO_DA_FAMILIA: FormularioDoCandidato = {
  ...FORMULARIO_DE_ENDERECO_COM_ALDEIA,
  coleta: {
    itens: [],
    grupos: [
      {
        codigo: 'FAMILIA',
        ordem: 0,
        rotulo: 'Integrante',
        ocorrencias: { minimo: 1, maximo: 2, incluiCandidato: false },
        subitens: [campoApresentado('RENDA', 'Renda', 'NUMERO')],
      },
    ],
  },
  regras: {
    paginas: [
      {
        codigo: CODIGO_DA_SECAO_DE_DADOS,
        grupos: [grupoDasRegras('FAMILIA', [itemDasRegras('RENDA')])],
      },
    ],
  },
};

export const FORMULARIO_DA_FAMILIA_COM_DOIS_SUBCAMPOS: FormularioDoCandidato = {
  ...FORMULARIO_COM_GRUPO_DA_FAMILIA,
  coleta: {
    itens: [],
    grupos: [
      {
        ...FORMULARIO_COM_GRUPO_DA_FAMILIA.coleta.grupos[0],
        subitens: [
          campoApresentado('RENDA', 'Renda', 'NUMERO'),
          campoApresentado('PROFISSAO', 'Profissão', 'TEXTO'),
        ],
      },
    ],
  },
  regras: {
    paginas: [
      {
        codigo: CODIGO_DA_SECAO_DE_DADOS,
        grupos: [grupoDasRegras('FAMILIA', [itemDasRegras('RENDA'), itemDasRegras('PROFISSAO')])],
      },
    ],
  },
};

export const FORMULARIO_COM_CONFIRMACAO_DO_EMAIL: FormularioDoCandidato = {
  ...FORMULARIO_DE_DUAS_SECOES,
  coleta: {
    itens: [campoApresentado('EMAIL', 'E-mail', 'TEXTO', { pedirConfirmacao: true })],
    grupos: [],
  },
  regras: { paginas: [{ codigo: 'Inscricao:CONTATO', itens: [itemDasRegras('EMAIL')] }] },
};

export const FORMULARIO_DA_FAMILIA_COM_CONFIRMACAO: FormularioDoCandidato = {
  ...FORMULARIO_COM_GRUPO_DA_FAMILIA,
  coleta: {
    itens: [],
    grupos: [
      {
        ...FORMULARIO_COM_GRUPO_DA_FAMILIA.coleta.grupos[0],
        subitens: [campoApresentado('EMAIL', 'E-mail', 'TEXTO', { pedirConfirmacao: true })],
      },
    ],
  },
  regras: {
    paginas: [
      {
        codigo: CODIGO_DA_SECAO_DE_DADOS,
        grupos: [grupoDasRegras('FAMILIA', [itemDasRegras('EMAIL')])],
      },
    ],
  },
};

export const FORMULARIO_COM_TELEFONE: FormularioDoCandidato = {
  ...FORMULARIO_DE_ENDERECO_COM_ALDEIA,
  coleta: {
    itens: [campoApresentado('TELEFONE', 'Telefone', 'TEXTO', { formato: 'TELEFONE' })],
    grupos: [],
  },
  regras: { paginas: [{ codigo: CODIGO_DA_SECAO_DE_DADOS, itens: [itemDasRegras('TELEFONE')] }] },
};
