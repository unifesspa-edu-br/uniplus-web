import type { CodigoDoFormato } from '../../codigos-do-contrato';
import type { DefinicaoItem } from './definicao-do-formulario';
import { ehFormatoConhecido } from './formatos';
import { lerRestricao } from './leitura-da-restricao';
import { lerExibicaoEObrigatoriedade, lerImpedimento } from './leitura-do-predicado';
import { codigo, lista, Recusa } from './leitura-dos-valores';
import { dadosCitadosPor } from './predicado';
import type { ItemDasRegras, RegrasDoItemDasRegras } from './regras-do-formulario';
import { FormatoDeTexto, type Restricao } from './restricoes';

type RegrasLidasDoItem = Omit<
  DefinicaoItem,
  'dadoCodigo' | 'restricoesDaResposta' | 'dadosCitados'
> & {
  readonly restricoes: readonly Restricao[];
};

export function lerItem(item: ItemDasRegras, caminho: string): DefinicaoItem {
  const dadoCodigo = codigo(item.dadoCodigo, `${caminho}.dadoCodigo`);
  const { restricoes, ...regras } = lerRegrasDoItem(item.regras, `${caminho}.regras`, dadoCodigo);
  lista(item.oferta, `${caminho}.oferta`, (valor) => valor);
  const formato = lerFormato(item.formato, `${caminho}.formato`);

  const lido = {
    dadoCodigo,
    ...regras,
    restricoesDaResposta:
      formato === null ? restricoes : [...restricoes, new FormatoDeTexto(formato)],
  };
  return { ...lido, dadosCitados: dadosCitadosPeloItem(lido, restricoes) };
}

function lerRegrasDoItem(
  regras: RegrasDoItemDasRegras,
  caminho: string,
  dadoCodigo: string,
): RegrasLidasDoItem {
  const dono = `campo '${dadoCodigo}'`;
  const { exibicao, obrigatoriedade } = lerExibicaoEObrigatoriedade(regras, caminho, dono);
  return {
    exibicao,
    obrigatoriedade,
    restricoes: lista(regras.restricoes, `${caminho}.restricoes`, lerRestricao),
    impedimento: lerImpedimento(regras.impedimento, `${caminho}.impedimento`),
  };
}

function dadosCitadosPeloItem(
  item: Omit<DefinicaoItem, 'dadosCitados'>,
  restricoes: readonly Restricao[],
): string[] {
  return [
    ...new Set([
      ...dadosCitadosPor(item.exibicao),
      ...dadosCitadosPor(item.obrigatoriedade.predicado),
      ...restricoes.flatMap((r) => r.dadosCitados),
      ...dadosCitadosPor(item.impedimento).filter((f) => f !== item.dadoCodigo),
    ]),
  ];
}

function lerFormato(formato: string | null | undefined, caminho: string): CodigoDoFormato | null {
  if (formato === null || formato === undefined) return null;
  if (!ehFormatoConhecido(formato)) {
    throw new Recusa(caminho, `O formato de texto '${formato}' não é do vocabulário do catálogo.`);
  }
  return formato;
}
