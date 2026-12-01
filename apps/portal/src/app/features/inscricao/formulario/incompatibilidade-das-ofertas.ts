import type { OfertasEscolhidas } from './corpo-da-inscricao';
import type { AvisoDeEdicao } from './tipos-das-edicoes-nao-salvas';

function avisoDasOfertas(resultado: OfertasEscolhidas, gravadas: OfertasEscolhidas): AvisoDeEdicao {
  return {
    formularioCodigo: null,
    tipo: 'curso',
    codigo: resultado.ofertaCursoId ? 'ofertaCursoSegundaOpcaoId' : 'ofertaCursoId',
    rotulo: 'Opções de curso',
    motivo: 'divergente',
    valorGravado: gravadas.ofertaCursoSegundaOpcaoId,
  };
}

export function registrarIncompatibilidadeDasOfertas(
  resultado: OfertasEscolhidas,
  gravadas: OfertasEscolhidas,
  divergentes: AvisoDeEdicao[],
): OfertasEscolhidas {
  const segunda = resultado.ofertaCursoSegundaOpcaoId;
  if (segunda && (!resultado.ofertaCursoId || resultado.ofertaCursoId === segunda))
    divergentes.push(avisoDasOfertas(resultado, gravadas));
  return resultado;
}
