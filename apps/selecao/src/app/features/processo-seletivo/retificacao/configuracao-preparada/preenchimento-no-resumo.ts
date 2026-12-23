import type {
  DocumentoDaConfiguracao,
  DocumentoDaConfiguracaoReferenciaDeRegra,
} from '@uniplus/shared-data/selecao';
import { codigoComNome } from '@uniplus/shared-utils';
import { porOrdem } from './ordem-no-resumo';
import { situacao, type NomesDosCadastros, type SituacaoNoArquivo } from './situacao-no-arquivo';

type Documento = DocumentoDaConfiguracao;
type Regra = DocumentoDaConfiguracaoReferenciaDeRegra;

const REGRAS: readonly [string, (documento: Documento) => Regra | undefined][] = [
  ['Regra de ocupação das vagas', (item) => item.preenchimentoDasVagas?.regraDeOcupacao],
  [
    'Regra do remanejamento das vagas',
    (item) =>
      item.preenchimentoDasVagas?.regraDoQuadroDeRemanejamento ?? item.ordemDeRemanejamento?.regra,
  ],
  ['Momento do remanejamento', (item) => item.preenchimentoDasVagas?.regraDoMomentoDoRemanejamento],
];

/** As regras do preenchimento e os destinos que mudam. A ordem de ocupação tem lista própria. */
export function mudancasDoPreenchimento(
  publicado: Documento,
  arquivo: Documento,
  nomes: NomesDosCadastros,
): SituacaoNoArquivo[] {
  if (!arquivo.preenchimentoDasVagas && !arquivo.ordemDeRemanejamento) return [];
  return [
    situacao('Regras que mudam', [
      ...regrasQueMudam(publicado, arquivo, nomes),
      ...(ordemDeOcupacaoSai(publicado, arquivo) ? ['A ordem de ocupação das vagas sai'] : []),
    ]),
    situacao('Modalidades que mudam de destino', destinosQueMudam(publicado, arquivo, nomes)),
  ].filter(({ itens }) => itens.length);
}

/** A ordem nova tem lista própria na tela; sem nenhuma modalidade, não há lista a mostrar. */
function ordemDeOcupacaoSai(publicado: Documento, arquivo: Documento): boolean {
  const total = (documento: Documento) =>
    documento.preenchimentoDasVagas?.ordemDeOcupacao?.length ?? 0;
  return total(publicado) > 0 && total(arquivo) === 0;
}

function regrasQueMudam(
  publicado: Documento,
  arquivo: Documento,
  nomes: NomesDosCadastros,
): string[] {
  const nome = (regra?: Regra) => (regra ? nomes.regra(regra) : 'não informada');
  return REGRAS.flatMap(([titulo, ler]) => {
    const [antes, depois] = [ler(publicado), ler(arquivo)];
    if (antes?.codigo === depois?.codigo && antes?.versao === depois?.versao) return [];
    return `${titulo}: antes, ${nome(antes)}; agora, ${nome(depois)}`;
  });
}

function destinosQueMudam(
  publicado: Documento,
  arquivo: Documento,
  { rotulos }: NomesDosCadastros,
): string[] {
  const [antes, depois] = [destinosPorModalidade(publicado), destinosPorModalidade(arquivo)];
  const modalidade = (codigo: string) => codigoComNome(codigo, rotulos.get(codigo));
  return [...new Set([...depois.keys(), ...antes.keys()])].flatMap((codigo) => {
    const [anteriores, atuais] = [antes.get(codigo) ?? [], depois.get(codigo) ?? []];
    if (JSON.stringify(anteriores) === JSON.stringify(atuais)) return [];
    const texto = (destinos: readonly string[]) => destinosPorExtenso(destinos.map(modalidade));
    return `${modalidade(codigo)}: antes, ${texto(anteriores)}; agora, ${texto(atuais)}`;
  });
}

/** Os nomes têm vírgula: com mais de um destino, cada um leva a posição dele na ordem. */
function destinosPorExtenso(destinos: readonly string[]): string {
  if (!destinos.length) return 'sem destino';
  return destinos.length === 1 ? destinos[0] : porOrdem(destinos);
}

function destinosPorModalidade(documento: Documento): Map<string, readonly string[]> {
  const quadro = documento.preenchimentoDasVagas?.quadroDeRemanejamento;
  return quadro
    ? new Map(quadro.map(({ modalidadeCodigo, destinos }) => [modalidadeCodigo, destinos ?? []]))
    : destinosDaFormaAntiga(documento.ordemDeRemanejamento);
}

/** Na forma antiga, o destino final vem à parte e é o último de cada modalidade que tem destinos. */
function destinosDaFormaAntiga(
  ordem: Documento['ordemDeRemanejamento'],
): Map<string, readonly string[]> {
  const pares = ordem?.destinos ?? [];
  const origens = [...new Set(pares.map(({ modalidadeOrigemCodigo }) => modalidadeOrigemCodigo))];
  return new Map(
    origens.map((origem) => {
      const daOrigem = pares.filter(({ modalidadeOrigemCodigo: codigo }) => codigo === origem);
      const destinos = daOrigem.map(({ modalidadeDestinoCodigo }) => modalidadeDestinoCodigo);
      return [origem, comDestinoFinal(origem, destinos, ordem?.destinoFinalCodigo)];
    }),
  );
}

function comDestinoFinal(origem: string, destinos: readonly string[], final?: string) {
  return final && final !== origem && !destinos.includes(final) ? [...destinos, final] : destinos;
}
