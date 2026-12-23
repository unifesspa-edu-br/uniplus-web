import type {
  ArquivoDoDocumentoDto,
  CadastroAbertoDto,
  DadoDeclaradoDto,
  ItemDoCadastroDto,
} from '@uniplus/shared-data/selecao';
import { URL_DA_LISTA, cadastroDaBanca, semOsCampos } from './lista-da-banca';

export const ID_DO_CADASTRO = cadastroDaBanca(1).avaliacaoId;
export const URL_DO_CADASTRO = `${URL_DA_LISTA}/${ID_DO_CADASTRO}`;

export function arquivo(arquivoId: string, formato: 'PDF' | 'DOCX' = 'PDF'): ArquivoDoDocumentoDto {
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

const PESSOA = { ocorrenciaId: 'membro-2', rotulo: 'Integrante 1' };

export const DOCUMENTOS: readonly ItemDoCadastroDto[] = [
  {
    itemId: 'i1',
    exigencia: { id: 'x1', nome: 'Comprovante de residência' },
    obrigatoria: true,
    dispensada: false,
    envio: { enviadoEm: '2027-02-03T14:20:00Z' },
    situacao: ENTREGUE,
    arquivos: [arquivo('q1')],
  },
  {
    exigencia: { id: 'x2', nome: 'Histórico escolar' },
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
    obrigatoria: true,
    dispensada: true,
    envio: { enviadoEm: '2027-02-03T14:20:00Z' },
    situacao: ENTREGUE,
    arquivos: [arquivo('q3', 'DOCX')],
  },
  {
    itemId: 'i4',
    exigencia: { id: 'x4', nome: 'Laudo médico' },
    pessoa: PESSOA,
    obrigatoria: true,
    dispensada: false,
    situacao: SEM_ACESSO,
  },
];

const TIPO_TEXTO = {
  codigo: 'TEXTO' as DadoDeclaradoDto['tipo']['codigo'],
  rotulo: 'Texto',
};
const EXIBICAO_PADRAO = {
  codigo: 'PADRAO' as DadoDeclaradoDto['componente']['codigo'],
  rotulo: 'Texto',
};

function dado(
  dadoCodigo: string,
  rotulo: string,
  parcial: Partial<DadoDeclaradoDto> = {},
): DadoDeclaradoDto {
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

const DADOS = {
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

function cadastroDoAvaliador() {
  return cadastroDaBanca(1, { situacao: 'EM_ANALISE', atribuidaAMim: true });
}

export function cadastroAberto(parcial: Partial<CadastroAbertoDto> = {}): CadastroAbertoDto {
  const base = semOsCampos(cadastroDoAvaliador(), 'atribuidaA');
  return {
    ...base,
    enviadoEm: '2027-02-03T14:20:00Z',
    itens: DOCUMENTOS,
    dadosDeclarados: [DADOS],
    motivosDeDecisao: [],
    itensDeConferencia: [],
    ...parcial,
  };
}
