import type { CodigoDoTipoDeCampo, CodigoDoTipoDeRestricao } from '../../codigos-do-contrato';

/** Um tipo de restrição que a API oferece, com o nome que a tela mostra. */
export interface TipoDeRestricaoOferecido {
  readonly codigo: CodigoDoTipoDeRestricao;
  readonly rotulo: string;
}

/**
 * O que a API oferece de tipos de restrição, uma lista por tipo de campo, e o estado da leitura.
 * A lista vazia é resposta válida: o campo de endereço não tem restrição.
 */
export interface TiposDeRestricaoDoEditor {
  readonly porTipoDeCampo: Readonly<
    Record<CodigoDoTipoDeCampo, readonly TipoDeRestricaoOferecido[]>
  >;
  readonly carregando: boolean;
  /** O aviso da leitura que falhou; nulo quando deu certo. */
  readonly erro: string | null;
}

export const SEM_TIPOS_DE_RESTRICAO: TiposDeRestricaoDoEditor = {
  porTipoDeCampo: {
    NUMERO: [],
    SIM_OU_NAO: [],
    ESCOLHA_UNICA: [],
    ESCOLHA_MULTIPLA: [],
    TEXTO: [],
    DATA: [],
    ENDERECO: [],
    MUNICIPIO: [],
  },
  carregando: false,
  erro: null,
};

/** Lista parcial não vale: com a leitura em andamento ou com falha, não há o que oferecer. */
function listaConfiavel(tipos: TiposDeRestricaoDoEditor): boolean {
  return !tipos.carregando && tipos.erro === null;
}

/**
 * Os tipos que a API oferece ao tipo de campo, na ordem dela; vazio quando ela não o conhece ou
 * enquanto a leitura das listas não terminou bem.
 */
export function tiposOferecidosAoCampo(
  tipos: TiposDeRestricaoDoEditor,
  tipoDeCampo: string,
): readonly TipoDeRestricaoOferecido[] {
  if (!listaConfiavel(tipos)) return [];
  const lista = Object.entries(tipos.porTipoDeCampo).find(([tipo]) => tipo === tipoDeCampo);
  return lista?.[1] ?? [];
}

/** Situação do rótulo de um tipo gravado, sem expor o código como nome. */
export function rotuloDoTipoDeRestricao(
  tipos: TiposDeRestricaoDoEditor,
  tipoDeCampo: string,
  codigo: string,
): { estado: 'carregando' | 'falha' | 'ausente' } | { estado: 'encontrado'; rotulo: string } {
  if (tipos.carregando) return { estado: 'carregando' };
  if (tipos.erro !== null) return { estado: 'falha' };
  const oferecido = tiposOferecidosAoCampo(tipos, tipoDeCampo).find(
    (tipo) => tipo.codigo === codigo,
  );
  return oferecido ? { estado: 'encontrado', rotulo: oferecido.rotulo } : { estado: 'ausente' };
}
