import type { CodigoComNomeDto, ResumoDasConvocacoesDto } from '@uniplus/shared-data/selecao';

import type { CampoDoFiltro, FiltrosDaRelacao } from './filtros-da-relacao';

export interface OpcaoDoFiltro {
  readonly value: string;
  readonly label: string;
}

export interface CampoDeFiltro {
  readonly campo: CampoDoFiltro;
  readonly rotulo: string;
  /** O que o campo diz sem filtro. */
  readonly todos: string;
  readonly opcoes: readonly OpcaoDoFiltro[];
}

const doNome = (nome: string): OpcaoDoFiltro => ({ value: nome, label: nome });

function daChamadaEDaBanca(resumo: ResumoDasConvocacoesDto): readonly CampoDeFiltro[] {
  const chamadas = resumo.chamadas.map(({ id, numero }) => ({ value: id, label: `${numero}ª` }));
  const bancas = resumo.bancas.map(({ id, numero }) => ({ value: id, label: `Banca ${numero}` }));
  return [
    { campo: 'chamadaId', rotulo: 'Chamada', todos: 'Todas', opcoes: chamadas },
    { campo: 'bancaId', rotulo: 'Banca', todos: 'Todas', opcoes: bancas },
  ];
}

const daModalidade = ({ codigo, nome }: CodigoComNomeDto): OpcaoDoFiltro => ({
  value: codigo,
  label: `${codigo} — ${nome}`,
});

function doCurso(resumo: ResumoDasConvocacoesDto): readonly CampoDeFiltro[] {
  const modalidades = resumo.modalidades.map(daModalidade);
  return [
    { campo: 'modalidade', rotulo: 'Modalidade', todos: 'Todas', opcoes: modalidades },
    { campo: 'curso', rotulo: 'Curso', todos: 'Todos', opcoes: resumo.cursos.map(doNome) },
    {
      campo: 'cidadeDoLocalDeOferta',
      rotulo: 'Cidade',
      todos: 'Todas',
      opcoes: resumo.cidadesDoLocalDeOferta.map(doNome),
    },
  ];
}

function daDeficiencia({ tiposDeDeficiencia }: ResumoDasConvocacoesDto): CampoDeFiltro {
  const opcoes = (tiposDeDeficiencia ?? []).map(({ codigo, nome }) => ({
    value: codigo,
    label: nome,
  }));
  return { campo: 'tipoDeDeficiencia', rotulo: 'Deficiência', todos: 'Todas', opcoes };
}

/** Os filtros que têm opção; o que o resumo não traz não aparece. */
export function camposDosFiltros(resumo: ResumoDasConvocacoesDto | null): readonly CampoDeFiltro[] {
  if (resumo === null) return [];
  return [...daChamadaEDaBanca(resumo), ...doCurso(resumo), daDeficiencia(resumo)].filter(
    (campo) => campo.opcoes.length > 0,
  );
}

export interface FiltroEmUso {
  readonly campo: CampoDoFiltro | 'busca';
  readonly rotulo: string;
  readonly valor: string;
}

function escolha(
  filtros: FiltrosDaRelacao,
  { campo, rotulo, opcoes }: Omit<CampoDeFiltro, 'todos'>,
): readonly FiltroEmUso[] {
  const valor = filtros.valor(campo);
  if (valor === null) return [];
  const opcao = opcoes.find((item) => item.value === valor);
  return [{ campo, rotulo, valor: opcao?.label ?? valor }];
}

/** A busca e os filtros em uso, com o texto que cada um mostra. */
export function filtrosEmUso(
  filtros: FiltrosDaRelacao,
  resumo: ResumoDasConvocacoesDto | null,
): readonly FiltroEmUso[] {
  const situacoes = (resumo?.situacoes ?? []).map(({ situacao }) => ({
    value: situacao.codigo,
    label: situacao.rotulo,
  }));
  const busca = filtros.busca();
  return [
    ...(busca ? [{ campo: 'busca' as const, rotulo: 'Busca', valor: busca }] : []),
    ...escolha(filtros, { campo: 'situacao', rotulo: 'Situação', opcoes: situacoes }),
    ...camposDosFiltros(resumo).flatMap((campo) => escolha(filtros, campo)),
  ];
}
