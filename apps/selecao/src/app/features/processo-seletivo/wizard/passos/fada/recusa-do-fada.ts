import {
  distribuirCausas,
  motivoDaRecusa,
  paginaDoErro,
  type ProblemDetails,
  type ProblemValidationError,
} from '@uniplus/shared-core/http';
import type { RecusaDoCampo } from '@uniplus/shared-ui/components';

import { resumoDaGravacaoRecusada } from '../../shared/recusas/texto-da-recusa-no-resumo';

/** Os campos do passo que mostram, junto de si, a recusa do servidor. */
export type CampoDoFada = 'regra' | 'fator' | 'teto' | 'baseLegal' | 'dadoElegibilidade';

const ROTULOS: Record<CampoDoFada, string> = {
  regra: 'Regra do Fator de Atenuação',
  fator: 'Multiplicador da nota',
  teto: 'Teto (opcional)',
  baseLegal: 'Base legal do Fator de Atenuação',
  dadoElegibilidade: 'Quem recebe o Fator de Atenuação',
};

/** O campo do passo pelo início do campo da API: `regra.codigo` e `baseLegal.id` são da regra e da base. */
const CAMPO_DA_API: ReadonlyMap<string, CampoDoFada> = new Map([
  ['regra', 'regra'],
  ['fator', 'fator'],
  ['teto', 'teto'],
  ['baseLegal', 'baseLegal'],
  ['dadoElegibilidadeCodigo', 'dadoElegibilidade'],
]);

function inicioDoCampo(campo: string): string {
  const fim = [...campo].findIndex((letra) => letra === '.' || letra === '[');
  return fim === -1 ? campo : campo.slice(0, fim);
}

/** O campo do passo à vista que corresponde ao campo da API; `null` leva a causa à mensagem do passo. */
function campoNaTela(campo: string, camposNaTela: ReadonlySet<CampoDoFada>): CampoDoFada | null {
  const doPasso = CAMPO_DA_API.get(inicioDoCampo(campo));
  return doPasso !== undefined && camposNaTela.has(doPasso) ? doPasso : null;
}

function lugarDoCampo(campo: string, camposNaTela: ReadonlySet<CampoDoFada>): string | undefined {
  const conhecido = campoNaTela(campo, camposNaTela);
  return conhecido === null ? undefined : ROTULOS[conhecido];
}

export function recusaDoFada(
  problema: ProblemDetails,
  titulo: string,
  camposNaTela: ReadonlySet<CampoDoFada>,
) {
  if (problema.status >= 500)
    return { porCampo: new Map<CampoDoFada, readonly RecusaDoCampo[]>(), mensagens: [titulo] };
  const { porCampo } = distribuirCausas(problema.errors, (campo) =>
    campoNaTela(campo, camposNaTela),
  );
  return {
    porCampo: recusasPorCampo(problema, porCampo),
    mensagens: resumoDoFada(problema, camposNaTela),
  };
}

function resumoDoFada(problema: ProblemDetails, camposNaTela: ReadonlySet<CampoDoFada>): string[] {
  return resumoDaGravacaoRecusada(
    problema,
    { doCodigo: null, motivo: () => motivoDaRecusa(problema) },
    (campo) => lugarDoCampo(campo, camposNaTela),
  );
}

function recusaDaCausa(problema: ProblemDetails, causa: ProblemValidationError): RecusaDoCampo {
  return {
    codigo: causa.code,
    mensagem: causa.message,
    pagina: paginaDoErro(problema, causa.code),
  };
}

function recusasPorCampo(
  problema: ProblemDetails,
  causas: ReadonlyMap<CampoDoFada, readonly ProblemValidationError[]>,
): ReadonlyMap<CampoDoFada, readonly RecusaDoCampo[]> {
  return new Map(
    [...causas].map(([campo, lista]) => [
      campo,
      lista.map((causa) => recusaDaCausa(problema, causa)),
    ]),
  );
}
