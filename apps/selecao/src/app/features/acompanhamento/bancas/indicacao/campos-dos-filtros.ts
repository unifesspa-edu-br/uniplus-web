import type { ResumoDasConvocacoesDto } from '@uniplus/shared-data/selecao';

import {
  filtrosEmUso,
  opcaoDaModalidade,
  type CampoDeFiltro,
  type FiltroEmUso,
  type OpcaoDoFiltro,
} from '../../../lista-de-convocados/campos-de-filtro';
import type { CampoDoFiltro, FiltrosDaRelacao } from './filtros-da-relacao';

type CampoDaRelacao = CampoDeFiltro<CampoDoFiltro>;

const doNome = (nome: string): OpcaoDoFiltro => ({ value: nome, label: nome });

function daChamadaEDaBanca(resumo: ResumoDasConvocacoesDto): readonly CampoDaRelacao[] {
  const chamadas = resumo.chamadas.map(({ id, numero }) => ({ value: id, label: `${numero}ª` }));
  const bancas = resumo.bancas.map(({ id, numero }) => ({ value: id, label: `Banca ${numero}` }));
  return [
    { campo: 'chamadaId', rotulo: 'Chamada', todos: 'Todas', opcoes: chamadas },
    { campo: 'bancaId', rotulo: 'Banca', todos: 'Todas', opcoes: bancas },
  ];
}

function doCurso(resumo: ResumoDasConvocacoesDto): readonly CampoDaRelacao[] {
  const modalidades = resumo.modalidades.map(opcaoDaModalidade);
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

function daDeficiencia({ tiposDeDeficiencia }: ResumoDasConvocacoesDto): CampoDaRelacao {
  const opcoes = (tiposDeDeficiencia ?? []).map(({ codigo, nome }) => ({
    value: codigo,
    label: nome,
  }));
  return { campo: 'tipoDeDeficiencia', rotulo: 'Deficiência', todos: 'Todas', opcoes };
}

/** Os filtros que têm opção; o que o resumo não traz não aparece. */
export function camposDosFiltros(
  resumo: ResumoDasConvocacoesDto | null,
): readonly CampoDaRelacao[] {
  if (resumo === null) return [];
  return [...daChamadaEDaBanca(resumo), ...doCurso(resumo), daDeficiencia(resumo)].filter(
    (campo) => campo.opcoes.length > 0,
  );
}

/** A situação se escolhe fora da barra de filtros, mas aparece entre os filtros em uso. */
function daSituacao(resumo: ResumoDasConvocacoesDto | null): CampoDaRelacao {
  const opcoes = (resumo?.situacoes ?? []).map(({ situacao }) => ({
    value: situacao.codigo,
    label: situacao.rotulo,
  }));
  return { campo: 'situacao', rotulo: 'Situação', todos: 'Todas', opcoes };
}

export function filtrosEmUsoDaRelacao(
  filtros: FiltrosDaRelacao,
  resumo: ResumoDasConvocacoesDto | null,
): readonly FiltroEmUso<CampoDoFiltro>[] {
  return filtrosEmUso(filtros, [daSituacao(resumo), ...camposDosFiltros(resumo)]);
}
