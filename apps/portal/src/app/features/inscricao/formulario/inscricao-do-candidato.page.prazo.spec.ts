import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SituacaoInscricaoCodigo } from '@uniplus/shared-data/selecao';
import {
  botao,
  campoDe,
  CenarioDaInscricao,
  inscricao,
  problema,
  RESPONDIDA,
} from './inscricao-do-candidato.page.testing';

describe('recusa do envio fora do prazo', () => {
  let cenario: CenarioDaInscricao;
  beforeEach(() => {
    cenario = CenarioDaInscricao.preparar();
    cenario.servico.inscricao = inscricao(RESPONDIDA);
    cenario.servico.recusaDoEnvio = problema(422, 'uniplus.selecao.inscricao.envio_fora_do_prazo');
  });
  afterEach(() => cenario.encerrar());

  it('explica a recusa e orienta a consultar o último comprovante', async () => {
    const tela = await cenario.abrir();
    await cenario.irAoUltimoPasso(tela);
    await cenario.clicar(botao(tela, 'Enviar inscrição'));
    expect(tela.textContent).toContain('O prazo para enviar terminou.');
    expect(tela.textContent).toContain('Confira o comprovante da última inscrição enviada.');
  });

  it('explica a recusa do reenvio fora do prazo', async () => {
    cenario.servico.inscricao = inscricao({
      ...RESPONDIDA,
      situacao: { codigo: SituacaoInscricaoCodigo.ENVIADA, rotulo: 'Enviada' },
      prazoDaCorrecao: null,
    });
    const tela = await cenario.abrir();
    await cenario.irAoUltimoPasso(tela);
    await cenario.clicar(botao(tela, 'Reenviar inscrição'));
    expect(tela.textContent).toContain(
      'O prazo para reenviar terminou. Sua inscrição vale como está no seu comprovante.',
    );
  });

  it('considera o recibo quando a releitura ainda não informa o envio', async () => {
    cenario.servico.recusaDoEnvio = null;
    const tela = await cenario.abrir();
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(false);
    await cenario.irAoUltimoPasso(tela);
    await cenario.clicar(botao(tela, 'Enviar inscrição'));
    cenario.servico.recusaDoEnvio = problema(422, 'uniplus.selecao.inscricao.envio_fora_do_prazo');
    await cenario.clicar(botao(tela, 'Reenviar inscrição'));
    expect(tela.textContent).toContain(
      'O prazo para reenviar terminou. Sua inscrição vale como está no seu comprovante.',
    );
  });

  it('informa a alteração guardada após o prazo e não oferece envio', async () => {
    cenario.servico.inscricao = inscricao({
      ...RESPONDIDA,
      situacao: { codigo: SituacaoInscricaoCodigo.ENVIADA, rotulo: 'Enviada' },
      alteracaoNaoEnviada: {
        formulariosComArquivoAlterado: ['INSCRICAO'],
      },
      prazoDaCorrecao: {
        fim: '2026-12-10T12:00:00Z',
        fusoHorario: { id: 'America/Belem', nome: 'Belém' },
        aberto: false,
      },
    });
    const tela = await cenario.abrir();
    expect(tela.textContent?.replace(/\s+/g, ' ')).toContain(
      'O prazo para reenviar terminou. Sua inscrição vale como está no seu comprovante; as alterações feitas depois não foram consideradas.',
    );
    expect(tela.querySelector('#enviar-inscricao')).toBeNull();
    expect(tela.textContent).not.toContain('Até reenviar');
  });

  it('mostra o prazo junto ao reenvio sem alteração de arquivo', async () => {
    cenario.servico.inscricao = inscricao({
      ...RESPONDIDA,
      situacao: { codigo: SituacaoInscricaoCodigo.ENVIADA, rotulo: 'Enviada' },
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
    await cenario.irAoUltimoPasso(tela);
    const acoes = tela.querySelector('ptl-acoes-da-inscricao');
    expect(acoes?.textContent).toContain('horário de Belém');
    expect(botao(tela, 'Enviar as alterações')).toBeDefined();
    expect(tela.textContent).not.toContain('Você alterou arquivos');
    expect(
      tela.textContent?.match(/Até reenviar, vale a versão do seu comprovante\./g),
    ).toHaveLength(1);
  });

  it('mostra o prazo sem o aviso ao reenviar sem alterações', async () => {
    cenario.servico.inscricao = inscricao({
      ...RESPONDIDA,
      situacao: { codigo: SituacaoInscricaoCodigo.ENVIADA, rotulo: 'Enviada' },
      prazoDaCorrecao: {
        fim: '2026-12-20T02:59:00Z',
        fusoHorario: { id: 'America/Belem', nome: 'Belém' },
        aberto: true,
      },
    });
    const tela = await cenario.abrir();
    await cenario.irAoUltimoPasso(tela);
    expect(botao(tela, 'Reenviar inscrição')).toBeDefined();
    expect(tela.querySelector('ptl-acoes-da-inscricao')?.textContent).toContain('horário de Belém');
    expect(tela.textContent).not.toContain('Até reenviar, vale a versão do seu comprovante.');
  });

  it('mostra o prazo uma única vez quando há arquivo alterado', async () => {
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
    await cenario.irAoUltimoPasso(tela);
    expect(tela.textContent?.match(/Prazo para reenviar:/g)).toHaveLength(1);
    expect(tela.textContent?.replace(/\s+/g, ' ')).toContain(
      'Você alterou arquivos, mas ainda não reenviou a inscrição. Até reenviar, vale a versão do seu comprovante.',
    );
    expect(
      tela.textContent?.match(/Até reenviar, vale a versão do seu comprovante\./g),
    ).toHaveLength(1);
    expect(tela.querySelector('ptl-acoes-da-inscricao')?.textContent).toContain('horário de Belém');
  });

  it('avisa que o envio terminou mesmo sem alteração de arquivo', async () => {
    cenario.servico.inscricao = inscricao({
      ...RESPONDIDA,
      situacao: { codigo: SituacaoInscricaoCodigo.ENVIADA, rotulo: 'Enviada' },
      prazoDaCorrecao: {
        fim: '2026-12-10T12:00:00Z',
        fusoHorario: { id: 'America/Belem', nome: 'Belém' },
        aberto: false,
      },
    });
    const tela = await cenario.abrir();
    expect(tela.textContent?.replace(/\s+/g, ' ')).toContain(
      'O prazo para reenviar terminou. Sua inscrição vale como está no seu comprovante; as alterações feitas depois não foram consideradas.',
    );
    expect(tela.querySelector('#enviar-inscricao')).toBeNull();
  });

  it('permite reenviar sem afirmar que o prazo está aberto quando não foi lido', async () => {
    cenario.servico.inscricao = inscricao({
      ...RESPONDIDA,
      situacao: { codigo: SituacaoInscricaoCodigo.ENVIADA, rotulo: 'Enviada' },
      prazoDaCorrecao: null,
    });
    const tela = await cenario.abrir();
    await cenario.irAoUltimoPasso(tela);
    expect(tela.querySelector('#enviar-inscricao')).not.toBeNull();
    expect(tela.textContent).not.toContain('Prazo para reenviar:');
    expect(tela.textContent).not.toContain('O prazo para enviar terminou');
  });
});
