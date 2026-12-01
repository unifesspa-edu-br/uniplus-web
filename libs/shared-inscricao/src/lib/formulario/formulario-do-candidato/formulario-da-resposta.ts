import {
  codigoDaResposta,
  codigoDaRespostaOuNulo,
  type CodigoDaResposta,
  type CodigoDoFormato,
  type ValorDaResposta,
} from '../codigos-do-contrato';
import type { ApresentacaoDoCampo } from '../editor-de-formulario/modelo/tipos';
import type {
  CampoApresentado,
  FormularioDoCandidato,
  GrupoApresentado,
  PaginaApresentada,
  PressupostoDoFormulario,
} from './formulario-do-candidato.model';
import { ehFormatoConhecido } from './interpretador/formatos';
import { Recusa } from './interpretador/leitura-dos-valores';

type CampoNaResposta = Omit<CampoApresentado, 'apresentacao' | 'formato'> & {
  readonly apresentacao: ApresentacaoDoCampo<ValorDaResposta>;
  readonly formato?: ValorDaResposta<CodigoDoFormato> | null;
};

type GrupoNaResposta = Omit<GrupoApresentado, 'subitens'> & {
  readonly subitens: readonly CampoNaResposta[];
};

type PaginaNaResposta = Omit<PaginaApresentada, 'tipo' | 'bloco'> & {
  readonly tipo: ValorDaResposta;
  readonly bloco?: ValorDaResposta | null;
};

type PressupostoNaResposta = Omit<PressupostoDoFormulario, 'tipoDeCampo' | 'formato'> & {
  readonly tipoDeCampo?: ValorDaResposta | null;
  readonly formato?: ValorDaResposta<CodigoDoFormato> | null;
};

/**
 * O formulário como a resposta da API o traz: cada valor de enum como par de código e rótulo, ou
 * como texto enquanto o contrato gerado não o traz como par.
 */
export type FormularioNaResposta = Omit<
  FormularioDoCandidato,
  'paginas' | 'coleta' | 'pressupostos'
> & {
  readonly paginas: readonly PaginaNaResposta[];
  readonly coleta: {
    readonly itens: readonly CampoNaResposta[];
    readonly grupos: readonly GrupoNaResposta[];
  };
  readonly pressupostos: { readonly dados: readonly PressupostoNaResposta[] };
};

function soOCodigo<C extends string>(valor: ValorDaResposta<C>): CodigoDaResposta<C> {
  return { codigo: codigoDaResposta(valor) };
}

/** Recusa formatos que o interpretador não conhece. */
function formatoConhecido(
  formato: ValorDaResposta<CodigoDoFormato> | null | undefined,
): CodigoDaResposta<CodigoDoFormato> | null {
  const codigo = codigoDaRespostaOuNulo(formato);
  if (codigo === null) return null;
  if (!ehFormatoConhecido(codigo))
    throw new Recusa('formato', `O formato de texto '${codigo}' não é do vocabulário do catálogo.`);
  return { codigo };
}

function campoDaResposta(campo: CampoNaResposta): CampoApresentado {
  const { apresentacao } = campo;
  return {
    ...campo,
    apresentacao: { ...apresentacao, tipoDeCampo: soOCodigo(apresentacao.tipoDeCampo) },
    formato: formatoConhecido(campo.formato),
  };
}

function paginaDaResposta(pagina: PaginaNaResposta): PaginaApresentada {
  return {
    ...pagina,
    tipo: soOCodigo(pagina.tipo),
    bloco: pagina.bloco == null ? null : soOCodigo(pagina.bloco),
  };
}

function pressupostoDaResposta(dado: PressupostoNaResposta): PressupostoDoFormulario {
  return {
    ...dado,
    tipoDeCampo: dado.tipoDeCampo == null ? null : soOCodigo(dado.tipoDeCampo),
    formato: formatoConhecido(dado.formato),
  };
}

function coletaDaResposta(coleta: FormularioNaResposta['coleta']): FormularioDoCandidato['coleta'] {
  return {
    ...coleta,
    itens: coleta.itens.map(campoDaResposta),
    grupos: coleta.grupos.map((grupo) => ({
      ...grupo,
      subitens: grupo.subitens.map(campoDaResposta),
    })),
  };
}

/**
 * O formulário da resposta da API na forma que o formulário do candidato lê: cada valor de enum
 * só pelo código, que é o que o formulário usa; o nome vem da API quando a tela precisa dele.
 */
export function formularioDaResposta(formulario: FormularioNaResposta): FormularioDoCandidato {
  const { pressupostos } = formulario;
  return {
    ...formulario,
    paginas: formulario.paginas.map(paginaDaResposta),
    coleta: coletaDaResposta(formulario.coleta),
    pressupostos: { ...pressupostos, dados: pressupostos.dados.map(pressupostoDaResposta) },
  };
}
