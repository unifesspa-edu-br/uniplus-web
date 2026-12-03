import type { OfertasEscolhidas } from './corpo-da-inscricao';
import type { InscricaoCarregada } from './leitura-da-inscricao';
import { NAO_PARTICIPAR } from './lista-de-espera';
import type { AvisoDeEdicao, EdicoesNaoSalvas } from './tipos-das-edicoes-nao-salvas';

const avisoDaLista: AvisoDeEdicao = {
  formularioCodigo: null,
  codigo: 'ofertaCursoListaDeEsperaId',
  rotulo: 'Lista de espera',
  motivo: 'retirada',
  tipo: 'curso',
};

function respostaDisponivel(valor: string | null, ofertas: OfertasEscolhidas): boolean {
  return (
    valor === null ||
    valor === NAO_PARTICIPAR ||
    valor === ofertas.ofertaCursoId ||
    valor === ofertas.ofertaCursoSegundaOpcaoId
  );
}

function naoReaplicada(avisos: AvisoDeEdicao[], gravado: string | null): string | null {
  avisos.push(avisoDaLista);
  return gravado;
}

function avisarDivergencia(
  avisos: AvisoDeEdicao[],
  gravado: string | null,
  anterior: string | null | undefined,
  valor: string | null,
): string | null {
  if (gravado !== anterior && gravado !== valor)
    avisos.push({ ...avisoDaLista, motivo: 'divergente', valorGravado: gravado });
  return valor;
}

export function reaplicarListaDeEspera(
  edicoes: EdicoesNaoSalvas,
  carga: InscricaoCarregada,
  ofertas: OfertasEscolhidas,
  avisos: { naoReaplicadas: AvisoDeEdicao[]; divergentes: AvisoDeEdicao[] },
): string | null {
  const gravadas = carga.inscricao.escolhasDeCurso;
  const gravado = gravadas.ofertaCursoListaDeEsperaId ?? null;
  const mudanca = edicoes.respostaDaLista;
  if (!mudanca) return gravado;
  const valor = mudanca.valor ?? null;
  if (!gravadas.indicaCursoDaListaDeEspera || !respostaDisponivel(valor, ofertas))
    return naoReaplicada(avisos.naoReaplicadas, gravado);
  return avisarDivergencia(avisos.divergentes, gravado, mudanca.anterior, valor);
}
