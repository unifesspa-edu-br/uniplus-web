import { chavesCitadas } from '../../wizard/documento/exigencias/regras-no-documento';
import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { type recusasDoProblema } from '@uniplus/shared-core/http';
import { recusaSegura } from '../recusa-segura';
import { recusaDaExigenciaDoServidor } from '../../wizard/shared/orientacao-da-recusa-do-dado';

type Recusa = ReturnType<typeof recusasDoProblema>['deCampo'][number];
export interface RecusaPorExigencia {
  readonly recusa: Recusa;
  readonly chaves: readonly string[];
}

export function recusasPorExigencia(
  recusas: readonly Recusa[],
  documento: DocumentoDaConfiguracao | null,
  titulo: string,
): RecusaPorExigencia[] {
  return recusas
    .filter(
      ({ campo }) => campo === '/documentosExigidos' || campo.startsWith('/documentosExigidos/'),
    )
    .map((recusa) => ({
      recusa: recusaSegura({ ...recusa, mensagem: textoDaRecusa(recusa, titulo) }, titulo),
      chaves: chavesDoPonteiro(recusa.campo, documento),
    }));
}
export function chavesDoPonteiro(
  campo: string,
  documento: DocumentoDaConfiguracao | null,
): string[] {
  const exigencia = /^\/documentosExigidos\/exigencias\/(\d+)(?:\/|$)/.exec(campo);
  if (exigencia) {
    const chave = documento?.documentosExigidos?.exigencias?.[Number(exigencia[1])]?.chave;
    return chave ? [chave] : [];
  }
  return chavesDaRegraApontada(campo, documento);
}
function chavesDaRegraApontada(campo: string, documento: DocumentoDaConfiguracao | null): string[] {
  const regra = /^\/documentosExigidos\/regrasDeComprovacao\/(\d+)((?:\/itens\/\d+)*)(?:\/|$)/.exec(
    campo,
  );
  if (!regra) return [];
  let selecionada = documento?.documentosExigidos?.regrasDeComprovacao?.[Number(regra[1])];
  for (const trecho of regra[2].matchAll(/\/itens\/(\d+)/g))
    selecionada = selecionada?.itens?.[Number(trecho[1])];
  return selecionada ? [...chavesCitadas([selecionada])] : [];
}

function textoDaRecusa(recusa: Recusa, titulo: string): string {
  const catalogada = recusaDaExigenciaDoServidor({ code: recusa.codigo, errors: [] });
  return catalogada || recusa.mensagem || titulo;
}

export function identificadorDaExigencia(chave: string): string {
  return `retificacao-exigencia-${encodeURIComponent(chave)}`;
}
