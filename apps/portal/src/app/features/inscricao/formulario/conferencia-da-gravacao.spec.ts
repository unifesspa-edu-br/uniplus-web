import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { Subject } from 'rxjs';
import { AvaliacaoDaInscricaoEstado } from './avaliacao-da-inscricao.estado';
import { ConferenciaDaGravacao } from './conferencia-da-gravacao';
import { inscricao, ok } from './inscricao-do-candidato.page.testing';
import { InscricaoDoCandidatoService } from './inscricao-do-candidato.service';
import { LeituraDaInscricao } from './leitura-da-inscricao';

describe('ConferenciaDaGravacao', () => {
  it('atualiza somente a revisão quando o ETag não muda', () => {
    const relida = inscricao({
      eTag: 'mesma',
      numeroInscricao: 'outro',
      alteracaoNaoEnviada: { formulariosComArquivoAlterado: ['F1'] },
      prazoDaCorrecao: null,
    });
    const leitura = { processoId: signal('processo'), adotar: vi.fn(), adotarRevisao: vi.fn() };
    const avaliacao = { situacaoNoPedido: vi.fn(), aplicarDaGravacao: vi.fn() };
    TestBed.configureTestingModule({
      providers: [
        ConferenciaDaGravacao,
        { provide: LeituraDaInscricao, useValue: leitura },
        { provide: AvaliacaoDaInscricaoEstado, useValue: avaliacao },
        { provide: InscricaoDoCandidatoService, useValue: { obter: () => ok(relida) } },
      ],
    });
    TestBed.inject(ConferenciaDaGravacao).relerAGravada('mesma').subscribe();
    expect(leitura.adotarRevisao).toHaveBeenCalledWith(relida);
    expect(leitura.adotar).not.toHaveBeenCalled();
    expect(avaliacao.aplicarDaGravacao).not.toHaveBeenCalled();
  });

  it('entrega, com a avaliação relida, o que se guardou quando o pedido saiu', () => {
    const relida = inscricao({ eTag: 'nova' });
    const resposta = new Subject<unknown>();
    const leitura = { processoId: signal('processo'), adotar: vi.fn(), adotarRevisao: vi.fn() };
    const noPedido = { revisao: 1, alteracoes: new Map() };
    const avaliacao = { situacaoNoPedido: vi.fn(() => noPedido), aplicarDaGravacao: vi.fn() };
    TestBed.configureTestingModule({
      providers: [
        ConferenciaDaGravacao,
        { provide: LeituraDaInscricao, useValue: leitura },
        { provide: AvaliacaoDaInscricaoEstado, useValue: avaliacao },
        { provide: InscricaoDoCandidatoService, useValue: { obter: () => resposta } },
      ],
    });
    TestBed.inject(ConferenciaDaGravacao).relerAGravada('mesma').subscribe();
    avaliacao.situacaoNoPedido.mockReturnValue({ revisao: 2, alteracoes: new Map() });

    ok(relida).subscribe((resultado) => resposta.next(resultado));

    expect(avaliacao.aplicarDaGravacao).toHaveBeenCalledExactlyOnceWith(relida.avaliacao, noPedido);
  });
});
