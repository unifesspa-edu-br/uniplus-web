import {
  emOrdem,
  primeiraRecusaAtiva,
  type RecusaOrdenada,
} from '../../shared/recusas/ordem-das-recusas';
import type {
  DeclaracaoDaProvaPresencial,
  MunicipioDeProva,
} from './declaracao-da-prova-presencial';

export interface RecusasDaProvaPresencial {
  readonly escolha: readonly RecusaOrdenada[];
  readonly lista: readonly RecusaOrdenada[];
  readonly porMunicipio: ReadonlyMap<string, readonly RecusaOrdenada[]>;
}

function campoNormalizado(campo: string): string {
  return campo
    .replace(/^\$\./, '')
    .replace(/^request\./i, '')
    .replace(/^\//, '')
    .replace(/\/(\d+|\w+)/g, '.$1')
    .replace(/\[(\d+)\]/g, '.$1');
}

function municipioDoCampo(
  campo: string,
  municipios: readonly MunicipioDeProva[],
): { municipio: MunicipioDeProva; parte: string | undefined } | undefined {
  const partes = /^provaPresencial\.municipios\.(\d+)(?:\.(codigoIbge|uf))?$/i.exec(campo);
  const municipio = partes === null ? undefined : municipios[Number(partes[1])];
  return municipio ? { municipio, parte: partes?.[2] } : undefined;
}

export function lugarDaRecusaDaProvaPresencial(
  campo: string,
  municipios: readonly MunicipioDeProva[],
): string | undefined {
  const normalizado = campoNormalizado(campo);
  if (/^provaPresencial$/i.test(normalizado)) return 'O processo tem prova presencial?';
  if (!/^provaPresencial\.municipios(?:\.|$)/i.test(normalizado)) return undefined;
  const resultado = municipioDoCampo(normalizado, municipios);
  const nome = resultado?.municipio.nome;
  if (!nome) return 'Municípios de prova';
  return resultado.parte?.toLowerCase() === 'uf' ? `UF de ${nome}` : nome;
}

function destinoDaRecusa(recusa: RecusaOrdenada): 'escolha' | 'lista' | 'outro' {
  const campo = campoNormalizado(recusa.campo).toLowerCase();
  if (campo === 'provapresencial') return 'escolha';
  if (campo.startsWith('provapresencial')) return 'lista';
  if (campo !== '') return 'outro';
  if (recusa.codigo === 'ProvaPresencial.PorDeclarar') return 'escolha';
  return recusa.codigo.startsWith('ProvaPresencial.') ? 'lista' : 'outro';
}

function repartirRecusasDaLista(
  recusas: readonly RecusaOrdenada[],
  municipiosEnviados: readonly MunicipioDeProva[],
): Pick<RecusasDaProvaPresencial, 'lista' | 'porMunicipio'> {
  const lista: RecusaOrdenada[] = [];
  const porMunicipio = new Map<string, RecusaOrdenada[]>();
  for (const recusa of recusas) {
    const codigo = municipioDoCampo(campoNormalizado(recusa.campo), municipiosEnviados)?.municipio
      .codigoIbge;
    if (codigo === undefined) lista.push(recusa);
    else porMunicipio.set(codigo, [...(porMunicipio.get(codigo) ?? []), recusa]);
  }
  return { lista, porMunicipio };
}

export function recusasDaProvaPresencial(
  recusas: readonly RecusaOrdenada[],
  municipiosEnviados: readonly MunicipioDeProva[],
): RecusasDaProvaPresencial {
  const ordenadas = emOrdem(recusas);
  return {
    escolha: ordenadas.filter((recusa) => destinoDaRecusa(recusa) === 'escolha'),
    ...repartirRecusasDaLista(
      ordenadas.filter((recusa) => destinoDaRecusa(recusa) === 'lista'),
      municipiosEnviados,
    ),
  };
}

/**
 * A recusa aponta um campo que o passo mostra: a escolha, a lista de municípios ou um município
 * da lista. A causa sem campo e a de campo que o passo não tem vão ao resumo do passo.
 */
export function eRecusaDeCampoDaProvaPresencial(recusa: RecusaOrdenada): boolean {
  return /^provaPresencial(\.municipios(\.\d+(\.(codigoIbge|uf))?)?)?$/i.test(
    campoNormalizado(recusa.campo),
  );
}

/**
 * As recusas que ainda valem depois de a pessoa editar a declaração: mudar a escolha tira as
 * recusas da escolha; mudar a lista declarada tira as da lista e as dos municípios que saíram dela; escolher "sem
 * prova" retira a lista declarada inteira.
 */
export function recusasQueSobramDaEdicao(
  recusas: RecusasDaProvaPresencial,
  antes: DeclaracaoDaProvaPresencial,
  depois: DeclaracaoDaProvaPresencial,
): RecusasDaProvaPresencial {
  const codigos = new Set(municipiosDeclarados(depois).map((municipio) => municipio.codigoIbge));
  const listaMudou = codigosDaLista(antes) !== codigosDaLista(depois);
  return {
    escolha: antes.temProvaPresencial === depois.temProvaPresencial ? recusas.escolha : [],
    lista: listaMudou ? [] : recusas.lista,
    porMunicipio: new Map([...recusas.porMunicipio].filter(([codigo]) => codigos.has(codigo))),
  };
}

function codigosDaLista(declaracao: DeclaracaoDaProvaPresencial): string {
  return municipiosDeclarados(declaracao)
    .map((municipio) => municipio.codigoIbge)
    .join('\u0000');
}

/** Sem prova presencial, os municípios que ficam no rascunho não são declarados. */
function municipiosDeclarados(
  declaracao: DeclaracaoDaProvaPresencial,
): readonly MunicipioDeProva[] {
  return declaracao.temProvaPresencial ? declaracao.municipios : [];
}

export function unirRecusasDaProvaPresencial(
  gravacao: RecusasDaProvaPresencial,
  publicacao: RecusasDaProvaPresencial,
): RecusasDaProvaPresencial {
  return {
    escolha: emOrdem([...gravacao.escolha, ...publicacao.escolha]),
    lista: emOrdem([...gravacao.lista, ...publicacao.lista]),
    porMunicipio: unirRecusasPorMunicipio(gravacao.porMunicipio, publicacao.porMunicipio),
  };
}

function unirRecusasPorMunicipio(
  gravacao: RecusasDaProvaPresencial['porMunicipio'],
  publicacao: RecusasDaProvaPresencial['porMunicipio'],
): RecusasDaProvaPresencial['porMunicipio'] {
  const codigos = new Set([...gravacao.keys(), ...publicacao.keys()]);
  return new Map(
    [...codigos].map((codigo) => [
      codigo,
      emOrdem([...(gravacao.get(codigo) ?? []), ...(publicacao.get(codigo) ?? [])]),
    ]),
  );
}

export function primeiraRecusaDaProvaPresencial(recusas: RecusasDaProvaPresencial) {
  const candidatas = [
    ...recusas.escolha.map((recusa) => ({ recusa, codigo: '' })),
    ...recusas.lista.map((recusa) => ({ recusa, codigo: '' })),
    ...[...recusas.porMunicipio].flatMap(([codigo, itens]) =>
      itens.map((recusa) => ({ recusa, codigo })),
    ),
  ];
  return primeiraRecusaAtiva(candidatas);
}
