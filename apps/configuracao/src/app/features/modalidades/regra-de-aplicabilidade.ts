import type { DadoCandidatoComOperadores } from '@uniplus/shared-data/configuracao';
import { dadosEscolhiveis, type DadoEscolhivel } from '@uniplus/shared-inscricao/formulario';

import { dadosCitaveisPelaRegra } from '../dados-candidato/dado-candidato.regras';

/**
 * A regra de aplicabilidade decide quem concorre na modalidade, e a modalidade do candidato é a
 * união dessas regras: a regra que citasse o próprio dado da modalidade nunca resolveria.
 */
const DADO_MODALIDADE = 'MODALIDADE';

/**
 * Os dados que o editor oferece à regra: os citáveis do catálogo e os que a regra salva já cita —
 * a API recusa só a citação nova de dado desativado, e a regra que já o citava continua valendo.
 */
export function dadosDaRegraDeAplicabilidade(
  catalogo: readonly DadoCandidatoComOperadores[],
  jaCitados: ReadonlySet<string>,
): readonly DadoEscolhivel[] {
  const citaveis = new Set(
    dadosCitaveisPelaRegra(catalogo, DADO_MODALIDADE).map((dado) => dado.codigo),
  );
  return dadosEscolhiveis(
    catalogo.filter((dado) => citaveis.has(dado.codigo) || jaCitados.has(dado.codigo)),
  );
}
