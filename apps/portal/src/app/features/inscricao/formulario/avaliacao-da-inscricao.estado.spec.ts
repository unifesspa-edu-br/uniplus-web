import { HttpHeaders } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { apiFailure } from '@uniplus/shared-core/http';
import type { SimulacaoDoFormulario } from '@uniplus/shared-inscricao/formulario';

import { AvaliacaoDaInscricaoEstado, ESPERA_DA_CONSULTA_MS } from './avaliacao-da-inscricao.estado';
import {
  DEPENDENCIAS,
  PROCESSO,
  ServicoDublê,
  avaliacao,
  ok,
} from './avaliacao-da-inscricao.estado.testing';
import { InscricaoDoCandidatoService } from './inscricao-do-candidato.service';

const DUAS_CAUSAS = [
  { code: 'resposta_invalida', message: 'A resposta sobre a escola não vale para este curso.' },
  { code: 'oferta_encerrada', message: 'A oferta escolhida não aceita inscrições.' },
];

describe('AvaliacaoDaInscricaoEstado', () => {
  let estado: AvaliacaoDaInscricaoEstado;
  let servico: ServicoDublê;

  beforeEach(() => {
    vi.useFakeTimers();
    servico = new ServicoDublê();
    TestBed.configureTestingModule({
      providers: [
        AvaliacaoDaInscricaoEstado,
        { provide: InscricaoDoCandidatoService, useValue: servico },
      ],
    });
    estado = TestBed.inject(AvaliacaoDaInscricaoEstado);
    estado.iniciar({
      processoId: PROCESSO,
      avaliacao: avaliacao('Ampla concorrência'),
      dependencias: DEPENDENCIAS,
      simulacao: {},
      oferta: null,
      segundaOferta: null,
      alteracoesConsideradas: new Map(),
    });
  });

  afterEach(() => vi.useRealTimers());

  const mudar = (simulacao: SimulacaoDoFormulario): void =>
    estado.respostasMudaram(simulacao, () => ({
      respostas: simulacao.respostas ?? {},
      grupos: null,
    }));
  const nomes = (): string[] => estado.naTela()?.modalidades?.itens.map((m) => m.nome) ?? [];

  it('abre com a avaliação que veio com a inscrição, sem consultar', () => {
    expect(nomes()).toEqual(['Ampla concorrência']);
    expect(estado.naTela()?.documentos?.fases[0].pendencias.map((p) => p.rotulo)).toEqual([
      'Renda de Ampla concorrência',
    ]);
    expect(servico.consultas).toHaveLength(0);
  });

  it('mudar uma resposta de que a avaliação não depende não consulta', () => {
    mudar({ respostas: { EMAIL: 'fernanda@exemplo.com' } });
    vi.advanceTimersByTime(ESPERA_DA_CONSULTA_MS);

    expect(servico.consultas).toHaveLength(0);
  });

  it('agrupa as mudanças seguidas numa consulta só, depois da espera', () => {
    mudar({ respostas: { CONCORRER_EP: true } });
    vi.advanceTimersByTime(ESPERA_DA_CONSULTA_MS - 1);
    mudar({ respostas: { CONCORRER_EP: false } });
    vi.advanceTimersByTime(ESPERA_DA_CONSULTA_MS - 1);

    expect(servico.consultas).toHaveLength(0);
    expect(estado.naTela()?.calculando).toBe(true);

    vi.advanceTimersByTime(1);
    expect(servico.consultas.map((c) => c.corpo.respostas)).toEqual([{ CONCORRER_EP: false }]);
  });

  it('o subitem de um integrante e a quantidade de integrantes também consultam', () => {
    mudar({ grupos: { FAMILIA: [{ id: 'membro-1', respostas: { RENDA: 900 } }] } });
    vi.advanceTimersByTime(ESPERA_DA_CONSULTA_MS);
    mudar({ grupos: { FAMILIA: [{ id: 'membro-1', respostas: { RENDA: 1900 } }] } });
    vi.advanceTimersByTime(ESPERA_DA_CONSULTA_MS);

    expect(servico.consultas).toHaveLength(2);
  });

  it('a resposta de uma consulta já superada não sobrescreve a mais nova', () => {
    mudar({ respostas: { CONCORRER_EP: true } });
    vi.advanceTimersByTime(ESPERA_DA_CONSULTA_MS);
    mudar({ respostas: { CONCORRER_EP: false } });
    vi.advanceTimersByTime(ESPERA_DA_CONSULTA_MS);

    servico.responder(1, ok(avaliacao('Ampla concorrência')));
    servico.responder(0, ok(avaliacao('Ampla concorrência', 'Escola pública')));

    expect(nomes()).toEqual(['Ampla concorrência']);
    expect(estado.naTela()?.calculando).toBe(false);
  });

  it('a resposta que chega depois de nova mudança, antes da consulta nova sair, é descartada', () => {
    mudar({ respostas: { CONCORRER_EP: true } });
    vi.advanceTimersByTime(ESPERA_DA_CONSULTA_MS);
    mudar({ respostas: { CONCORRER_EP: false } });

    servico.responder(0, ok(avaliacao('Ampla concorrência', 'Escola pública')));

    expect(nomes()).toEqual(['Ampla concorrência']);
    expect(estado.naTela()?.calculando).toBe(true);
  });

  it('a avaliação que volta do salvar só vale se nenhuma resposta de que ela depende mudou', () => {
    const doSalvar = estado.situacaoNoPedido();
    mudar({ respostas: { CONCORRER_EP: true } });

    estado.aplicarDaGravacao(avaliacao('Escola pública'), doSalvar);
    expect(nomes()).toEqual(['Ampla concorrência']);

    estado.aplicarDaGravacao(avaliacao('Escola pública'), estado.situacaoNoPedido());
    expect(nomes()).toEqual(['Escola pública']);
  });

  it('trocar a oferta consulta de novo, mesmo sem mudar resposta, e repetir a mesma não consulta', () => {
    estado.ofertaMudou('oferta-2', null, () => ({
      respostas: {},
      grupos: null,
      ofertaCursoId: 'oferta-2',
    }));
    vi.advanceTimersByTime(ESPERA_DA_CONSULTA_MS);
    estado.ofertaMudou('oferta-2', null, () => ({
      respostas: {},
      grupos: null,
      ofertaCursoId: 'oferta-2',
    }));
    vi.advanceTimersByTime(ESPERA_DA_CONSULTA_MS);

    expect(servico.consultas.map((c) => c.corpo.ofertaCursoId)).toEqual(['oferta-2']);
  });

  it('trocar só a 2ª opção também consulta de novo, com as duas ofertas no corpo', () => {
    estado.ofertaMudou(null, 'oferta-3', () => ({
      respostas: {},
      grupos: null,
      ofertaCursoId: null,
      ofertaCursoSegundaOpcaoId: 'oferta-3',
    }));
    vi.advanceTimersByTime(ESPERA_DA_CONSULTA_MS);

    expect(servico.consultas.map((c) => c.corpo.ofertaCursoSegundaOpcaoId)).toEqual(['oferta-3']);
  });

  it('as modalidades da 2ª opção vêm com a avaliação e saem quando a 2ª opção sai', () => {
    estado.aplicarDaGravacao(
      {
        ...avaliacao('Ampla concorrência'),
        modalidadesSegundaOpcao: avaliacao('Cotas').modalidades,
      },
      estado.situacaoNoPedido(),
    );
    expect(estado.naTela()?.modalidadesSegundaOpcao?.itens.map((m) => m.nome)).toEqual(['Cotas']);

    estado.aplicarDaGravacao(avaliacao('Ampla concorrência'), estado.situacaoNoPedido());
    expect(estado.naTela()?.modalidadesSegundaOpcao).toBeNull();
  });

  it('trocar o curso da 2ª opção não deixa as modalidades do curso antigo sob o curso novo', () => {
    estado.aplicarDaGravacao(
      {
        ...avaliacao('Ampla concorrência'),
        modalidadesSegundaOpcao: avaliacao('Cotas').modalidades,
      },
      estado.situacaoNoPedido(),
    );

    estado.ofertaMudou(null, 'oferta-4', () => ({ respostas: {}, grupos: null }));

    expect(estado.naTela()?.modalidadesSegundaOpcao).toBeNull();
    expect(estado.naTela()?.modalidades?.itens.map((m) => m.nome)).toEqual(['Ampla concorrência']);
  });

  it('retirar a 2ª opção tira as modalidades dela da tela sem esperar a nova avaliação', () => {
    estado.ofertaMudou('oferta-1', 'oferta-3', () => ({ respostas: {}, grupos: null }));
    estado.aplicarDaGravacao(
      {
        ...avaliacao('Ampla concorrência'),
        modalidadesSegundaOpcao: avaliacao('Cotas').modalidades,
      },
      estado.situacaoNoPedido(),
    );
    expect(estado.naTela()?.modalidadesSegundaOpcao).not.toBeNull();

    estado.ofertaMudou('oferta-1', null, () => ({ respostas: {}, grupos: null }));

    expect(estado.naTela()?.modalidadesSegundaOpcao).toBeNull();
  });

  it('a avaliação que volta do salvar com a oferta anterior é descartada depois da troca', () => {
    const doSalvar = estado.situacaoNoPedido();
    estado.ofertaMudou('oferta-2', null, () => ({
      respostas: {},
      grupos: null,
      ofertaCursoId: 'oferta-2',
    }));

    estado.aplicarDaGravacao(avaliacao('Escola pública'), doSalvar);

    expect(nomes()).toEqual(['Ampla concorrência']);
  });

  it('a avaliação recusada com duas causas mostra as duas, sem o texto genérico', () => {
    mudar({ respostas: { CONCORRER_EP: true } });
    vi.advanceTimersByTime(ESPERA_DA_CONSULTA_MS);
    const problema = { type: 'about:blank', title: 'Dados inválidos', status: 422 };
    const corpo = { ...problema, code: 'uniplus.validacao', traceId: 't', errors: DUAS_CAUSAS };
    servico.responder(0, apiFailure(corpo, 422, new HttpHeaders()));

    expect(estado.naTela()?.erro).toBe(
      'A resposta sobre a escola não vale para este curso. A oferta escolhida não aceita inscrições.',
    );
  });

  it('a falha do servidor (500) mostra o título, sem as causas', () => {
    mudar({ respostas: { CONCORRER_EP: true } });
    vi.advanceTimersByTime(ESPERA_DA_CONSULTA_MS);
    const problema = { type: 'about:blank', title: 'Falha interna', status: 500 };
    const corpo = { ...problema, code: 'uniplus.teste', traceId: 't', errors: DUAS_CAUSAS };
    servico.responder(0, apiFailure(corpo, 500, new HttpHeaders()));

    expect(estado.naTela()?.erro).toBe('Falha interna');
  });

  it('o tempo esgotado sem resposta mostra a mensagem padrão', () => {
    mudar({ respostas: { CONCORRER_EP: true } });
    vi.advanceTimersByTime(ESPERA_DA_CONSULTA_MS);
    const corpo = {
      type: 'about:blank',
      title: '',
      status: 0,
      code: 'uniplus.client.network_error',
      traceId: '',
    };
    servico.responder(0, apiFailure(corpo, 0, new HttpHeaders()));
    expect(estado.naTela()?.erro).toBe(
      'O servidor não está respondendo no momento. Tente de novo em alguns minutos.',
    );
  });

  it('o período fechado mostra o título traduzido também fora da recusa, como antes', () => {
    mudar({ respostas: { CONCORRER_EP: true } });
    vi.advanceTimersByTime(ESPERA_DA_CONSULTA_MS);
    const problema = { type: 'about:blank', title: 'Fora do período', status: 503 };
    const corpo = { ...problema, code: 'uniplus.selecao.inscricao.fora_do_periodo', traceId: 't' };
    servico.responder(0, apiFailure(corpo, 503, new HttpHeaders()));

    expect(estado.naTela()?.erro).toBe('Fora do período');
  });

  it('a falha mantém a última lista, diz que não atualizou e tentar de novo repete a consulta', () => {
    mudar({ respostas: { CONCORRER_EP: true } });
    vi.advanceTimersByTime(ESPERA_DA_CONSULTA_MS);
    servico.responder(
      0,
      apiFailure(
        {
          type: 'about:blank',
          title: 'Indisponível',
          status: 503,
          code: 'uniplus.internal.unexpected',
          traceId: '',
        },
        503,
        new HttpHeaders(),
      ),
    );

    expect(nomes()).toEqual(['Ampla concorrência']);
    expect(estado.naTela()?.erro).toBe('Indisponível');
    // Quem acompanha a verificação dos arquivos reage ao fim da consulta, mesmo falha.
    expect(estado.respondidas()).toBe(1);

    estado.tentarDeNovo();
    vi.advanceTimersByTime(ESPERA_DA_CONSULTA_MS);
    expect(servico.consultas).toHaveLength(2);
    expect(servico.consultas[1].corpo.respostas).toEqual({ CONCORRER_EP: true });
    expect(estado.naTela()?.erro).toBeNull();
  });
});
