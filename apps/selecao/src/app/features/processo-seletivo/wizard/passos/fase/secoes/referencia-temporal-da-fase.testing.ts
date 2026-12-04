import type { FaseDoCronograma } from '../../../processo-seletivo.models';
import { fase, ID_AVALIACAO, ID_HOMOLOGACAO } from '../fase.testing';
import type { ContextoDaFase } from '../fase-passo.testing';
import type { ReferenciaTemporalDaFase } from '../referencia-temporal-da-fase';

/** O id de um elemento da seção na fase aberta, a Avaliação. */
export const idDaReferencia = (sufixo: string): string => `fase-AVALIACAO-referencia-${sufixo}`;

/** A habilitação dos cenários: a fase que o cronograma tem depois da Avaliação. */
export const HABILITACAO = fase({
  tipoFaseId: ID_HOMOLOGACAO,
  codigo: 'HOMOLOGACAO_INSCRICOES',
  ordem: 2,
});

/** Abre a Avaliação, com a referência dada, num cronograma que também tem a habilitação. */
export function abrirComReferencia(
  tela: ContextoDaFase,
  referencia: ReferenciaTemporalDaFase | null = null,
): void {
  tela.comCronograma(fase({ referenciaTemporalDosDados: referencia }), HABILITACAO);
  tela.abrirFase(ID_AVALIACAO);
}

/** A fase aberta como o rascunho a guarda, que é o que a gravação do cronograma envia. */
export function faseAbertaNoRascunho(tela: ContextoDaFase): FaseDoCronograma {
  const aberta = tela.store
    .draft()
    .cronograma.fases.find((item) => item.tipoFaseId === ID_AVALIACAO);
  if (aberta === undefined) throw new Error('A Avaliação não está no rascunho.');
  return aberta;
}

/** O campo da seção, pelo sufixo do id. */
export function campoDaReferencia<T extends HTMLElement>(tela: ContextoDaFase, sufixo: string): T {
  const campo = tela.nativo.querySelector<T>(`#${idDaReferencia(sufixo)}`);
  if (campo === null) throw new Error(`O campo ${sufixo} não está na tela.`);
  return campo;
}

/** Escolhe um valor como a pessoa faria: muda o campo e dispara o evento que a tela escuta. */
export function escolher(tela: ContextoDaFase, sufixo: string, valor: string): void {
  const campo = campoDaReferencia<HTMLSelectElement | HTMLInputElement>(tela, sufixo);
  campo.value = valor;
  campo.dispatchEvent(new Event('change'));
  tela.detectar();
}
