import type {
  GeracaoDeEnvioDto,
  ParteDoEnvioDto,
  RecebimentoDaParteDto,
} from '@uniplus/shared-data/selecao';

/** Identificador válido, derivado de um número, para os dados de teste do envio em partes. */
export function identificador(numero: number): string {
  return `01960000-0000-7000-0000-${numero.toString(16).padStart(12, '0')}`;
}

export function recebimentoDaParte(
  sobrescritas: Partial<RecebimentoDaParteDto> = {},
): RecebimentoDaParteDto {
  return {
    id: identificador(0x700),
    importacaoId: identificador(0x800),
    recebidoEm: '2026-10-27T12:00:00Z',
    ...sobrescritas,
  };
}

function recebimentosDaParte(
  numero: number,
  recebidoEm: readonly string[],
): readonly RecebimentoDaParteDto[] {
  return recebidoEm.map((quando, posicao) =>
    recebimentoDaParte({
      id: identificador(0x900 + numero * 16 + posicao),
      importacaoId: identificador(0xa00 + numero * 16 + posicao),
      recebidoEm: quando,
    }),
  );
}

/** Uma parte do envio; sem `recebidoEm`, o retorno dela ainda não chegou. */
export function parteDoEnvio(
  numero: number,
  opcoes: { readonly totalDeCpfs?: number; readonly recebidoEm?: readonly string[] } = {},
): ParteDoEnvioDto {
  const { totalDeCpfs = 1000, recebidoEm = [] } = opcoes;
  return { numero, totalDeCpfs, recebimentos: recebimentosDaParte(numero, recebidoEm) };
}

function totaisDasPartes(partes: readonly ParteDoEnvioDto[]) {
  return {
    totalDeCpfs: partes.reduce((soma, parte) => soma + parte.totalDeCpfs, 0),
    totalDePartes: partes.length,
    partesRecebidas: partes.filter((parte) => parte.recebimentos.length > 0).length,
  };
}

/**
 * Um envio gerado. Os totais saem das partes, a menos que o teste os informe; sem partes, o envio
 * tem uma só, de 1.000 CPFs, com o retorno pendente.
 */
export function envioAoInep(sobrescritas: Partial<GeracaoDeEnvioDto> = {}): GeracaoDeEnvioDto {
  const partes = sobrescritas.partes ?? [parteDoEnvio(1)];
  return {
    id: identificador(0x600),
    edicao: '2025',
    leiauteCodigo: 'ENVIO_CPF',
    leiauteVersao: 'v1',
    geradoPor: 'usuario-opaco',
    geradoPorNome: 'Betina Souza Lima',
    geradoEm: '2026-10-26T12:00:00Z',
    ...totaisDasPartes(partes),
    partes,
    ...sobrescritas,
  };
}
