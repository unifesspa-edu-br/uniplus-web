import type {
  AceiteDeTermoInput,
  FormularioApresentadoDoProcessoDto,
} from '@uniplus/shared-data/selecao';
import type { SimulacaoDoFormulario } from '@uniplus/shared-inscricao/formulario';

/*
 * O que o preenchimento de um formulário vira no corpo do pedido, do mesmo jeito na inscrição e no
 * recurso.
 */

export type OcorrenciasDosGrupos = Record<
  string,
  { id: string; respostas: Record<string, unknown> }[]
>;

/** As ocorrências de cada grupo da tela; o grupo sem ocorrência vai como lista vazia. */
export function ocorrenciasDosGrupos(simulacao: SimulacaoDoFormulario): OcorrenciasDosGrupos {
  return Object.fromEntries(
    Object.entries(simulacao.grupos ?? {}).map(([codigo, ocorrencias]) => [
      codigo,
      (ocorrencias ?? []).map((o) => ({ id: o.id, respostas: o.respostas ?? {} })),
    ]),
  );
}

export type FormularioDosTermos = Pick<FormularioApresentadoDoProcessoDto, 'codigo' | 'formulario'>;

type TermoDoFormulario = FormularioDosTermos['formulario']['termos'][number];

function aceiteDoTermo(formularioCodigo: string, termo: TermoDoFormulario): AceiteDeTermoInput {
  return {
    formularioCodigo,
    codigo: termo.codigo,
    versaoId: termo.versaoId,
    hashVersao: termo.conteudo.hashVersao,
  };
}

/** Cada aceite leva o código do formulário que publica o termo. */
export function aceitesDosTermos(
  termosAceitos: ReadonlyMap<string, readonly string[]>,
  formularios: readonly FormularioDosTermos[],
): AceiteDeTermoInput[] {
  return formularios.flatMap((formulario) => {
    const termos = new Map(formulario.formulario.termos.map((t) => [t.codigo, t]));
    return (termosAceitos.get(formulario.codigo) ?? []).flatMap((codigo) => {
      const termo = termos.get(codigo);
      return termo ? [aceiteDoTermo(formulario.codigo, termo)] : [];
    });
  });
}

/** Os códigos dos termos que os aceites gravados trazem de um formulário. */
export function termosAceitosNoFormulario(
  formularioCodigo: string,
  aceites: readonly AceiteDeTermoInput[],
): string[] {
  return aceites
    .filter((aceite) => aceite.formularioCodigo === formularioCodigo)
    .map((aceite) => aceite.codigo);
}
