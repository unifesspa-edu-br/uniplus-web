import type { Page } from '@playwright/test';
import type { AnaliseComBancasDto, BancaDaAnaliseDto } from '@uniplus/shared-data/selecao';
import { responder } from '../support/responder';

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

type AnaliseSimulada = Omit<
  AnaliseComBancasDto,
  'bancaDeclaradaId' | 'bancas' | 'modalidadesAtendidas'
>;

const ANALISE_PADRAO: AnaliseSimulada = {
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
  rotulo: 'Banca de análise documental',
  tipo: { codigo: 'BANCA_ANALISE_DOCUMENTAL' as Tipo, rotulo: 'Análise documental' },
  modalidades: ['AC'],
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
  const analise = { ...ANALISE_PADRAO, bancaDeclaradaId, bancas, ...extra };
  // A API devolve os nomes na ordem dos códigos.
  const modalidadesAtendidas = analise.modalidades.map((codigo) => ({
    codigo,
    nome: `Modalidade ${codigo}`,
  }));
  return { modalidadesAtendidas, ...analise };
}

/** Atende a consulta das análises de uma fase e a dos tipos de ato, que o cadastro lê. */
export async function responderAnalisesDaFase(
  page: Page,
  analises: () => readonly AnaliseComBancasDto[],
  cabecalhos: Record<string, string>,
): Promise<void> {
  const daFase = () => ({ analises: analises() });
  await responder(page, /\/fases\/[^/]+\/analises-com-bancas$/, daFase, cabecalhos);
  await responder(page, /\/api\/publicacoes\/tipos-ato(\?.*)?$/, [], cabecalhos);
}
