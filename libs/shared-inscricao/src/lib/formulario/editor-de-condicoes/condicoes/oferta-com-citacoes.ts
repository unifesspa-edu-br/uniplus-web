import {
  dadosEscolhiveis,
  dadosEscolhiveisComCitacoes,
  type DadoDoCatalogo,
  type DadoEscolhivel,
} from './dados-escolhiveis';

export interface CitacaoDeValor {
  readonly dado: string;
  readonly valores: readonly string[];
}

interface OpcoesDaOferta {
  readonly dominios: ReadonlyMap<string, readonly string[]>;
  readonly omitidos: readonly string[];
  readonly comMunicipios: boolean;
}

export function ofertaComCitacoes(
  dados: readonly DadoDoCatalogo[],
  permitidos: ReadonlySet<string>,
  citacoes: readonly CitacaoDeValor[],
  opcoes: OpcoesDaOferta,
): readonly DadoEscolhivel[] {
  const citados = valoresCitados(citacoes);
  const atuais = ofertaAtual(dados, permitidos, opcoes);
  const dominios = dominiosComCitacoes(citados, opcoes.dominios);
  const incluidos = dados.filter((dado) => permitidos.has(dado.codigo) || citados.has(dado.codigo));
  return dadosEscolhiveisComCitacoes(incluidos, dominios, new Set(citados.keys()), opcoes).map(
    (dado) => preservarDado(dado, atuais, citados, permitidos),
  );
}

function ofertaAtual(
  dados: readonly DadoDoCatalogo[],
  permitidos: ReadonlySet<string>,
  opcoes: OpcoesDaOferta,
): readonly DadoEscolhivel[] {
  return dadosEscolhiveis(
    dados.filter((dado) => permitidos.has(dado.codigo)),
    opcoes.dominios,
    opcoes.omitidos,
    opcoes.comMunicipios,
  );
}

function dominiosComCitacoes(
  citados: ReadonlyMap<string, readonly string[]>,
  dominios: ReadonlyMap<string, readonly string[]>,
): ReadonlyMap<string, readonly string[]> {
  return new Map([...citados, ...[...dominios].filter(([, valores]) => valores.length > 0)]);
}

function preservarDado(
  dado: DadoEscolhivel,
  atuais: readonly DadoEscolhivel[],
  citados: ReadonlyMap<string, readonly string[]>,
  permitidos: ReadonlySet<string>,
): DadoEscolhivel {
  if (atuais.some((atual) => atual.codigo === dado.codigo) && !dado.soSeMantemOndeJaCitado)
    return dado;
  return {
    ...dado,
    valores: valoresPreservados(dado, citados),
    soSeMantemOndeJaCitado: motivoDaPreservacao(dado, permitidos),
  };
}

function motivoDaPreservacao(dado: DadoEscolhivel, permitidos: ReadonlySet<string>) {
  return (
    dado.soSeMantemOndeJaCitado ??
    (permitidos.has(dado.codigo) ? 'DOMINIO_DINAMICO_VAZIO' : 'FORA_DO_ALCANCE')
  );
}

function valoresPreservados(
  dado: DadoEscolhivel,
  citados: ReadonlyMap<string, readonly string[]>,
): readonly string[] {
  if (dado.municipio || !dado.tipoDominio.startsWith('CATEGORICO')) return dado.valores;
  return [...new Set([...dado.valores, ...(citados.get(dado.codigo) ?? [])])];
}

function valoresCitados(
  citacoes: readonly CitacaoDeValor[],
): ReadonlyMap<string, readonly string[]> {
  const valores = new Map<string, string[]>();
  for (const citacao of citacoes) {
    valores.set(citacao.dado, [
      ...new Set([...(valores.get(citacao.dado) ?? []), ...citacao.valores.filter(Boolean)]),
    ]);
  }
  return valores;
}
