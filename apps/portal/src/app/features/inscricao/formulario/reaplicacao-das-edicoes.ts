import { reaplicarListaDeEspera } from './reaplicacao-da-lista-de-espera';
import { registrarIncompatibilidadeDasOfertas } from './incompatibilidade-das-ofertas';
import type { OfertasEscolhidas } from './corpo-da-inscricao';
import type { InscricaoCarregada } from './leitura-da-inscricao';
import {
  reaplicarFormulario,
  registrarDivergencia,
  type ContextoDaReaplicacao,
} from './reaplicacao-do-formulario';
import type {
  AvisoDeEdicao,
  EdicoesNaoSalvas,
  ResultadoDasEdicoes,
} from './tipos-das-edicoes-nao-salvas';

function ofertaAindaPermitida(
  codigo: keyof OfertasEscolhidas,
  valor: string | null | undefined,
  carga: InscricaoCarregada,
): boolean {
  return (
    !valor ||
    (carga.ofertas.some((oferta) => oferta.id === valor) &&
      (codigo !== 'ofertaCursoSegundaOpcaoId' || carga.numeroDeOpcoes !== 1))
  );
}

function avisoDaOferta(codigo: keyof OfertasEscolhidas): AvisoDeEdicao {
  return {
    formularioCodigo: null,
    tipo: 'curso',
    codigo,
    rotulo: codigo === 'ofertaCursoId' ? 'Curso' : '2ª opção',
    motivo: 'retirada',
  };
}

function avisoDaOfertaIndisponivel(aviso: AvisoDeEdicao, carga: InscricaoCarregada): AvisoDeEdicao {
  const motivo =
    aviso.codigo === 'ofertaCursoSegundaOpcaoId' && carga.numeroDeOpcoes === 1
      ? 'segunda-opcao-indisponivel'
      : 'retirada';
  return { ...aviso, motivo };
}

function reaplicarOferta(
  codigo: keyof OfertasEscolhidas,
  dados: { edicoes: EdicoesNaoSalvas; carga: InscricaoCarregada; contexto: ContextoDaReaplicacao },
  resultado: { -readonly [K in keyof OfertasEscolhidas]: OfertasEscolhidas[K] },
): void {
  const { edicoes, carga, contexto } = dados;
  const mudanca = edicoes.ofertas[codigo];
  if (!mudanca) return;
  const aviso = avisoDaOferta(codigo);
  if (!ofertaAindaPermitida(codigo, mudanca.valor, carga)) {
    return void contexto.naoReaplicadas.push(avisoDaOfertaIndisponivel(aviso, carga));
  }
  registrarDivergencia(contexto, aviso, mudanca, resultado[codigo]);
  resultado[codigo] = mudanca.valor ?? null;
}

function reaplicarOfertas(
  edicoes: EdicoesNaoSalvas,
  carga: InscricaoCarregada,
  contexto: ContextoDaReaplicacao,
): OfertasEscolhidas {
  const gravadas = carga.inscricao.escolhasDeCurso;
  const resultado = {
    ofertaCursoId: gravadas.ofertaCursoId,
    ofertaCursoSegundaOpcaoId: gravadas.ofertaCursoSegundaOpcaoId ?? null,
  };
  for (const codigo of ['ofertaCursoId', 'ofertaCursoSegundaOpcaoId'] as const) {
    reaplicarOferta(codigo, { edicoes, carga, contexto }, resultado);
  }
  return registrarIncompatibilidadeDasOfertas(resultado, gravadas, contexto.divergentes);
}

function formulariosReaplicados(
  edicoes: EdicoesNaoSalvas,
  carga: InscricaoCarregada,
  contexto: ContextoDaReaplicacao,
) {
  return new Map(
    edicoes.formularios.map((edicao) => {
      const codigo = edicao.anterior.formulario.codigo;
      const novo = carga.formularios.find((formulario) => formulario.formulario.codigo === codigo);
      return [codigo, reaplicarFormulario(edicao, novo, contexto)];
    }),
  );
}

export function reaplicarEdicoes(
  edicoes: EdicoesNaoSalvas,
  carga: InscricaoCarregada,
): ResultadoDasEdicoes {
  const contexto: ContextoDaReaplicacao = { naoReaplicadas: [], divergentes: [] };
  const substituicoes = formulariosReaplicados(edicoes, carga, contexto);
  const formularios = carga.formularios.map(
    (formulario) => substituicoes.get(formulario.formulario.codigo) ?? formulario,
  );
  const ofertas = reaplicarOfertas(edicoes, carga, contexto);
  const respostaDaLista = reaplicarListaDeEspera(edicoes, carga, ofertas, contexto);
  return { formularios, ofertas, respostaDaLista, ...contexto };
}
