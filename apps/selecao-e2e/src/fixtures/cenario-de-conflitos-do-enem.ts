import { conflitoPendente } from './conflitos-do-inep';
import { envio, parteDoEnvio } from './envio-em-partes-do-enem';
import { lote, type Cenario } from './notas-do-enem';

function ocorrenciaDeConflito() {
  const candidato = conflitoPendente().candidato;
  return {
    tipo: { codigo: 'CONFLITO', rotulo: 'Conflito' },
    inscricaoId: candidato.inscricaoId,
    numeroDeInscricao: candidato.numeroDeInscricao,
    numerosDasLinhas: [12, 14],
  };
}

export function cenarioDeConflitos(): Cenario {
  return {
    conflitos: [conflitoPendente()],
    lotes: [lote({ ocorrencias: null })],
    envios: [envio({ partes: [parteDoEnvio(1, 3, ['2026-10-26T12:00:00Z'])] })],
    lotePorId: lote({ ocorrencias: [ocorrenciaDeConflito()] }),
  };
}
