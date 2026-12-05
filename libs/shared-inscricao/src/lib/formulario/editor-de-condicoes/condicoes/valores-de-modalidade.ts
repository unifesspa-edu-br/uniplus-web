import type { DadoDoCatalogo, DadoEscolhivel } from './dados-escolhiveis';

export interface ModalidadesOferecidas {
  readonly codigos: readonly string[];
  readonly rotulos: ReadonlyMap<string, string>;
}

export function dominiosDeModalidade(
  dados: readonly DadoDoCatalogo[],
  codigos: readonly string[],
): ReadonlyMap<string, readonly string[]> {
  return new Map(dados.filter(ehFonteDeModalidade).map((dado) => [dado.codigo, codigos]));
}

export function rotulosDeModalidade(
  dados: readonly DadoDoCatalogo[],
  rotulos: ReadonlyMap<string, string>,
): ReadonlyMap<string, ReadonlyMap<string, string>> {
  return new Map(dados.filter(ehFonteDeModalidade).map((dado) => [dado.codigo, rotulos]));
}

export function comRotulosDosValores(
  dados: readonly DadoEscolhivel[],
  rotulos: ReadonlyMap<string, ReadonlyMap<string, string>>,
): readonly DadoEscolhivel[] {
  return dados.map((dado) => {
    const dosValores = rotulos.get(dado.codigo);
    return dosValores === undefined ? dado : { ...dado, rotulos: dosValores };
  });
}

function ehFonteDeModalidade(dado: DadoDoCatalogo): boolean {
  return dado.fonteValores?.codigo === 'MODALIDADE';
}

export function modalidadeCitavelNaInscricao(dado: DadoDoCatalogo): boolean {
  return (
    ehFonteDeModalidade(dado) &&
    dado.origem?.codigo === 'CALCULADO' &&
    dado.binding.startsWith('REGRA_DE_CALCULO:')
  );
}
