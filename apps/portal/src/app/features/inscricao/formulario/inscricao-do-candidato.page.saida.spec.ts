import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { SituacaoInscricaoCodigo } from '@uniplus/shared-data/selecao';
import {
  botao,
  campoDe,
  CenarioDaInscricao,
  inscricao,
  RESPONDIDA,
} from './inscricao-do-candidato.page.testing';

describe('saída da inscrição enviada', () => {
  let cenario: CenarioDaInscricao;
  beforeEach(() => {
    cenario = CenarioDaInscricao.preparar();
    cenario.servico.inscricao = inscricao({
      ...RESPONDIDA,
      situacao: { codigo: SituacaoInscricaoCodigo.ENVIADA, rotulo: 'Enviada' },
    });
  });
  afterEach(() => cenario.encerrar());

  it('permite sair sem alterações de dados', async () => {
    const tela = await cenario.abrir();
    await cenario.irAoUltimoPasso(tela);
    expect(botao(tela, 'Reenviar inscrição')).toBeDefined();
    expect(cenario.fixture.componentInstance.confirmarSaida()).toBe(true);
  });

  it('pede confirmação após alterar uma resposta e preserva o valor ao cancelar', async () => {
    const tela = await cenario.abrir();
    const campo = campoDe(tela, 'NOME');
    campo.value = 'Nome alterado';
    campo.dispatchEvent(new Event('input'));
    await cenario.atenderOFormulario();
    const resultado = cenario.fixture.componentInstance.confirmarSaida();
    cenario.fixture.detectChanges();
    expect(tela.querySelector('dialog')?.textContent).toContain(
      'As alterações não enviadas serão perdidas.',
    );
    (tela.querySelector('[data-testid="confirm-dialog-cancel"]') as HTMLButtonElement).click();
    expect(await resultado).toBe(false);
    expect(campo.value).toBe('Nome alterado');
    await cenario.irAoUltimoPasso(tela);
    expect(botao(tela, 'Enviar as alterações')).toBeDefined();
    expect(cenario.servico.salvos).toHaveLength(0);
  });

  it('permite sair quando só há arquivo alterado', async () => {
    cenario.servico.inscricao = inscricao({
      ...RESPONDIDA,
      situacao: { codigo: SituacaoInscricaoCodigo.ENVIADA, rotulo: 'Enviada' },
      alteracaoNaoEnviada: { formulariosComArquivoAlterado: ['INSCRICAO'] },
    });
    const tela = await cenario.abrir();
    expect(tela.querySelector('[role="status"]')?.textContent).toContain('Você alterou arquivos');
    expect(cenario.fixture.componentInstance.confirmarSaida()).toBe(true);
  });
});
