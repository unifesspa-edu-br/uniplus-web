import {
  FormaDaSessaoCodigo,
  FormaDeAtribuicaoAosAvaliadoresCodigo,
  ModoDeDeliberacao,
  OperadorCodigo,
  type ProcessoSeletivoDto,
} from '@uniplus/shared-data/selecao';

import { faseDoServidor } from './cronograma-do-servidor.testing';

type BancaDaFase = ProcessoSeletivoDto['cronogramaFases'][number]['bancasRequeridas'][number];
type BancaDaEtapa = ProcessoSeletivoDto['etapas'][number]['bancas'][number];

export const MODALIDADES_DA_CONVOCACAO = ['AC', 'LB_PPI'];
export const ITENS_DE_CONFERENCIA = [
  {
    chave: 'primeiro',
    texto: 'Conferir documento',
    condicoes: [
      [
        {
          dado: 'MODALIDADE_CONVOCACAO',
          operador: OperadorCodigo.ALGUM_DE,
          valor: ['AC', 'LB_PPI'],
        },
      ],
    ],
  },
  { chave: 'segundo', texto: 'Conferir inscrição' },
];

const DECLARACOES_DA_BANCA: Partial<BancaDaFase> = {
  modalidadesDaConvocacao: MODALIDADES_DA_CONVOCACAO,
  limiteDeCadastrosPorAvaliador: 12,
  formaDeAtribuicaoAosAvaliadores: {
    codigo: FormaDeAtribuicaoAosAvaliadoresCodigo.MANUAL,
    rotulo: 'Manual',
  },
  formaDaSessao: {
    forma: {
      codigo: FormaDaSessaoCodigo.PRESENCIAL,
      rotulo: 'Presencial',
    },
    local: 'Sala A',
    enderecoInstitucional: null,
  },
  declaracaoDeParticipacao: { liberacao: { data: '2026-05-01T12:00:00Z' } },
  impedeQuemAvaliouDeJulgarORecurso: true,
  criterioDeAtribuicaoDoRecurso: 'SOMENTE_OUTRO_AVALIADOR',
  presidenciaPodeRedesignarAnalise: true,
  presidenciaPodeRedesignarRecurso: false,
  bancaQueJulgaORecurso: 'OUTRA_BANCA_DA_ANALISE',
  itensDeConferencia: ITENS_DE_CONFERENCIA,
  regraDeDeliberacao: {
    modo: { codigo: ModoDeDeliberacao.ATO_INDIVIDUAL, rotulo: 'Ato individual' },
    integrantes: null,
    faixaDeIntegrantes: { minimo: 3, maximo: 7 },
    temVicePresidente: true,
    suplentes: 2,
    quorum: null,
    criterio: null,
    desempate: null,
    encerramento: null,
    semUnanimidade: null,
  },
};

export function bancaDoServidor(parcial: Partial<BancaDaFase> = {}): BancaDaFase {
  return { ...faseDoServidor().bancasRequeridas[0], ...DECLARACOES_DA_BANCA, ...parcial };
}

export function bancaDaEtapaDoServidor(parcial: Partial<BancaDaEtapa> = {}): BancaDaEtapa {
  return { ...bancaDoServidor(), ...parcial };
}
