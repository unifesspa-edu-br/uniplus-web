import { cidadeDa, comoObjeto } from './endereco-do-campo';
import { dataGregorianaValida } from '@uniplus/shared-utils';
import type { ValorJson } from './interpretador/regras-do-formulario';

/** Um dado que o sistema calcula das respostas: o valor e como ele aparece ao candidato. */
export interface DerivadoDoSistema {
  readonly dadoCodigo: string;
  readonly valor: ValorJson;
  readonly exibicao: string;
}

/**
 * Os dados que o servidor calcula na submissão, calculados aqui só para mostrar e para as regras que os
 * citam: a idade na data de referência dos dados, e a UF e o município do endereço residencial. O
 * servidor é a autoridade — confere o endereço no Geo e recalcula tudo.
 */
export function derivadosDoSistema(
  respostas: Readonly<Record<string, ValorJson>>,
  dataDeReferenciaDosDados: string | null | undefined,
  diaDoEnvio?: string | null,
): DerivadoDoSistema[] {
  return [
    ...idadeDerivada(respostas, dataDeReferenciaDosDados, 'FAIXA_ETARIA'),
    ...idadeDerivada(respostas, diaDoEnvio, 'IDADE_NA_DATA_DO_ENVIO'),
    ...residenciaDerivada(respostas),
  ];
}

function idadeDerivada(
  respostas: Readonly<Record<string, ValorJson>>,
  referencia: string | null | undefined,
  dadoCodigo: string,
): DerivadoDoSistema[] {
  const nascimento = respostas['DATA_NASCIMENTO'];
  if (typeof nascimento !== 'string' || !referencia) return [];
  const idade = idadeEmAnos(nascimento, referencia);
  return idade === null ? [] : [{ dadoCodigo, valor: idade, exibicao: `${idade} anos` }];
}

function residenciaDerivada(respostas: Readonly<Record<string, ValorJson>>): DerivadoDoSistema[] {
  const cidade = cidadeDo(respostas['ENDERECO_RESIDENCIAL']);
  if (!cidade) return [];
  return [
    { dadoCodigo: 'UF_RESIDENCIA', valor: cidade.uf, exibicao: cidade.uf },
    {
      dadoCodigo: 'MUNICIPIO_RESIDENCIA',
      valor: cidade.codigoIbge,
      exibicao: cidade.nome ? `${cidade.nome} (${cidade.uf})` : cidade.codigoIbge,
    },
  ];
}

const DATA_ISO = /^(\d{4})-(\d{2})-(\d{2})$/;

/** A idade da pessoa candidata: sem valor para quem nasceu depois da data de referência. */
export function idadeEmAnos(nascimento: string, referencia: string): number | null {
  return nascimento <= referencia ? anosCompletos(nascimento, referencia) : null;
}

/**
 * Anos completos na data de referência — nunca na de hoje —, contados como o servidor conta os de quem é
 * da família: nascer depois da referência dá idade negativa, e a pessoa é menor. Nulo só para data
 * inválida.
 */
export function anosCompletos(nascimento: string, referencia: string): number | null {
  const n = DATA_ISO.exec(nascimento);
  const r = DATA_ISO.exec(referencia);
  if (!n || !r) return null;
  const [anoN, mesN, diaN] = [Number(n[1]), Number(n[2]), Number(n[3])];
  const [anoR, mesR, diaR] = [Number(r[1]), Number(r[2]), Number(r[3])];
  if (!datasValidas(nascimento, referencia)) return null;
  const diaDoAniversario = mesN === 2 && diaN === 29 && !anoBissexto(anoR) ? 28 : diaN;
  const fezAniversario = mesR > mesN || (mesR === mesN && diaR >= diaDoAniversario);
  return anoR - anoN - (fezAniversario ? 0 : 1);
}

function datasValidas(nascimento: string, referencia: string): boolean {
  return [nascimento, referencia].every((data) => {
    const [ano, mes, dia] = data.split('-').map(Number);
    return dataGregorianaValida(ano, mes, dia);
  });
}

function anoBissexto(ano: number): boolean {
  return ano % 4 === 0 && (ano % 100 !== 0 || ano % 400 === 0);
}

function cidadeDo(endereco: ValorJson | undefined) {
  const cidade = cidadeDa(comoObjeto(endereco)?.['cidade']);
  return cidade && cidade.codigoIbge !== '' && cidade.uf !== '' ? cidade : null;
}
