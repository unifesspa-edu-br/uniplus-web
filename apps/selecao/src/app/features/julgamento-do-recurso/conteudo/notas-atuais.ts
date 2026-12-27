import type { leituraDoConteudo } from './leitura-do-conteudo';

export interface NotaAtual {
  edicaoCodigo: string;
  areaCodigo: string;
  nota: number;
  presente: boolean;
}

export function notasAtuaisDoConteudo(conteudo: ReturnType<typeof leituraDoConteudo>): NotaAtual[] {
  const notas = (conteudo.resultadoContestado?.cursos ?? []).flatMap((curso) =>
    (curso.edicoes ?? []).flatMap((edicao) =>
      edicao.notasDasAreas.map((item) => ({
        edicaoCodigo: edicao.edicao,
        areaCodigo: item.area.codigo,
        nota: item.nota,
        presente: item.presente,
      })),
    ),
  );
  return notasSemRepeticao(notas);
}

function notasSemRepeticao(notas: NotaAtual[]): NotaAtual[] {
  return notas.filter(
    (nota, indice) =>
      notas.findIndex(
        (outra) => outra.edicaoCodigo === nota.edicaoCodigo && outra.areaCodigo === nota.areaCodigo,
      ) === indice,
  );
}
