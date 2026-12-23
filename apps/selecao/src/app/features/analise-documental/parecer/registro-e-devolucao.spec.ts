import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ConfirmacaoDeSaida } from '../../processo-seletivo/wizard/shared/saida-com-ato-digitado.guard';
import { URL_DO_CADASTRO } from '../cadastro/cadastro.testing';
import { PARECER, ParecerNaTela, cadastroAberto } from './parecer.testing';

const CONCLUIDO = cadastroAberto({
  situacao: 'CONCLUIDA',
  atribuidaAMim: false,
  parecerVigente: PARECER,
  itensDeConferencia: [{ chave: 'legivel', texto: 'Arquivo legível', resposta: 'NAO_ATENDIDO' }],
  podeDevolver: true,
  impedimentosDaDevolucao: [],
});

describe('parecer registrado e devolução', () => {
  let tela: ParecerNaTela;

  beforeEach(() => {
    tela = new ParecerNaTela();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    tela.desmontar();
  });

  it('o parecer registrado aparece em leitura, com o resultado que a API informou', async () => {
    await tela.abrir(CONCLUIDO);

    const parecer = tela.um('sel-parecer-registrado').textContent?.replace(/\s+/g, ' ');
    for (const trecho of [
      'Indeferida',
      'Pessoa Exemplo',
      'Motivo ilegivel',
      'Falta o verso.',
      '9.14',
      'Arquivo legível',
      'Não atendido',
    ]) {
      expect(parecer).toContain(trecho);
    }
    expect(tela.todos('input[type="radio"], sel-formulario-do-parecer')).toHaveLength(0);
  });

  it('quem não conduz não vê a devolução', async () => {
    await tela.abrir(cadastroAberto({ situacao: 'CONCLUIDA', parecerVigente: PARECER, itens: [] }));

    expect(tela.texto()).not.toContain('Devolver para nova análise');
    expect(tela.todos('sel-devolver-cadastro-dialog')).toHaveLength(0);
  });

  it('a devolução impedida explica o motivo e não abre o diálogo', async () => {
    await tela.abrir(
      cadastroAberto({
        ...CONCLUIDO,
        podeDevolver: false,
        impedimentosDaDevolucao: [{ codigo: 'x', mensagem: 'O resultado já foi publicado.' }],
      }),
    );

    const botao = tela.botao('Devolver para nova análise');
    expect(botao.getAttribute('aria-disabled')).toBe('true');
    expect(tela.motivoDo(botao)).toBe('O resultado já foi publicado.');
    botao.click();
    await tela.assentar();
    expect(tela.um<HTMLDialogElement>('dialog').open).toBe(false);
  });

  it('devolve com a justificativa e a versão vista, e exige a justificativa', async () => {
    await tela.abrir(CONCLUIDO);
    await tela.clicar('Devolver para nova análise');
    await tela.clicar('Confirmar devolução');
    expect(tela.um('dialog').textContent).toContain('Escreva a justificativa.');

    await tela.escrever(tela.um('dialog textarea'), 'a'.repeat(501));
    await tela.clicar('Confirmar devolução');
    expect(tela.um('dialog').textContent).toContain('no máximo 500 caracteres');

    await tela.escrever(tela.um('dialog textarea'), ' Conferir a renda. ');
    await tela.clicar('Confirmar devolução');
    const pedido = tela.http.expectOne(`${URL_DO_CADASTRO}/devolucoes`);
    expect(pedido.request.body).toEqual({ justificativa: 'Conferir a renda.' });
    expect(pedido.request.headers.get('If-Match')).toBe('"1"');
    pedido.flush({}, { status: 201, statusText: 'Created' });
    await tela.assentar();
    await tela.responder(cadastroAberto({ podeDevolver: false }));
    expect(tela.texto()).toContain('Cadastro devolvido para nova análise.');
  });

  it('no 412 da devolução relê, conserva a justificativa e reenvia com a versão nova', async () => {
    await tela.abrir(CONCLUIDO);
    await tela.clicar('Devolver para nova análise');
    await tela.escrever(tela.um('dialog textarea'), 'Conferir a renda.');
    await tela.clicar('Confirmar devolução');
    await tela.recusar(tela.http.expectOne(`${URL_DO_CADASTRO}/devolucoes`), 412, {
      code: 'uniplus.selecao.avaliacao.precondicao_falhou',
    });
    await tela.responder(CONCLUIDO, '"2"');

    expect(tela.um<HTMLTextAreaElement>('dialog textarea').value).toBe('Conferir a renda.');
    await tela.clicar('Confirmar devolução');
    const pedido = tela.http.expectOne(`${URL_DO_CADASTRO}/devolucoes`);
    expect(pedido.request.headers.get('If-Match')).toBe('"2"');
    pedido.flush({}, { status: 201, statusText: 'Created' });
    await tela.assentar();
    await tela.responder(cadastroAberto({ podeDevolver: false }));
  });

  it('mostra a justificativa da devolução anterior', async () => {
    await tela.abrir(
      cadastroAberto({
        ultimaDevolucao: {
          devolucaoId: 'v1',
          justificativa: 'Conferir a renda.',
          devolvidaEm: '2027-02-06T12:00:00Z',
        },
      }),
    );

    expect(tela.texto()).toContain('Justificativa: Conferir a renda.');
  });

  it('com justificativa escrita e não enviada, sair pergunta antes', async () => {
    const confirmar = vi
      .spyOn(TestBed.inject(ConfirmacaoDeSaida), 'confirmar')
      .mockReturnValue(false);
    await tela.abrir(CONCLUIDO);
    await tela.clicar('Devolver para nova análise');
    await tela.escrever(tela.um('dialog textarea'), 'Conferir a renda.');

    expect(tela.fixture.componentInstance.confirmarSaida()).toBe(false);
    expect(confirmar).toHaveBeenCalledOnce();
  });
});
