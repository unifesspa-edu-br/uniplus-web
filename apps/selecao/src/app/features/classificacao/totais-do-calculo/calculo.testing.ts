import {
  SituacaoDaOfertaNoCalculoCodigo,
  SituacaoDoCalculoCodigo,
  type CursoNoCalculo,
  type DetalheDoCalculoDaClassificacao,
  type ModalidadeNoCalculo,
} from '@uniplus/shared-data/selecao';

export function modalidade(codigo: string, extra: Partial<ModalidadeNoCalculo> = {}) {
  return {
    codigo,
    nome: codigo === 'AC' ? 'Ampla concorrência' : 'Pretos, pardos e indígenas',
    vagas: 20,
    preenchidas: 18,
    vagasOcupadasPorOutraModalidade: 0,
    pessoasEmVagaDeOutraModalidade: 0,
    semCandidato: 2,
    emDisputa: 0,
    naoCalculadas: 0,
    pessoasNaListaDeEspera: 7,
    ...extra,
  } satisfies ModalidadeNoCalculo;
}

const MEDICINA: CursoNoCalculo = {
  ofertaCursoOrigemId: '01960000-0000-7000-0000-00000000aaa1',
  nome: 'Medicina',
  situacao: { codigo: SituacaoDaOfertaNoCalculoCodigo.CONCLUIDA, rotulo: 'Concluída' },
  vagas: 40,
  preenchidas: 36,
  remanejadas: 3,
  semCandidato: 4,
  emDisputa: 0,
  naoCalculadas: 0,
  pessoasNaListaDeEspera: 70,
  empatesSemCriterio: 0,
  modalidades: [modalidade('AC'), modalidade('LB_PPI')],
};

export function curso(extra: Partial<CursoNoCalculo> = {}): CursoNoCalculo {
  return { ...MEDICINA, ...extra };
}

const SEGUNDO_CALCULO: Omit<DetalheDoCalculoDaClassificacao, 'cursos'> = {
  id: '01960000-0000-7000-0000-0000000000c2',
  cicloDoItem: 1,
  numeroDoCalculo: 2,
  situacao: { codigo: SituacaoDoCalculoCodigo.CONCLUIDO, rotulo: 'Concluído' },
  calculadoEm: '2027-01-22T13:05:00Z',
  calculadoPorNome: 'Betina',
  vigente: true,
  podeVerNome: false,
  podeVerModalidade: false,
  totais: {
    inscricoes: 120,
    comVaga: 36,
    emListaDeEspera: 70,
    eliminadas: 12,
    vagasSemCandidato: 4,
    vagasSemDecisao: 0,
    cursosInterrompidosPorEmpate: 0,
  },
};

export function detalheDoCalculo(
  extra: Partial<DetalheDoCalculoDaClassificacao> = {},
): DetalheDoCalculoDaClassificacao {
  return { ...SEGUNDO_CALCULO, cursos: [curso()], ...extra };
}
