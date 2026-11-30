import {
  BLOCO_COMPROVACAO_DOCUMENTAL,
  campoEm,
  campoIndexado,
  type ErroDoServidor,
} from './formulario-do-candidato.model';
import { ehCampoDeDocumento } from './envio-de-documentos';
import { atualizarRecusasDaLista } from './recusas-da-lista';
import type { OcorrenciaSimulada } from './interpretador/regras-do-formulario';
import type { PassoDoFormulario } from './passos-do-formulario';

/** Atualiza a recusa de uma ocorrência ou a descarta quando a resposta recusada muda. */
export function atualizarRecusaDoGrupo(
  erro: ErroDoServidor,
  grupo: string,
  antes: readonly OcorrenciaSimulada[] | undefined,
  depois: readonly OcorrenciaSimulada[] | undefined,
): readonly ErroDoServidor[] {
  if (!antes || !depois) return [];
  const ponto = pontoDaRecusa(erro, grupo, antes);
  if (!ponto) return [];
  const atual = depois.find((ocorrencia) => ocorrencia.id === ponto.ocorrencia.id);
  if (!atual) return [];
  return atualizarRecusaDaOcorrencia(erro, grupo, ponto, atual);
}

function atualizarRecusaDaOcorrencia(
  erro: ErroDoServidor,
  grupo: string,
  ponto: { ocorrencia: OcorrenciaSimulada; fato: string | null },
  atual: OcorrenciaSimulada,
): readonly ErroDoServidor[] {
  if (ponto.fato && /\[\d+\]$/.test(erro.campo))
    return atualizarRecusaIndexada(erro, grupo, ponto.ocorrencia, atual);
  return mesmoValor(
    respostaRecusada(ponto.ocorrencia, ponto.fato),
    respostaRecusada(atual, ponto.fato),
  )
    ? [erro]
    : [];
}

function atualizarRecusaIndexada(
  erro: ErroDoServidor,
  grupo: string,
  antes: OcorrenciaSimulada,
  depois: OcorrenciaSimulada,
): readonly ErroDoServidor[] {
  const campo = erro.campo.replace(/\[\d+\]$/, '');
  const fato = campo.slice(`${grupo}.${antes.id}.`.length);
  return atualizarRecusasDaLista([erro], campo, antes.respostas?.[fato], depois.respostas?.[fato]);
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
  if (fato === null) return ocorrencia.respostas;
  return ocorrencia.respostas?.[fato];
}

function mesmoValor(a: unknown, b: unknown): boolean {
  return JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
}

/** O campo — o código de um campo, grupo ou termo, ou de dentro de um grupo — é deste passo. */
export function contemOCampo(passo: PassoDoFormulario, campo: string): boolean {
  return (
    passo.campos.some(
      (c) => campo === c.campo.fatoCodigo || campoIndexado(campo, c.campo.fatoCodigo),
    ) ||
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
