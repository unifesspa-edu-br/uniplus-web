import {
  ExibicaoDoValorDoItemCodigo,
  FormaDoValorDoItemCodigo,
  type CadastroAbertoDto,
  type DadoDeclaradoDto,
} from '@uniplus/shared-data/selecao';

import { IDENTIDADE, RENDA, cadastroAberto, item } from './cadastro.testing';

/** Pessoas fictícias. Cada texto aqui só existe no que a API responde sobre a pessoa candidata. */
const DA_PESSOA = {
  nome: 'Camila Ibiapina Zanetti',
  nomeCivil: 'Camila Ibiapina',
  cpf: '52998224725',
  numeroInscricao: '2027987654',
  familiar: 'Maria Ibiapina',
  cpfDoFamiliar: '11144477735',
  modalidade: 'Modalidade da pessoa candidata',
  declarado: 'Rua das Mangueiras, 10',
  comprovado: 'Renda de 1.234,00',
  respondido: 'Conta encerrada em 2020',
} as const;

export const DADOS_DA_PESSOA: readonly string[] = [
  ...Object.values(DA_PESSOA),
  '529.982.247-25',
  '111.444.777-35',
];

function dado(rotulo: string, valor: string): DadoDeclaradoDto {
  return {
    dadoCodigo: rotulo,
    rotulo,
    descricao: rotulo,
    tipo: { codigo: FormaDoValorDoItemCodigo.TEXTO, rotulo: 'Texto' },
    componente: { codigo: ExibicaoDoValorDoItemCodigo.PADRAO, rotulo: 'Padrão' },
    semAcesso: false,
    valor,
  };
}

const PESSOAIS: Partial<CadastroAbertoDto> = {
  nome: DA_PESSOA.nome,
  nomeCivil: DA_PESSOA.nomeCivil,
  cpf: DA_PESSOA.cpf,
  numeroInscricao: DA_PESSOA.numeroInscricao,
  modalidade: { codigo: 'LB_PPI', nome: DA_PESSOA.modalidade },
  dadosDeclarados: [
    {
      formularioCodigo: 'F',
      codigo: 'S',
      titulo: 'Endereço',
      itens: [dado('Logradouro', DA_PESSOA.declarado)],
      grupos: [],
    },
  ],
  respostasQueDispensaram: [
    {
      pessoa: {
        grupoCodigo: 'MEMBROS',
        ocorrenciaId: 'membro-2',
        rotulo: 'Integrante 1',
        nome: DA_PESSOA.familiar,
      },
      resposta: dado('Situação da conta', DA_PESSOA.respondido),
      documentos: [
        { exigencia: { id: 'x9', nome: 'Extrato' }, outraRespostaTambemDispensou: false },
      ],
    },
  ],
  itens: [
    { ...RENDA, dadosComprovados: [dado('Renda', DA_PESSOA.comprovado)] },
    item({
      ...IDENTIDADE,
      pessoa: {
        grupoCodigo: 'MEMBROS',
        ocorrenciaId: 'membro-2',
        rotulo: 'Integrante 1',
        nome: DA_PESSOA.familiar,
        cpf: DA_PESSOA.cpfDoFamiliar,
      },
    }),
  ],
};

export function cadastroDaPessoa(parcial: Partial<CadastroAbertoDto> = {}): CadastroAbertoDto {
  return cadastroAberto({ ...PESSOAIS, podeRevelarCpf: true, ...parcial });
}
