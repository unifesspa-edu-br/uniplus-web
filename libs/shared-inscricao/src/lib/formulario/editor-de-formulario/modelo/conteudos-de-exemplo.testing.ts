import { COM_LISTA, SO_IGUALDADE } from '../../editor-de-condicoes/operadores-de-exemplo.testing';
import type {
  ApresentacaoDoCampo,
  ConteudoDoFormulario,
  PaginaDoFormulario,
  DadoDoFormulario,
  GrupoDoFormulario,
  ItemDoFormulario,
  RegrasDoCampo,
} from './tipos';

export const APRESENTACAO_PADRAO = {
  tipoDeCampo: 'SIM_OU_NAO',
  pedirConfirmacao: false,
} satisfies Omit<ApresentacaoDoCampo, 'rotulo'>;

export const REGRAS_PADRAO: RegrasDoCampo = {
  exibicao: null,
  obrigatoriedade: { tipo: 'SEMPRE', predicado: null },
};

export const REVISAO: PaginaDoFormulario = {
  codigo: 'REVISAO_E_ACEITE',
  ordem: 9,
  tipo: 'BLOCO',
  bloco: 'REVISAO_E_ACEITE',
  apresentacao: { titulo: 'Revisão e aceite', descricao: null, aviso: null },
};

export const NOMES = new Map<string, string>([['A', 'Campo A']]);

export function secao(
  codigo: string,
  ordem: number,
  exibicao: PaginaDoFormulario['exibicao'] = null,
): PaginaDoFormulario {
  return {
    codigo,
    ordem,
    tipo: 'SECAO',
    bloco: null,
    apresentacao: { titulo: codigo, descricao: null, aviso: null },
    exibicao,
  };
}

interface ExtraDoItem {
  readonly paginaCodigo?: null | string;
  readonly apresentacao?: Partial<ApresentacaoDoCampo>;
  readonly regras?: Partial<RegrasDoCampo>;
}

export function item(
  dadoCodigo: string,
  ordem: number,
  paginaCodigo: string,
  extra: ExtraDoItem = {},
): ItemDoFormulario {
  return {
    dadoCodigo,
    ordem,
    paginaCodigo: extra.paginaCodigo === undefined ? paginaCodigo : extra.paginaCodigo,
    apresentacao: { rotulo: dadoCodigo, ...APRESENTACAO_PADRAO, ...extra.apresentacao },
    regras: { ...REGRAS_PADRAO, ...extra.regras },
  };
}

export const exibidoQuando = (dado: string, operador = 'IGUAL'): RegrasDoCampo['exibicao'] => [
  [{ dado, operador, valor: true }],
];

export function conteudo(parcial: Partial<ConteudoDoFormulario>): ConteudoDoFormulario {
  return {
    titulo: null,
    paginas: [],
    itens: [],
    termos: [],
    pressupostos: [],
    grupos: [],
    ...parcial,
  };
}

export function dado(codigo: string, extra: Partial<DadoDoFormulario> = {}): DadoDoFormulario {
  return {
    codigo,
    nome: codigo,
    dominio: { codigo: 'SIM_OU_NAO', rotulo: 'SIM_OU_NAO' },
    binding: `CAMPO_FORMULARIO:${codigo}`,
    operadoresAdmitidos: SO_IGUALDADE,
    cardinalidade: { codigo: 'VALOR_UNICO', rotulo: 'VALOR_UNICO' },
    fonteValores: null,
    escopo: 'CANDIDATO',
    ativo: true,
    ...extra,
  };
}

export const membro = (codigo: string, extra: Partial<DadoDoFormulario> = {}): DadoDoFormulario =>
  dado(codigo, { escopo: 'MEMBRO_GRUPO', ...extra });

export const nascimento = membro('DATA_NASCIMENTO_MEMBRO_FAMILIA');
export const idade = membro('IDADE_MEMBRO_FAMILIA', {
  binding: 'ATRIBUTO_CANDIDATO:IDADE_MEMBRO_FAMILIA',
  pontoResolucao: 'INSCRICAO',
  dependencias: ['DATA_NASCIMENTO_MEMBRO_FAMILIA'],
});
export const maioridade = membro('MAIOR_IDADE_MEMBRO_FAMILIA', {
  binding: 'ATRIBUTO_CANDIDATO:MAIOR_IDADE_MEMBRO_FAMILIA',
  pontoResolucao: 'INSCRICAO',
  dependencias: ['IDADE_MEMBRO_FAMILIA'],
});

export const parentesco = membro('PARENTESCO_MEMBRO_FAMILIA', {
  dominio: { codigo: 'OPCAO', rotulo: 'OPCAO' },
  operadoresAdmitidos: COM_LISTA,
  valoresDominio: ['PROPRIO_CANDIDATO', 'MAE'],
});

export function grupoDeExemplo(extra: Partial<GrupoDoFormulario> = {}): GrupoDoFormulario {
  return {
    codigo: 'FAMILIA',
    ordem: 1,
    rotulo: 'Composição familiar',
    paginaCodigo: 'S1',
    ocorrencias: { minimo: 0, maximo: null, incluiCandidato: false },
    regras: REGRAS_PADRAO,
    subitens: [
      item('RENDA', 0, 'S1', { paginaCodigo: null }),
      item('IDADE', 1, 'S1', { paginaCodigo: null }),
    ],
    ...extra,
  };
}
