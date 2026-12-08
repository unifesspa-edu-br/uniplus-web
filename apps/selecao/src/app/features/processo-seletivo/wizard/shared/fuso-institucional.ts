import {
  deslocamentoDoFusoEmMinutos,
  diaNoFuso,
  instanteDaHoraDeParede,
  partesNoFuso,
} from '@uniplus/shared-utils';

/**
 * O dia de hoje no fuso institucional, em `AAAA-MM-DD`.
 *
 * `new Date().toISOString()` devolveria a data em UTC, que já é a de amanhã
 * depois das 21h em Belém. Uma vigência conferida assim ofereceria um ato horas
 * antes de ele valer — e o servidor, que confere no seu próprio relógio, o
 * recusaria — ou tiraria da lista, cedo demais, um que ainda vale.
 */
export function hojeNoFusoInstitucional(agora: Date = new Date()): string {
  return diaNoFuso(agora);
}

/**
 * Instante ISO a partir do que o campo de data e hora entrega.
 *
 * O `<input type="datetime-local">` devolve `AAAA-MM-DDTHH:mm` **sem fuso**: é
 * uma hora de parede, e sozinha não identifica um momento. Quem a lê no fuso do
 * navegador transforma "8h em Belém" no que forem 8h em São Paulo, e o prazo
 * publicado passa a valer uma hora antes ou depois do que se declarou.
 *
 * A hora digitada é sempre a do fuso institucional, porque é nele que o certame
 * conta os prazos — não no fuso de quem preenche. O deslocamento é perguntado ao
 * `Intl` para a data em questão, em vez de fixado em `-03:00`: fixar acerta hoje
 * e passa a mentir se a regra do fuso mudar, e o erro só apareceria no prazo já
 * publicado.
 */
export function instanteDoCampo(valorLocal: string): string | null {
  const campo = lerCampoDeDataEHora(valorLocal);
  if (campo === null) return null;
  const deslocamento = deslocamentoDoFusoEmMinutos(instanteDaHoraDeParede(campo.horaDeParede));
  return `${campo.data}T${campo.relogio}${sufixoDoDeslocamento(deslocamento)}`;
}

/**
 * Os segundos são opcionais: o campo os devolve quando o valor hidratado os trazia, e não os
 * devolve quando o operador editou. Recusá-los faria a janela declarada com segundos voltar como
 * "não declarada" na gravação seguinte.
 */
const FORMATO_DO_CAMPO = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/;

function lerCampoDeDataEHora(valorLocal: string): {
  readonly horaDeParede: Parameters<typeof instanteDaHoraDeParede>[0];
  readonly data: string;
  readonly relogio: string;
} | null {
  const partes = FORMATO_DO_CAMPO.exec(valorLocal.trim());
  if (partes === null) return null;
  const [, ano, mes, dia, hora, minuto, segundo] = partes.map(Number);
  const semSegundo = Number.isNaN(segundo);
  return {
    horaDeParede: { ano, mes, dia, hora, minuto, segundo: semSegundo ? 0 : segundo },
    data: `${partes[1]}-${partes[2]}-${partes[3]}`,
    relogio: `${partes[4]}:${partes[5]}:${semSegundo ? '00' : partes[6]}`,
  };
}

/**
 * A primeira hora de hoje no fuso institucional, no formato que o campo de data e hora usa.
 *
 * É o piso que faz sentido oferecer a quem monta um cronograma: certame não se agenda para
 * ontem. O dia vem do fuso de Belém, e não do relógio do navegador — quem configura de outro
 * estado, ou depois das 21h, veria "hoje" um dia à frente e o campo ofereceria uma data que
 * ainda não chegou para o certame.
 */
export function inicioDeHojeNoFusoInstitucional(agora: Date = new Date()): string {
  return `${hojeNoFusoInstitucional(agora)}T00:00`;
}

/**
 * O menor valor que um campo de data e hora deve aceitar, dados os limites que se aplicam a ele.
 *
 * Devolve o mais restritivo dos limites — o mais tardio —, <b>exceto</b> quando o campo já
 * carrega um valor anterior a ele. Essa exceção é o ponto: um certame publicado em janeiro tem
 * a inscrição de fevereiro no passado, e retificá-lo em março não pode esbarrar num piso que
 * invalida o que já aconteceu. O piso governa a escolha de data nova, nunca condena a antiga.
 *
 * Compara como texto porque o formato é ordenável por natureza — `AAAA-MM-DDTHH:mm` cresce da
 * esquerda para a direita —, e converter para `Date` só para comparar traria de volta a questão
 * de fuso que o formato já resolve.
 */
export function pisoDoCampoDeData(
  valorAtual: string,
  ...limites: readonly (string | null | undefined)[]
): string | null {
  const aplicaveis = limites.filter((limite): limite is string => !!limite && limite !== '');
  if (aplicaveis.length === 0) return null;

  const maisTardio = aplicaveis.reduce((maior, limite) => (limite > maior ? limite : maior));

  return valorAtual !== '' && valorAtual < maisTardio ? valorAtual : maisTardio;
}

/**
 * O que o campo de data e hora precisa exibir para um instante gravado: a hora
 * de parede no fuso institucional, que é como ela foi declarada.
 */
export function campoDoInstante(instanteIso: string): string {
  const instante = new Date(instanteIso);
  if (Number.isNaN(instante.getTime())) return '';

  const partes = partesNoFuso(instante);
  const relogio = `${partes.hora}:${partes.minuto}`;

  // Os segundos entram quando existem. O prazo que termina às 23:59:59 é declaração comum, e
  // truncá-lo para 23:59 encurtava a janela em 59 segundos a cada regravação — inclusive na
  // varredura que a publicação faz dos passos anteriores, sem ninguém ter editado nada. O
  // campo aceita o valor com segundos; ao editar, o navegador devolve sem eles, que é
  // exatamente a intenção de quem editou.
  const segundos = partes.segundo ?? '00';
  return `${partes.ano}-${partes.mes}-${partes.dia}T${segundos === '00' ? relogio : `${relogio}:${segundos}`}`;
}

/**
 * Um instante para leitura, como `DD/MM/AAAA às HH:mm` no fuso institucional. Um
 * instante inválido volta como veio, em vez de sumir da tela.
 */
export function instanteLegivel(instanteIso: string): string {
  const instante = new Date(instanteIso);
  if (Number.isNaN(instante.getTime())) return instanteIso;

  const partes = partesNoFuso(instante);
  return `${partes.dia}/${partes.mes}/${partes.ano} às ${partes.hora}:${partes.minuto}`;
}

function sufixoDoDeslocamento(minutos: number): string {
  if (minutos === 0) return 'Z';
  const sinal = minutos > 0 ? '+' : '-';
  const absoluto = Math.abs(minutos);
  const horas = String(Math.floor(absoluto / 60)).padStart(2, '0');
  const resto = String(absoluto % 60).padStart(2, '0');
  return `${sinal}${horas}:${resto}`;
}

/** Instante legível com segundos quando eles são relevantes. */
export function instanteLegivelComSegundos(instanteIso: string): string {
  const instante = new Date(instanteIso);
  if (Number.isNaN(instante.getTime())) return instanteIso;
  const segundos = partesNoFuso(instante).segundo ?? '00';
  return `${instanteLegivel(instanteIso)}${segundos === '00' ? '' : `:${segundos}`}`;
}
