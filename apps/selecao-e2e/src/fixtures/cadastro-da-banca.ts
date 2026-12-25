import type {
  ArquivoDoDocumentoDto,
  CadastroAbertoDto,
  DadoDeclaradoDto,
  ItemDoCadastroDto,
  SecaoDeDadosDeclaradosDto,
} from '@uniplus/shared-data/selecao';
import type { JsonDaApi } from '@uniplus/shared-e2e';
import { URL_DA_LISTA, cadastroDaBanca, semOsCampos, type ChamadaSimulada } from './lista-da-banca';

/** O formato é texto, para simular um arquivo que o navegador não mostra. */
export type ArquivoSimulado = Omit<JsonDaApi<ArquivoDoDocumentoDto>, 'formato'> & {
  readonly formato: { readonly codigo: string; readonly rotulo: string };
};
export type ItemSimulado = Omit<JsonDaApi<ItemDoCadastroDto>, 'arquivos'> & {
  readonly arquivos?: readonly ArquivoSimulado[];
};
export type CadastroAbertoSimulado = Omit<JsonDaApi<CadastroAbertoDto>, 'itens' | 'chamada'> & {
  readonly itens: readonly ItemSimulado[];
  readonly chamada: ChamadaSimulada;
};

export const ID_DO_CADASTRO = cadastroDaBanca(1).avaliacaoId;
export const URL_DO_CADASTRO = `${URL_DA_LISTA}/${ID_DO_CADASTRO}`;

export function arquivo(
  arquivoId: string,
  formato: 'PDF' | 'DOCX' | 'JPEG' = 'PDF',
): ArquivoSimulado {
  return {
    arquivoId,
    rotulo: 'Arquivo 1',
    formato: { codigo: formato, rotulo: formato },
    tamanhoBytes: 2_560,
  };
}

const ENTREGUE = { codigo: 'ENTREGUE', rotulo: 'Entregue' } as const;
const NAO_ENTREGUE = { codigo: 'NAO_ENTREGUE', rotulo: 'Não entregue' } as const;
const SEM_ACESSO = { codigo: 'ENTREGUE_SEM_ACESSO', rotulo: 'Entregue, sem acesso' } as const;

/** CPF de teste, de pessoa que não existe. */
const PESSOA = {
  grupoCodigo: 'MEMBROS',
  ocorrenciaId: 'membro-2',
  rotulo: 'Integrante 1',
  nome: 'Pessoa da Família 1',
  cpf: '11144477735',
};

export const DOCUMENTOS: readonly ItemSimulado[] = [
  {
    itemId: 'i1',
    exigencia: { id: 'x1', nome: 'Comprovante de residência' },
    formularioCodigo: 'F',
    formatosAceitos: [],
    soParaConferir: false,
    obrigatoria: true,
    dispensada: false,
    indefinida: false,
    envio: { enviadoEm: '2027-02-03T14:20:00Z' },
    situacao: ENTREGUE,
    arquivos: [arquivo('q1')],
    dadosComprovados: [
      {
        dadoCodigo: 'LOGRADOURO',
        rotulo: 'Logradouro comprovado',
        descricao: 'Logradouro comprovado',
        tipo: { codigo: 'TEXTO', rotulo: 'Texto' },
        componente: { codigo: 'PADRAO', rotulo: 'Texto' },
        semAcesso: false,
      },
    ],
  },
  {
    exigencia: { id: 'x2', nome: 'Histórico escolar' },
    formularioCodigo: 'F',
    formatosAceitos: [],
    soParaConferir: false,
    obrigatoria: false,
    dispensada: false,
    indefinida: true,
    situacao: NAO_ENTREGUE,
    arquivos: [],
  },
  {
    itemId: 'i3',
    exigencia: { id: 'x3', nome: 'Contracheque' },
    pessoa: PESSOA,
    formularioCodigo: 'F',
    formatosAceitos: [],
    soParaConferir: false,
    obrigatoria: true,
    dispensada: true,
    indefinida: false,
    envio: { enviadoEm: '2027-02-03T14:20:00Z' },
    situacao: ENTREGUE,
    arquivos: [arquivo('q3', 'DOCX')],
  },
  {
    itemId: 'i4',
    exigencia: { id: 'x4', nome: 'Laudo médico' },
    pessoa: PESSOA,
    formularioCodigo: 'F',
    formatosAceitos: [],
    soParaConferir: false,
    obrigatoria: true,
    dispensada: false,
    indefinida: false,
    situacao: SEM_ACESSO,
  },
];

const TIPO_TEXTO: JsonDaApi<DadoDeclaradoDto['tipo']> = { codigo: 'TEXTO', rotulo: 'Texto' };
const EXIBICAO_PADRAO: JsonDaApi<DadoDeclaradoDto['componente']> = {
  codigo: 'PADRAO',
  rotulo: 'Texto',
};

function dado(
  dadoCodigo: string,
  rotulo: string,
  parcial: Partial<JsonDaApi<DadoDeclaradoDto>> = {},
): JsonDaApi<DadoDeclaradoDto> {
  return {
    dadoCodigo,
    rotulo,
    descricao: rotulo,
    tipo: TIPO_TEXTO,
    componente: EXIBICAO_PADRAO,
    semAcesso: false,
    ...parcial,
  };
}

const RENDA = dado('RENDA_MEMBRO', 'Renda mensal', { valor: 'Um salário mínimo' });

const DADOS: JsonDaApi<SecaoDeDadosDeclaradosDto> = {
  formularioCodigo: 'F',
  codigo: 'FAMILIA',
  titulo: 'Composição familiar',
  itens: [
    dado('MORADIA', 'Tipo de moradia', { valor: 'Casa alugada' }),
    dado('OBSERVACAO', 'Observação'),
    dado('SAUDE', 'Condição de saúde', { semAcesso: true }),
  ],
  grupos: [
    {
      codigo: 'G',
      rotulo: 'Pessoas da família',
      ocorrencias: [{ id: 'membro-2', titulo: 'Integrante 1', itens: [RENDA] }],
    },
  ],
};

const CONTEUDO = {
  nomeCivil: 'Pessoa Candidata 1',
  cpf: '52998224725',
  enviadoEm: '2027-02-03T14:20:00Z',
  itens: DOCUMENTOS,
  dadosDeclarados: [DADOS],
  dadosCalculados: [],
  impedimentosDoParecer: [],
  motivosDeDecisao: [],
  itensDeConferencia: [],
};

function cadastroDoAvaliador() {
  return cadastroDaBanca(1, { situacao: 'EM_ANALISE', atribuidaAMim: true });
}

export function cadastroAberto(
  parcial: Partial<CadastroAbertoSimulado> = {},
): CadastroAbertoSimulado {
  const base = semOsCampos(cadastroDoAvaliador(), 'atribuidaA');
  return { ...base, ...CONTEUDO, ...parcial };
}
