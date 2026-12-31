import type { AnaliseComBancasDto, BancaDaAnaliseDto } from '@uniplus/shared-data/selecao';
import { SituacaoDaBancaCodigo, TipoDeBancaCodigo } from '@uniplus/shared-data/selecao';

import { bancaDaEtapaDoServidor } from '../../../processo-seletivo/wizard/shared/bancas-do-servidor.testing';
import { BANCA_DA_FASE, FASE, PROCESSO } from '../bancas.testing';

export const LISTA = `/api/selecao/processos-seletivos/${PROCESSO}/fases/${FASE}/analises-com-bancas`;

/** O que a banca traz enquanto a unidade nada informou dela. */
const BANCA_PADRAO: BancaDaAnaliseDto = {
  bancaId: BANCA_DA_FASE,
  numero: 1,
  prontaParaReceber: false,
  integrantes: [],
  nome: null,
  local: null,
  localDoEdital: null,
  periodosDeTrabalho: [],
  situacao: { codigo: SituacaoDaBancaCodigo.EM_FUNCIONAMENTO, rotulo: 'Em funcionamento' },
  bancaDeOrigemId: null,
  etag: '"0"',
  regraDeDeliberacao: bancaDaEtapaDoServidor({}).regraDeDeliberacao,
  consequenciaDaAusencia: null,
  encerraRecursoNaPrimeiraInstancia: false,
  impedeQuemAvaliouDeJulgarORecurso: null,
};

export function bancaCadastrada(extra: Partial<BancaDaAnaliseDto> = {}): BancaDaAnaliseDto {
  return { ...BANCA_PADRAO, ...extra };
}

const ANALISE_PADRAO: Omit<AnaliseComBancasDto, 'bancas'> = {
  bancaDeclaradaId: BANCA_DA_FASE,
  podeAlterar: true,
  etapaId: null,
  nomeDaFase: 'Habilitação',
  nomeDaEtapa: null,
  julgaRecurso: false,
  unidade: { sigla: 'CEPS', nome: 'Centro de Processos Seletivos' },
  inicioDoPeriodo: null,
  fimDoPeriodo: null,
  aceitaOutraBanca: true,
  faltaSegundaBanca: false,
  temEntrevista: false,
  duracaoDaEntrevistaEmMinutos: null,
  toleranciaDeAtrasoDaPessoaCandidataEmMinutos: null,
  toleranciaDeAtrasoDaBancaEmMinutos: null,
  antecedenciaMinimaDeAvisoEmHoras: null,
  discussaoGravada: null,
  etagDosParametrosDaEntrevista: '"0"',
  etagDaListaDeConferencia: '"0"',
  rotulo: 'Banca de heteroidentificação',
  tipo: { codigo: TipoDeBancaCodigo.BANCA_HETEROIDENTIFICACAO, rotulo: 'Heteroidentificação' },
  modalidades: ['LB_PPI'],
  modalidadesAtendidas: [{ codigo: 'LB_PPI', nome: 'Renda, pretos, pardos e indígenas' }],
  atendeTodasAsModalidades: false,
  faseOrganizadaEmChamadas: true,
  categorias: ['RENDA'],
  regraDeRecursoDaFase: null,
  regrasDeRecursoDaEtapa: [],
  listaDeConferencia: null,
  avisoDaListaDeConferencia: null,
  formaDeEncaminhamento: null,
};

export function analiseComBancas(extra: Partial<AnaliseComBancasDto> = {}): AnaliseComBancasDto {
  return { ...ANALISE_PADRAO, bancas: [bancaCadastrada()], ...extra };
}
