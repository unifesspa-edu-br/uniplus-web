/** O que cita o dado e deixaria de valer, agrupado pelo tipo de citação que a API informa. */
export interface GrupoDeCitacoes {
  readonly tipo: string;
  readonly titulo: string;
  readonly itens: readonly { readonly codigo: string; readonly mensagem: string }[];
}

const TITULOS_DE_CITACAO: readonly (readonly [string, string])[] = [
  ['regrasPadrao', 'Regras padrão de outros dados'],
  ['agregados', 'Resumos de grupo'],
  ['modelos', 'Modelos de formulário'],
  ['modalidades', 'Regras de aplicabilidade de modalidades'],
];

/**
 * Agrupa as recusas de `citacoes.<tipo>.<código>`, sem repetir a mesma citação; as demais recusas
 * não são citações. A citação sem o código (`citacoes.<algo>`) vai a "Outras citações".
 */
export function citacoesDaRecusa(
  erros: readonly { field: string; message: string }[],
): readonly GrupoDeCitacoes[] {
  const porTipo = citacoesPorTipo(erros);
  const conhecidos = TITULOS_DE_CITACAO.filter(([tipo]) => porTipo.has(tipo)).map(
    ([tipo, titulo]) => ({ tipo, titulo, itens: porTipo.get(tipo) ?? [] }),
  );
  // Um tipo que a tela ainda não conhece não pode sumir: a alteração foi recusada por causa dele.
  const desconhecidos = [...porTipo.entries()]
    .filter(([tipo]) => !TITULOS_DE_CITACAO.some(([conhecido]) => conhecido === tipo))
    .map(([tipo, itens]) => ({ tipo, titulo: 'Outras citações', itens }));
  return [...conhecidos, ...desconhecidos];
}

type ItemDeCitacao = GrupoDeCitacoes['itens'][number];

const PREFIXO_DE_CITACAO = 'citacoes.';

/** O tipo citado fica vazio quando a API não informa o código: a citação vai a "Outras citações". */
const SEM_TIPO = '';

function citacoesPorTipo(
  erros: readonly { field: string; message: string }[],
): Map<string, ItemDeCitacao[]> {
  const porTipo = new Map<string, ItemDeCitacao[]>();
  for (const erro of erros.filter((e) => ehCitacao(e.field))) {
    const [tipo, item] = citacaoDoCampo(erro.field, erro.message);
    const itens = porTipo.get(tipo) ?? [];
    if (!itens.some((i) => i.codigo === item.codigo && i.mensagem === item.mensagem))
      itens.push(item);
    porTipo.set(tipo, itens);
  }
  return porTipo;
}

function citacaoDoCampo(campo: string, mensagem: string): readonly [string, ItemDeCitacao] {
  const citado = campo.slice(PREFIXO_DE_CITACAO.length);
  const separador = citado.indexOf('.');
  if (separador <= 0 || separador === citado.length - 1) {
    return [SEM_TIPO, { codigo: citado, mensagem }];
  }
  return [citado.slice(0, separador), { codigo: citado.slice(separador + 1), mensagem }];
}

/** Se a recusa é de uma citação, e não de um campo do formulário. */
export function ehCitacao(campo: string): boolean {
  return campo.startsWith(PREFIXO_DE_CITACAO);
}
