import type { AnaliseComBancasDto, BancaDaAnaliseDto } from '@uniplus/shared-data/selecao';

type Situacao = BancaDaAnaliseDto['situacao']['codigo'];
type Tipo = AnaliseComBancasDto['tipo']['codigo'];

/** O que uma banca traz enquanto a unidade nada informou dela. */
const SEM_DADOS = {
  prontaParaReceber: false,
  integrantes: [],
  nome: null,
  local: null,
  localDoEdital: null,
  periodosDeTrabalho: [],
  bancaDeOrigemId: null,
  regraDeDeliberacao: null,
  consequenciaDaAusencia: null,
  encerraRecursoNaPrimeiraInstancia: false,
  impedeQuemAvaliouDeJulgarORecurso: null,
  etag: '"0"',
} satisfies Partial<BancaDaAnaliseDto>;

/** Uma banca da lista de análises, sem nome, local nem horário informados. */
export function bancaCadastrada(bancaId: string, numero = 1): BancaDaAnaliseDto {
  const situacao = { codigo: 'EM_FUNCIONAMENTO' as Situacao, rotulo: 'Em funcionamento' };
  return { ...SEM_DADOS, bancaId, numero, situacao };
}

const ANALISE_PADRAO: Omit<AnaliseComBancasDto, 'bancaDeclaradaId' | 'bancas'> = {
  podeAlterar: true,
  etapaId: null,
  nomeDaFase: 'Habilitação',
  nomeDaEtapa: null,
  julgaRecurso: false,
  unidade: { sigla: 'CEPS', nome: 'Centro de Processos Seletivos' },
  aceitaOutraBanca: true,
  faltaSegundaBanca: false,
  temEntrevista: false,
  duracaoDaEntrevistaEmMinutos: null,
  etagDosParametrosDaEntrevista: '"0"',
  rotulo: 'Banca de análise documental',
  tipo: { codigo: 'BANCA_ANALISE_DOCUMENTAL' as Tipo, rotulo: 'Análise documental' },
  modalidades: [],
  inicioDoPeriodo: null,
  fimDoPeriodo: null,
  toleranciaDeAtrasoDaPessoaCandidataEmMinutos: null,
  toleranciaDeAtrasoDaBancaEmMinutos: null,
  antecedenciaMinimaDeAvisoEmHoras: null,
  etagDaListaDeConferencia: '"0"',
  modalidadesAtendidas: [],
  atendeTodasAsModalidades: false,
  faseOrganizadaEmChamadas: true,
  categorias: [],
  regraDeRecursoDaFase: null,
  regrasDeRecursoDaEtapa: [],
  listaDeConferencia: null,
  avisoDaListaDeConferencia: null,
  formaDeEncaminhamento: null,
};

/** Uma análise da fase, com as bancas dela, sem modo de distribuição enquanto não se disser. */
export function analiseComBancas(
  bancaDeclaradaId: string,
  extra: Partial<AnaliseComBancasDto> = {},
): AnaliseComBancasDto {
  const bancas = [bancaCadastrada(bancaDeclaradaId)];
  return { ...ANALISE_PADRAO, bancaDeclaradaId, bancas, ...extra };
}
