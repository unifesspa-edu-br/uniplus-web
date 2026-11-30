import {
  BLOCO_COMPROVACAO_DOCUMENTAL,
  campoEm,
  type ErroDoServidor,
} from './formulario-do-candidato.model';
import { ehCampoDeDocumento } from './envio-de-documentos';
import type { OcorrenciaSimulada } from './interpretador/regras-do-formulario';
import type { PassoDoFormulario } from './passos-do-formulario';

/**
 * A recusa de dentro de um grupo segue de pé quando a ocorrência dela continua na lista e o que ela
 * recusa não mudou: o subcampo, se a recusa é dele, ou a ocorrência toda, se a recusa é dela. A do grupo
 * em si (cardinalidade) e a de ocorrência removida, nova ou fora da lista não sobrevivem à edição.
 */
export function erroSobrevive(
  erro: ErroDoServidor,
  grupo: string,
  antes: readonly OcorrenciaSimulada[] | undefined,
  depois: readonly OcorrenciaSimulada[] | undefined,
): boolean {
  if (!antes || !depois) return false;
  const anterioresPresentes = antes.filter((anterior) => depois.some((o) => o.id === anterior.id));
  const ponto = pontoDaRecusa(erro, grupo, anterioresPresentes);
  if (!ponto) return false;
  const atual = depois.find((ocorrencia) => ocorrencia.id === ponto.ocorrencia.id);
  const anterior = respostaRecusada(ponto.ocorrencia, ponto.fato);
  return atual !== undefined && mesmoValor(anterior, respostaRecusada(atual, ponto.fato));
}

function pontoDaRecusa(erro: ErroDoServidor, grupo: string, antes: readonly OcorrenciaSimulada[]) {
  const destino = erro.destino;
  if (destino.tipo !== 'ocorrencia' && destino.tipo !== 'campo-da-ocorrencia') return null;
  if (destino.grupo !== grupo) return null;
  const ocorrencia = antes.find((item) => item.id === destino.identificador);
  return ocorrencia
    ? { ocorrencia, fato: destino.tipo === 'ocorrencia' ? null : destino.dado }
    : null;
}

function respostaRecusada(ocorrencia: OcorrenciaSimulada, fato: string | null) {
  return fato === null ? ocorrencia.respostas : ocorrencia.respostas?.[fato];
}

function mesmoValor(a: unknown, b: unknown): boolean {
  return JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
}

/** O campo — o código de um campo, grupo ou termo, ou de dentro de um grupo — é deste passo. */
export function contemOCampo(passo: PassoDoFormulario, campo: string): boolean {
  return (
    passo.campos.some((c) => campo === c.campo.fatoCodigo) ||
    passo.grupos.some((g) => campoEm(campo, g.grupo.codigo)) ||
    passo.termos.some((t) => campo === t.termo.codigoNasRegras) ||
    (passo.bloco === BLOCO_COMPROVACAO_DOCUMENTAL && ehCampoDeDocumento(campo))
  );
}

export function tituloDasRecusas(quantidade: number): string {
  return quantidade === 1
    ? 'O servidor recusou 1 resposta desta seção'
    : `O servidor recusou ${quantidade} respostas desta seção`;
}
