import { ancoraDaSecao } from '@uniplus/shared-inscricao/formulario';

export const ANCORA_DE_ENVIO = 'enviar-inscricao';

export interface PassosDoFormularioNaAncora {
  readonly formulario: string;
  readonly passos: readonly string[];
}

export interface DestinoDaAncora {
  readonly formulario: string;
  readonly passo: string;
  readonly enviar: boolean;
}

export function destinoDaAncora(
  ancora: string | null,
  formularios: readonly PassosDoFormularioNaAncora[],
): DestinoDaAncora | null {
  if (ancora === ANCORA_DE_ENVIO) return destinoDoEnvio(formularios);
  if (ancora === null) return null;
  for (const formulario of formularios) {
    const passo = formulario.passos.find((chave) => ancoraDaSecao(chave) === ancora);
    if (passo) return { formulario: formulario.formulario, passo, enviar: false };
  }
  return null;
}

function destinoDoEnvio(
  formularios: readonly PassosDoFormularioNaAncora[],
): DestinoDaAncora | null {
  const ultimo = formularios.at(-1);
  const passo = ultimo?.passos.at(-1);
  return ultimo && passo ? { formulario: ultimo.formulario, passo, enviar: true } : null;
}
