import type { DetalheDoCalculoDaClassificacao } from '@uniplus/shared-data/selecao';

/** O que a API omite para quem consulta não aparece como campo vazio: a tela diz por quê. */
export function avisosDeDadosEscondidos(curso: {
  readonly podeVerNome: boolean;
  readonly podeVerModalidade: boolean;
}): readonly string[] {
  return [
    ...(curso.podeVerNome ? [] : [NOME_ESCONDIDO]),
    ...(curso.podeVerModalidade ? [] : [DADOS_SENSIVEIS_ESCONDIDOS]),
  ];
}

const NOME_ESCONDIDO = 'O nome é visível só com permissão para dados identificadores.';
const DADOS_SENSIVEIS_ESCONDIDOS =
  'Situação detalhada, modalidades, vaga ocupada, lista de espera e desempate são visíveis só ' +
  'com permissão para dados sensíveis. A situação diz apenas se houve eliminação.';

/** No curso que parou por empate a lista de espera não existe: vazio não é «nenhuma». */
const semNaEspera = (pessoas: number | null | undefined): string =>
  pessoas === null ? 'Não calculada' : 'Nenhuma';

/** O que a lista de pessoas lê do detalhe do cálculo: o curso e o que a conta pode ver. */
export function cursoNoCalculo(
  detalhe: DetalheDoCalculoDaClassificacao,
  ofertaCursoOrigemId: string,
) {
  const curso = detalhe.cursos.find((c) => c.ofertaCursoOrigemId === ofertaCursoOrigemId);
  return {
    nome: curso?.nome ?? null,
    semNaEspera: semNaEspera(curso?.pessoasNaListaDeEspera),
    modalidades: curso?.modalidades ?? [],
    numeroDoCalculo: detalhe.numeroDoCalculo,
    vigente: detalhe.vigente,
    podeVerNome: detalhe.podeVerNome,
    podeVerModalidade: detalhe.podeVerModalidade,
  };
}
