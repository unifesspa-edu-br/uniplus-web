import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SituacaoInscricaoCodigo } from '@uniplus/shared-data/selecao';
import { itemSimulado } from './minhas-inscricoes.testing';
import { MinhasInscricoesService } from '../minhas-inscricoes.service';
import {
  botao,
  CenarioDaInscricao,
  inscricao,
  problema,
  ok,
  RESPONDIDA,
} from './inscricao-do-candidato.page.testing';

describe('resposta ilegível', () => {
  let cenario: CenarioDaInscricao;
  beforeEach(() => {
    cenario = CenarioDaInscricao.preparar();
  });
  afterEach(() => cenario.encerrar());
  it('trata resposta 2xx ilegível como incerta e relê a lista', async () => {
    cenario.servico.inscricao = inscricao(RESPONDIDA);
    const tela = await cenario.abrir();
    const listar = vi.spyOn(TestBed.inject(MinhasInscricoesService), 'listar');
    cenario.servico.recusaDoEnvio = problema(200, 'uniplus.client.unexpected_response');
    await cenario.irAoUltimoPasso(tela);
    await cenario.clicar(botao(tela, 'Enviar inscrição'));
    expect(listar).toHaveBeenCalledTimes(1);
    expect(tela.textContent).toContain('Não conseguimos confirmar a gravação');
    expect(tela.textContent).not.toContain('A inscrição não foi gravada');
  });
  it.each([false, true])(
    'orienta a correção em processamento com versão diferente: %s',
    async (mudou) => {
      const enviada = { codigo: SituacaoInscricaoCodigo.ENVIADA, rotulo: 'Enviada' };
      cenario.servico.inscricao = inscricao({ ...RESPONDIDA, situacao: enviada, eTag: 'v1' });
      const item = { ...itemSimulado(cenario.servico.inscricao), numeroDoUltimoComprovante: 2 };
      vi.spyOn(TestBed.inject(MinhasInscricoesService), 'listar').mockReturnValue(ok([item]));
      const tela = await cenario.abrir();
      cenario.servico.recusaDoEnvio = problema(409, 'uniplus.idempotency.processing_conflict');
      if (mudou)
        cenario.servico.inscricao = inscricao({ ...RESPONDIDA, situacao: enviada, eTag: 'v2' });
      await cenario.irAoUltimoPasso(tela);
      await cenario.clicar(botao(tela, 'Reenviar inscrição'));
      expect(tela.textContent).toContain(
        'Não conseguimos confirmar esta correção. Confira o comprovante do último envio.',
      );
      expect(tela.textContent?.includes('Para repetir o mesmo envio')).toBe(!mudou);
      if (mudou)
        expect(tela.textContent).toContain('Revise as respostas antes de enviar uma correção.');
    },
  );
  it('mostra o título sem linha de número quando não há número da inscrição', async () => {
    cenario.servico.inscricao = inscricao({
      ...RESPONDIDA,
      situacao: { codigo: SituacaoInscricaoCodigo.ENVIADA, rotulo: 'Enviada' },
      numeroInscricao: null,
    });
    const tela = await cenario.abrir();
    expect(tela.textContent).toContain('Inscrição enviada');
    expect(tela.textContent).not.toContain('Número da inscrição:');
  });
});
