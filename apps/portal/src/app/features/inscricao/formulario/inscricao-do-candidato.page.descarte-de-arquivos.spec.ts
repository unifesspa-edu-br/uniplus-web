import { afterEach, describe, expect, it } from 'vitest';
import { passarOTempo } from '@uniplus/shared-testing';
import { SituacaoInscricaoCodigo } from '@uniplus/shared-data/selecao';
import { GravacaoDaInscricao } from './gravacao-da-inscricao';
import {
  botao,
  campoDe,
  CenarioDaInscricao,
  inscricao,
  RESPONDIDA,
} from './inscricao-do-candidato.page.testing';

describe('descarte de arquivos na inscrição', () => {
  const cenario = CenarioDaInscricao.preparar();
  afterEach(() => cenario.encerrar());

  it('retira o aviso e preserva as respostas ainda não enviadas', async () => {
    cenario.servico.inscricao = inscricao({
      ...RESPONDIDA,
      situacao: { codigo: SituacaoInscricaoCodigo.ENVIADA, rotulo: 'Enviada' },
      alteracaoNaoEnviada: { formulariosComArquivoAlterado: ['INSCRICAO'] },
      prazoDaCorrecao: {
        fim: '2026-12-20T02:59:00Z',
        fusoHorario: { id: 'America/Belem', nome: 'Belém' },
        aberto: true,
      },
    });
    const tela = await cenario.abrir();
    const campo = campoDe(tela, 'NOME');
    campo.value = 'Nome alterado';
    campo.dispatchEvent(new Event('input'));
    await cenario.atenderOFormulario();
    cenario.descartarDoEnvio.mockImplementation(async () => {
      cenario.servico.inscricao = { ...cenario.servico.inscricao, alteracaoNaoEnviada: null };
      setTimeout(() =>
        cenario.fixture.debugElement.injector.get(GravacaoDaInscricao).relerARevisao().subscribe(),
      );
      return { ok: true };
    });
    await cenario.clicar(botao(tela, 'Descartar alterações de arquivos'));
    await cenario.clicar(
      tela.querySelector(
        'ptl-descarte-das-alteracoes-de-arquivos [data-testid="confirm-dialog-confirm"]',
      ) as HTMLElement,
    );
    await passarOTempo(0);
    cenario.fixture.detectChanges();
    expect(cenario.descartarDoEnvio).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(tela.querySelector('[aria-label="Situação da inscrição"]'));
    expect(tela.textContent).not.toContain('Alteração ainda não enviada');
    expect(campoDe(tela, 'NOME').value).toBe('Nome alterado');
  });
});
