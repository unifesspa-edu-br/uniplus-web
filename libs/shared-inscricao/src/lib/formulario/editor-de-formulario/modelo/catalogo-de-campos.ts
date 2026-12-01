import { todosOsCampos } from './citacoes';
import {
  FINALIDADE_INSCRICAO,
  LIMITES_DO_FORMULARIO,
  REGRAS_INICIAIS,
  apresentacaoDoCampo,
} from './constantes';
import {
  ConteudoDoFormulario,
  ESCOPO_CANDIDATO,
  ESCOPO_MEMBRO,
  EscopoDoCampo,
  FONTE_MUNICIPIOS,
  DadoDoFormulario,
  ItemDoFormulario,
  MULTIVALORADO,
} from './tipos';

const BINDINGS_DE_CAMPO = ['CAMPO_INSCRICAO:', 'CAMPO_FORMULARIO:'];

/**
 * O tipo de campo do dado, que a API confere contra o domínio e a cardinalidade
 * (`CoerenciaDoCampo`): nulo quando não há campo que o colete — texto, data e endereço só têm
 * resposta única.
 */
export function tipoDeCampoDe(
  dado: Pick<DadoDoFormulario, 'dominio' | 'cardinalidade' | 'fonteValores'>,
): string | null {
  const multivalorado = dado.cardinalidade.codigo === MULTIVALORADO;
  if (dado.dominio.codigo === 'OPCAO') {
    return tipoDeCampoDoCategorico(dado.fonteValores?.codigo ?? null, multivalorado);
  }
  return tipoDeCampoDoDominioSimples(dado.dominio.codigo, multivalorado);
}

function tipoDeCampoDoDominioSimples(dominio: string, multivalorado: boolean): string | null {
  switch (dominio) {
    case 'SIM_OU_NAO':
      return 'SIM_OU_NAO';
    case 'NUMERICO':
      return 'NUMERO';
    case 'TEXTO':
    case 'DATA':
    case 'ENDERECO':
      return multivalorado ? null : dominio;
    default:
      return null;
  }
}

function tipoDeCampoDoCategorico(
  fonteValores: null | string,
  multivalorado: boolean,
): string | null {
  if (fonteValores === FONTE_MUNICIPIOS) return multivalorado ? null : 'MUNICIPIO';
  return multivalorado ? 'ESCOLHA_MULTIPLA' : 'ESCOLHA_UNICA';
}

/**
 * O campo novo do dado: obrigatório e sem condição, com o nome do dado como rótulo. O de membro não
 * tem seção própria (`paginaCodigo` nulo): aparece onde o grupo aparece.
 */
export function campoNovo(
  dado: DadoDoFormulario,
  ordem: number,
  paginaCodigo: string | null,
): ItemDoFormulario {
  const rotulo = dado.nome.slice(0, LIMITES_DO_FORMULARIO.rotulo);
  const apresentacao = apresentacaoDoCampo(rotulo, tipoDeCampoDe(dado) ?? '');
  return { dadoCodigo: dado.codigo, ordem, paginaCodigo, apresentacao, regras: REGRAS_INICIAIS };
}

/**
 * Se o dado pode virar campo do formulário: perguntado ao candidato (vínculo de campo), do próprio
 * candidato — o de membro só existe dentro de um grupo — e com um tipo de campo que o colete.
 */
export function ehColetavel(
  dado: DadoDoFormulario,
  escopo: EscopoDoCampo = ESCOPO_CANDIDATO,
): boolean {
  return (
    BINDINGS_DE_CAMPO.some((prefixo) => dado.binding.startsWith(prefixo)) &&
    dado.escopo === escopo &&
    tipoDeCampoDe(dado) !== null
  );
}

/**
 * Os dados que o administrador pode acrescentar: os coletáveis ativos que o formulário ainda não
 * tem — um dado aparece uma vez por formulário —, em ordem de nome.
 */
export function dadosParaAcrescentar(
  conteudo: ConteudoDoFormulario,
  catalogo: readonly DadoDoFormulario[],
  escopo: EscopoDoCampo = ESCOPO_CANDIDATO,
  indisponiveis: readonly string[] = [],
): readonly DadoDoFormulario[] {
  const presentes = dadosPresentes(conteudo);
  const livre = (dado: DadoDoFormulario): boolean =>
    !presentes.has(dado.codigo) && !indisponiveis.includes(dado.codigo);
  return catalogo
    .filter((dado) => dado.ativo && ehColetavel(dado, escopo) && livre(dado))
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
}

// O pressuposto também: o dado vem do formulário anterior ou é coletado aqui, nunca os dois.
function dadosPresentes(conteudo: ConteudoDoFormulario): ReadonlySet<string> {
  return new Set([
    ...todosOsCampos(conteudo).map((campo) => campo.dadoCodigo),
    ...(conteudo.pressupostos ?? []),
  ]);
}

/**
 * Os dados que podem ser pressupostos: os coletáveis ativos que o formulário não coleta nem já
 * pressupõe. A inscrição não tem pressuposto — nenhum formulário é respondido antes dela.
 */
export function pressupostosParaAcrescentar(
  conteudo: ConteudoDoFormulario,
  catalogo: readonly DadoDoFormulario[],
  finalidade: string,
): readonly DadoDoFormulario[] {
  if (finalidade === FINALIDADE_INSCRICAO) return [];
  const usados = dadosPresentes(conteudo);
  return catalogo
    .filter((dado) => dado.ativo && ehColetavel(dado) && !usados.has(dado.codigo))
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
}

/**
 * Os dados de membro que podem entrar num grupo: os coletáveis de membro que o formulário ainda não
 * tem. O município fica de fora: a UF dele seria a de outro membro.
 */
export function dadosDeMembroParaAcrescentar(
  conteudo: ConteudoDoFormulario,
  catalogo: readonly DadoDoFormulario[],
  indisponiveis: readonly string[] = [],
): readonly DadoDoFormulario[] {
  return dadosParaAcrescentar(conteudo, catalogo, ESCOPO_MEMBRO, indisponiveis).filter(
    (dado) => dado.fonteValores?.codigo !== FONTE_MUNICIPIOS,
  );
}
