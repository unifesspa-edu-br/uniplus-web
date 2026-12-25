/**
 * Fuso em que o dia civil do certame começa e termina, e em que todo prazo do processo é contado
 * (UNI-REQ-0111). É o fuso que a API congela na publicação; não é preferência de exibição.
 */
export const FUSO_INSTITUCIONAL = 'America/Belem';

export type FormatoDataBr =
  | 'short'
  | 'long'
  | 'datetime'
  | 'datetimeSeconds'
  | 'shortMonth'
  | 'hora';
export type EntradaDataBr = Date | string | null | undefined;

/** A hora de parede num fuso: o que um campo de data e hora entrega, sem deslocamento. */
export interface HoraDeParede {
  readonly ano: number;
  readonly mes: number;
  readonly dia: number;
  readonly hora: number;
  readonly minuto: number;
  readonly segundo: number;
}

/** Data-hora com designador de zona explícito (`Z` ou `±hh:mm`). */
const DATA_HORA_COM_ZONA = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;
export function temFormatoDataHoraComFuso(texto: string): boolean {
  return DATA_HORA_COM_ZONA.test(texto);
}

const DATA_HORA_LOCAL = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?$/;
const DATA_ISO = /^(\d{4})-(\d{2})-(\d{2})$/;
const DATA_BR_COM_HIFEN = /^(\d{2})-(\d{2})-(\d{4})$/;

const DIAS_POR_MES = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const MS_POR_DIA = 24 * 60 * 60 * 1_000;

const DATA: Intl.DateTimeFormatOptions = { day: '2-digit', month: '2-digit', year: 'numeric' };
const HORA: Intl.DateTimeFormatOptions = { hour: '2-digit', minute: '2-digit', hour12: false };

const OPCOES_POR_FORMATO: Record<FormatoDataBr, Intl.DateTimeFormatOptions> = {
  short: DATA,
  shortMonth: { day: '2-digit', month: 'short', year: 'numeric' },
  long: { day: '2-digit', month: 'long', year: 'numeric' },
  datetime: { ...DATA, ...HORA },
  datetimeSeconds: { ...DATA, ...HORA, second: '2-digit' },
  hora: HORA,
};

/**
 * Construir um `Intl.DateTimeFormat` custa mais do que formatar, e as telas formatam a cada
 * detecção de mudanças: um formatador por formato e fuso, criado na primeira vez.
 */
const formatadores = new Map<string, Intl.DateTimeFormat>();

function formatador(
  locale: string,
  opcoes: Intl.DateTimeFormatOptions,
  fuso: string,
  chave: string,
): Intl.DateTimeFormat {
  const existente = formatadores.get(chave);
  if (existente) return existente;
  const novo = new Intl.DateTimeFormat(locale, { ...opcoes, timeZone: fuso });
  formatadores.set(chave, novo);
  return novo;
}

function formatadorDoFormato(formato: FormatoDataBr, fuso: string): Intl.DateTimeFormat {
  return formatador('pt-BR', OPCOES_POR_FORMATO[formato], fuso, `${formato}|${fuso}`);
}

/**
 * Data ou instante como as telas do Uni+ o mostram, em pt-BR e no fuso dado — por padrão, o
 * institucional. A hora de parede sem zona (`AAAA-MM-DDTHH:mm`) é lida nesse mesmo fuso, para que
 * a hora exibida seja a escrita. A data pura (`AAAA-MM-DD`, `DD-MM-AAAA`) não tem fuso: é
 * formatada como data de calendário, sem passar por instante. Entrada vazia ou inválida vira texto
 * vazio.
 */
export function formatarDataBr(
  entrada: EntradaDataBr,
  formato: FormatoDataBr = 'short',
  fuso: string = FUSO_INSTITUCIONAL,
): string {
  if (!entrada) return '';
  const lida = entrada instanceof Date ? { instante: entrada, fuso } : lerEntrada(entrada, fuso);
  if (!lida || Number.isNaN(lida.instante.getTime())) return '';
  const intl = formatadorDoFormato(formato, lida.fuso);
  return formato === 'shortMonth'
    ? diaMesAbreviadoAno(intl, lida.instante)
    : comVirgulaAntesDaHora(intl, lida.instante);
}

/** O separador entre data e hora varia com o navegador (o Safari usa só espaço). */
function comVirgulaAntesDaHora(intl: Intl.DateTimeFormat, instante: Date): string {
  const partes = intl.formatToParts(instante);
  const textos = partes.map(({ type, value }, i) =>
    type === 'literal' && partes[i - 1]?.type === 'year' ? ', ' : value,
  );
  return textos.join('');
}

/** O Intl abrevia o mês com ponto ("jun."); a tela mostra "05 jun 2026". */
function diaMesAbreviadoAno(intl: Intl.DateTimeFormat, instante: Date): string {
  const partes = partesDoIntl(intl, instante);
  return `${partes.get('day') ?? ''} ${(partes.get('month') ?? '').replace('.', '')} ${partes.get('year') ?? ''}`;
}

/**
 * Data de calendário `AAAA-MM-DD`, sem hora nem fuso, ancorada à meia-noite UTC e lida só por
 * `getUTC*`: UTC nunca pula dia civil, e um fuso que começou o horário de verão à meia-noite
 * (Belém em 25/10/1987) faria a data cair no dia anterior. Data inexistente vira `null`.
 */
export function lerDataIso(texto: string): Date | null {
  const partes = DATA_ISO.exec(texto.trim());
  if (!partes) return null;
  const [ano, mes, dia] = partes.slice(1, 4).map(Number);
  return dataPura(ano, mes, dia);
}

/**
 * O dia de calendário do contrato: o texto exatamente `AAAA-MM-DD`, sem espaços, de um dia que existe,
 * como o `DiaDoCalendario.Ler` da API lê a resposta e o limite de data. Nulo em qualquer outra forma.
 */
export function diaDoCalendario(texto: string): string | null {
  const partes = DATA_ISO.exec(texto);
  if (!partes) return null;
  const [ano, mes, dia] = partes.slice(1, 4).map(Number);
  return dataGregorianaValida(ano, mes, dia) ? texto : null;
}

/** O dia de calendário `AAAA-MM-DD` em que o instante cai no fuso dado. */
export function diaNoFuso(instante: Date, fuso: string = FUSO_INSTITUCIONAL): string {
  const { ano, mes, dia } = partesNoFuso(instante, fuso);
  return `${ano}-${mes}-${dia}`;
}

/**
 * O dia `AAAA-MM-DD` deslocado em anos e depois em dias, a mesma conta de `DateOnly.AddYears` e
 * `AddDays` da API: o 29 de fevereiro que cai em ano sem ele vira 28. Nulo quando o dia não é uma
 * data válida ou o resultado sai do calendário de quatro dígitos.
 */
export function deslocarDia(dia: string, anos: number, dias: number): string | null {
  const data = lerDataIso(dia);
  if (!data) return null;
  const ano = data.getUTCFullYear() + anos;
  const mes = data.getUTCMonth() + 1;
  const ultimoDia = dataGregorianaValida(ano, mes, data.getUTCDate()) ? data.getUTCDate() : 28;
  const deslocada = dataPura(ano, mes, ultimoDia);
  if (!deslocada) return null;
  deslocada.setUTCDate(deslocada.getUTCDate() + dias);
  const resultado = deslocada.getUTCFullYear();
  return resultado < 1 || resultado > 9999 ? null : diaIso(deslocada);
}

function diaIso(data: Date): string {
  const ano = String(data.getUTCFullYear()).padStart(4, '0');
  const mes = String(data.getUTCMonth() + 1).padStart(2, '0');
  return `${ano}-${mes}-${String(data.getUTCDate()).padStart(2, '0')}`;
}

/**
 * Valida ano, mês e dia por aritmética de calendário gregoriano, sem construir `Date`: um
 * round-trip por `new Date(...)` com getters locais rejeitaria uma data real nos fusos que
 * suprimem um dia civil numa transição (`Pacific/Apia` pulou 30/12/2011), conforme o fuso de
 * quem executa.
 */
export function dataGregorianaValida(ano: number, mes: number, dia: number): boolean {
  if (mes < 1 || mes > 12) return false;
  const bissexto = (ano % 4 === 0 && ano % 100 !== 0) || ano % 400 === 0;
  const diasNoMes = mes === 2 && bissexto ? 29 : DIAS_POR_MES[mes - 1];
  return dia >= 1 && dia <= diasNoMes;
}

/**
 * O instante que uma hora de parede representa no fuso dado. O deslocamento é perguntado ao
 * `Intl` para a própria data, em vez de fixado em `-03:00`, que acertaria hoje e passaria a
 * mentir se a regra do fuso mudasse.
 *
 * Perto de uma virada de horário de verão, a hora de parede pode não existir (a lacuna, quando o
 * relógio salta) ou existir duas vezes (a sobreposição, quando volta). A resolução é a
 * "compatível" de Temporal e de java.time: na lacuna, avança para o instante seguinte; na
 * sobreposição, fica com o mais cedo.
 */
export function instanteDaHoraDeParede(
  horaDeParede: HoraDeParede,
  fuso: string = FUSO_INSTITUCIONAL,
): Date {
  const utc = milissegundosEmUtc(horaDeParede);
  const { antes, depois } = deslocamentosAoRedorDe(utc, fuso);
  const candidato = [utc - antes, utc - depois]
    .sort((a, b) => a - b)
    .find((instante) => mesmaHoraDeParede(new Date(instante), horaDeParede, fuso));
  // Sem candidato, a hora cai na lacuna: lida com o deslocamento de antes da virada, ela avança
  // tanto quanto o relógio saltou.
  return new Date(candidato ?? utc - antes);
}

/** Os milissegundos que a hora de parede teria se o relógio estivesse em UTC. */
function milissegundosEmUtc(parede: HoraDeParede): number {
  const { ano, mes, dia, hora, minuto, segundo } = parede;
  const data = new Date(0);
  data.setUTCFullYear(ano, mes - 1, dia);
  data.setUTCHours(hora, minuto, segundo, 0);
  return data.getTime();
}

/**
 * Os deslocamentos de antes e de depois de uma eventual virada: um dia de folga basta, porque
 * nenhum fuso muda de regra duas vezes em dois dias.
 */
function deslocamentosAoRedorDe(utc: number, fuso: string): { antes: number; depois: number } {
  return {
    antes: deslocamentoEmMilissegundos(new Date(utc - MS_POR_DIA), fuso),
    depois: deslocamentoEmMilissegundos(new Date(utc + MS_POR_DIA), fuso),
  };
}

/** Deslocamento do fuso em relação a UTC, em minutos, no instante dado (Belém hoje: −180). */
export function deslocamentoDoFusoEmMinutos(
  instante: Date,
  fuso: string = FUSO_INSTITUCIONAL,
): number {
  return Math.round(deslocamentoEmMilissegundos(instante, fuso) / 60_000);
}

/**
 * Em milissegundos, para não arredondar os deslocamentos históricos que não são de minutos
 * inteiros (a hora média local de Belém, antes de 1914, era −3:13:56).
 */
function deslocamentoEmMilissegundos(instante: Date, fuso: string): number {
  const parede = horaDeParedeDasPartes(partesNoFuso(instante, fuso));
  // O instante pode trazer milissegundos; a hora de parede, não.
  const semMilissegundos = Math.floor(instante.getTime() / 1_000) * 1_000;
  return milissegundosEmUtc(parede) - semMilissegundos;
}

function horaDeParedeDasPartes(partes: PartesDoInstante): HoraDeParede {
  return {
    ano: Number(partes.ano),
    mes: Number(partes.mes),
    dia: Number(partes.dia),
    hora: Number(partes.hora),
    minuto: Number(partes.minuto),
    segundo: Number(partes.segundo),
  };
}

/** As partes da hora de parede de um instante no fuso dado, com dois dígitos (ano com quatro). */
export interface PartesDoInstante {
  readonly ano: string;
  readonly mes: string;
  readonly dia: string;
  readonly hora: string;
  readonly minuto: string;
  readonly segundo: string;
}

const OPCOES_DAS_PARTES: Intl.DateTimeFormatOptions = {
  hour12: false,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
};

function formatadorDasPartes(fuso: string): Intl.DateTimeFormat {
  return formatador('en-CA', OPCOES_DAS_PARTES, fuso, `partes|${fuso}`);
}

function partesDoIntl(intl: Intl.DateTimeFormat, instante: Date): Map<string, string> {
  return new Map(intl.formatToParts(instante).map((p) => [p.type, p.value]));
}

export function partesNoFuso(instante: Date, fuso: string = FUSO_INSTITUCIONAL): PartesDoInstante {
  const encontradas = partesDoIntl(formatadorDasPartes(fuso), instante);
  const hora = encontradas.get('hour') ?? '00';
  return {
    ano: (encontradas.get('year') ?? '0').padStart(4, '0'),
    mes: encontradas.get('month') ?? '01',
    dia: encontradas.get('day') ?? '01',
    // `hour12: false` produz 24 para a meia-noite em alguns motores.
    hora: hora === '24' ? '00' : hora,
    minuto: encontradas.get('minute') ?? '00',
    segundo: encontradas.get('second') ?? '00',
  };
}

function mesmaHoraDeParede(instante: Date, esperada: HoraDeParede, fuso: string): boolean {
  const partes = partesNoFuso(instante, fuso);
  return (
    Number(partes.ano) === esperada.ano &&
    Number(partes.mes) === esperada.mes &&
    Number(partes.dia) === esperada.dia &&
    Number(partes.hora) === esperada.hora &&
    Number(partes.minuto) === esperada.minuto &&
    Number(partes.segundo) === esperada.segundo
  );
}

/** O instante a formatar e o fuso em que formatá-lo; a data pura se formata em UTC. */
interface EntradaLida {
  readonly instante: Date;
  readonly fuso: string;
}

function lerEntrada(texto: string, fuso: string): EntradaLida | null {
  if (temFormatoDataHoraComFuso(texto)) return lerInstanteComZona(texto, fuso);
  const local = DATA_HORA_LOCAL.exec(texto);
  return local ? lerHoraDeParede(local, fuso) : lerDataSemHora(texto);
}

function lerInstanteComZona(texto: string, fuso: string): EntradaLida | null {
  const instante = new Date(texto);
  return Number.isNaN(instante.getTime()) ? null : { instante, fuso };
}

function lerHoraDeParede(local: RegExpExecArray, fuso: string): EntradaLida | null {
  const [ano, mes, dia, hora, minuto] = local.slice(1, 6).map(Number);
  const segundo = Number(local[6] ?? 0);
  return dataGregorianaValida(ano, mes, dia) && horaValida(hora, minuto, segundo)
    ? { instante: instanteDaHoraDeParede({ ano, mes, dia, hora, minuto, segundo }, fuso), fuso }
    : null;
}

function lerDataSemHora(texto: string): EntradaLida | null {
  const br = DATA_BR_COM_HIFEN.exec(texto);
  const data = br ? dataPura(Number(br[3]), Number(br[2]), Number(br[1])) : lerDataIso(texto);
  return data ? { instante: data, fuso: 'UTC' } : null;
}

function dataPura(ano: number, mes: number, dia: number): Date | null {
  if (!dataGregorianaValida(ano, mes, dia)) return null;
  const data = new Date(0);
  data.setUTCFullYear(ano, mes - 1, dia);
  return data;
}

function horaValida(hora: number, minuto: number, segundo: number): boolean {
  return hora >= 0 && hora <= 23 && minuto >= 0 && minuto <= 59 && segundo >= 0 && segundo <= 59;
}

export function formatarDataComFuso(instante: string, fuso: { id: string; nome: string }): string {
  return `${formatarDataBr(instante, 'datetime', fuso.id)}, horário de ${fuso.nome}`;
}
