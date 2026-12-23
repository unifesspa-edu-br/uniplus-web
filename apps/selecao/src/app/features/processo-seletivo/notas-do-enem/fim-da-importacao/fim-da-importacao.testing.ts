import { signal } from '@angular/core';
import { UserContextService } from '@uniplus/shared-auth/bootstrap';

/** Apoio dos testes da seção do fim da importação: respostas no formato da API. */
export const BASE = 'http://localhost:5000';
export const ROTA = `${BASE}/api/selecao/processos-seletivos/processo/etapas/etapa/confirmacoes-da-importacao-das-notas`;
export const ANDAMENTO = `${ROTA}/andamento-do-calculo`;

/** A conta da sessão, que o teste troca. */
export const conta = signal('conta-1');

export const CONTA_DA_SESSAO = {
  provide: UserContextService,
  useValue: { isAuthenticated: () => true, user: () => ({ id: conta() }) },
};

export const CONFIRMADA = {
  id: 'confirmacao',
  confirmadaEm: '2027-01-19T15:00:00Z',
  vale: true,
  motivoDeNaoValer: null,
};

export function situacao(parcial: Record<string, unknown> = {}) {
  return {
    contaPodeConfirmar: false,
    confirmacao: null,
    impedimentos: [],
    avisos: [],
    resumo: resumo(),
    calculo: calculo('CALCULO_IMPEDIDO', 'Classificação não calculada: há pendências'),
    conferidoEm: '2027-01-19T15:00:05Z',
    ...parcial,
  };
}

function resumo() {
  return {
    inscricoes: 120,
    edicoes: [edicao('2025', 2, 2), edicao('2026', 1, 2)],
    inscricoesSemResultadoEmNenhumaEdicao: 4,
    conflitosDecididos: 3,
    conflitosSemDecisao: 0,
  };
}

export function edicao(ano: string, partesRecebidas: number, partesDoUltimoEnvio: number) {
  return {
    edicao: ano,
    partesDoUltimoEnvio,
    partesRecebidas,
    consultaCompleta: partesRecebidas === partesDoUltimoEnvio,
    conflitosSemDecisao: 0,
  };
}

export function calculo(codigo: string, rotulo: string) {
  return { situacao: { codigo, rotulo }, calculoId: null };
}
