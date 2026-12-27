import {
  distribuirCausas,
  motivoDaRecusa,
  paginaDoErro,
  type CausaDeCampo,
  type ProblemDetails,
  type RecusaDoComando,
} from '@uniplus/shared-core/http';
import type { RecusaDoCampo, RecusaVista } from '@uniplus/shared-ui/components';

function comPagina(problema: ProblemDetails, codigo: string, mensagem: string): RecusaDoCampo {
  return { codigo, mensagem, pagina: paginaDoErro(problema, codigo) };
}

function textosDosCampos(
  porCampo: ReadonlyMap<string, readonly CausaDeCampo[]>,
): Record<string, string> {
  return Object.fromEntries(
    [...porCampo].map(([campo, causas]) => [campo, causas.map((c) => c.message).join(' ')]),
  );
}

/** A recusa sem causas é uma só, a do próprio pedido. */
function semCausas(problema: ProblemDetails): Pick<RecusaVista, 'campos' | 'gerais'> {
  return { campos: {}, gerais: [comPagina(problema, problema.code, motivoDaRecusa(problema))] };
}

function distribuir(
  problema: ProblemDetails,
  temCampoDoNumero: boolean,
): Pick<RecusaVista, 'campos' | 'gerais'> {
  if (!problema.errors?.length) return semCausas(problema);
  const campos = temCampoDoNumero ? ['inicio', 'fim', 'numero'] : ['inicio', 'fim'];
  const { porCampo } = distribuirCausas(problema.errors, (campo) =>
    campos.includes(campo) ? campo : null,
  );
  return {
    campos: textosDosCampos(porCampo),
    gerais: problema.errors.map((causa) => comPagina(problema, causa.code, causa.message)),
  };
}

/** Junta as mensagens de cada campo e mostra todas as causas no aviso geral. */
export function recusaDoPrazo(
  recusa: RecusaDoComando | null,
  temCampoDoNumero: boolean,
): RecusaVista {
  const incerta = recusa?.incerta ?? false;
  if (!recusa?.problema) return { campos: {}, gerais: [], incerta };
  return { ...distribuir(recusa.problema, temCampoDoNumero), incerta };
}
