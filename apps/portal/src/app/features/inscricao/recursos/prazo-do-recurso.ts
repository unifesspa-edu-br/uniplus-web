import { partesNoFuso } from '@uniplus/shared-utils';

const UM_MINUTO_EM_MILISSEGUNDOS = 60_000;

/**
 * Até quando o recurso é aceito, como "até as 23h59 de 28/01/2027 (horário de Belém)". A API informa o
 * primeiro instante em que o recurso não é mais aceito: quando ele é a meia-noite, dizer "até 0h" do dia
 * seguinte faria a pessoa contar um dia a mais, e o texto diz o último minuto do dia anterior.
 */
export function fimDoPrazoPorExtenso(encerraEm: string): string {
  const encerramento = new Date(encerraEm);
  const { hora, minuto, dia, mes, ano } = partesNoFuso(ultimoInstanteAExibir(encerramento));
  const artigo = Number(hora) <= 1 ? 'a' : 'as';
  return `até ${artigo} ${hora}h${minuto} de ${dia}/${mes}/${ano} (horário de Belém)`;
}

function ultimoInstanteAExibir(encerramento: Date): Date {
  const { hora, minuto } = partesNoFuso(encerramento);
  const meiaNoite = hora === '00' && minuto === '00';
  return meiaNoite ? new Date(encerramento.getTime() - UM_MINUTO_EM_MILISSEGUNDOS) : encerramento;
}
