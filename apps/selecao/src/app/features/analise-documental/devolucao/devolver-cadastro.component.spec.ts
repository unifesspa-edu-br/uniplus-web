import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { SituacaoDoCadastroCodigo } from '@uniplus/shared-data/selecao';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ConfirmacaoDeSaida } from '../../processo-seletivo/wizard/shared/saida-com-ato-digitado.guard';
import { URL_DO_CADASTRO } from '../cadastro/cadastro.testing';
import { LeituraDoCadastro } from '../cadastro/leitura-do-cadastro';
import { DevolverCadastroComponent } from './devolver-cadastro.component';
import { PARECER, ParecerNaTela, cadastroAberto } from '../parecer/parecer.testing';

const BOTAO = 'Devolver para nova análise';
const ROTA = `${URL_DO_CADASTRO}/devolucoes`;
const PREFIXO = 'uniplus.selecao.avaliacao.';

const CONCLUIDO = cadastroAberto({
  situacao: SituacaoDoCadastroCodigo.CONCLUIDA,
  atribuidaAMim: false,
  parecerVigente: PARECER,
  podeDevolver: true,
  impedimentosDaDevolucao: [],
});

const PUBLICADO = 'O resultado já foi publicado.';
const IMPEDIDO_PELA_PUBLICACAO = cadastroAberto({
  ...CONCLUIDO,
  podeDevolver: false,
  impedimentosDaDevolucao: [{ codigo: `${PREFIXO}resultado_publicado`, mensagem: PUBLICADO }],
});

const JUSTIFICATIVA_RECUSADA = 'A justificativa tem um caractere que não pode ser usado.';
const RECUSA_DA_JUSTIFICATIVA = {
  code: `${PREFIXO}justificativa_invalida`,
  errors: [
    {
      code: `${PREFIXO}justificativa_invalida`,
      field: 'justificativa',
      message: JUSTIFICATIVA_RECUSADA,
    },
  ],
};

describe('devolução do cadastro', () => {
  let tela: ParecerNaTela;

  beforeEach(() => {
    tela = new ParecerNaTela();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    tela.desmontar();
  });

  async function escreverNoDialogo(texto: string): Promise<void> {
    await tela.clicar(BOTAO);
    await tela.escrever(tela.um('dialog textarea'), texto);
  }

  async function confirmar(): Promise<void> {
    await tela.clicar('Confirmar devolução');
  }

  async function aceitarEReler(): Promise<void> {
    await tela.assentar();
    await tela.responder(cadastroAberto({ podeDevolver: false }));
  }

  it('quem não conduz não vê a devolução', async () => {
    await tela.abrir(
      cadastroAberto({
        situacao: SituacaoDoCadastroCodigo.CONCLUIDA,
        parecerVigente: PARECER,
        itens: [],
      }),
    );

    expect(tela.texto()).not.toContain(BOTAO);
    expect(tela.todos('sel-devolver-cadastro-dialog')).toHaveLength(0);
  });

  it('impedida no cadastro sem parecer, a devolução não aparece', async () => {
    await tela.abrir(cadastroAberto({ podeDevolver: false, impedimentosDaDevolucao: [] }));

    expect(tela.todos('sel-devolver-cadastro > div > button')).toHaveLength(0);
  });

  it('impedida no cadastro concluído, explica o motivo e não abre o diálogo', async () => {
    await tela.abrir(IMPEDIDO_PELA_PUBLICACAO);

    const botao = tela.botao(BOTAO);
    expect(botao.getAttribute('aria-disabled')).toBe('true');
    expect(tela.motivoDo(botao)).toBe(PUBLICADO);
    botao.click();
    await tela.assentar();
    expect(tela.um<HTMLDialogElement>('dialog').open).toBe(false);
  });

  it('exige a justificativa de até 500 caracteres e devolve com a versão vista', async () => {
    await tela.abrir(CONCLUIDO);
    await tela.clicar(BOTAO);
    await confirmar();
    expect(tela.um('dialog').textContent).toContain('Escreva a justificativa.');

    await tela.escrever(tela.um('dialog textarea'), 'a'.repeat(501));
    await confirmar();
    expect(tela.um('dialog').textContent).toContain('no máximo 500 caracteres');

    await tela.escrever(tela.um('dialog textarea'), ' Conferir a renda. ');
    await confirmar();
    const pedido = tela.http.expectOne(ROTA);
    expect(pedido.request.body).toEqual({ justificativa: 'Conferir a renda.' });
    expect(pedido.request.headers.get('If-Match')).toBe('"1"');
    pedido.flush({}, { status: 201, statusText: 'Created' });
    await aceitarEReler();
    expect(tela.texto()).toContain('Cadastro devolvido para nova análise.');
  });

  it('o 403 sem confirmação do acesso fecha o diálogo, guarda o texto e leva ao aviso', async () => {
    await tela.abrir(CONCLUIDO);
    await escreverNoDialogo('Conferir a renda.');
    await confirmar();

    await tela.recusar(tela.http.expectOne(ROTA), 403, {});
    await tela.recusar(tela.pedidoDoCadastro(), 500, {});

    expect(tela.um<HTMLDialogElement>('dialog').open).toBe(false);
    expect(document.activeElement?.textContent).toContain('Não foi possível confirmar se você');
    expect(tela.um('sel-escritos-por-copiar').textContent).toContain('Conferir a renda.');
  });

  it('o diálogo se fecha também quando outra ação não confirma o acesso', async () => {
    await tela.abrir(CONCLUIDO);
    await escreverNoDialogo('Conferir a renda.');

    const devolucao = tela.fixture.debugElement.query(By.directive(DevolverCadastroComponent));
    void devolucao.injector.get(LeituraDoCadastro).conferirAcesso();
    await tela.recusar(tela.pedidoDoCadastro(), 500, {});

    expect(tela.um<HTMLDialogElement>('dialog').open).toBe(false);
    expect(tela.um('sel-escritos-por-copiar').textContent).toContain('Conferir a renda.');
  });

  async function perderAConfirmacaoComOTextoEscrito(): Promise<void> {
    await tela.abrir(CONCLUIDO);
    await escreverNoDialogo('Conferir a renda.');
    await confirmar();
    await tela.recusar(tela.http.expectOne(ROTA), 403, {});
    await tela.recusar(tela.pedidoDoCadastro(), 500, {});
  }

  it('sem confirmar o acesso, a devolução fica indisponível e diz o motivo', async () => {
    await perderAConfirmacaoComOTextoEscrito();

    const botao = tela.botao(BOTAO);
    expect(botao.getAttribute('aria-disabled')).toBe('true');
    expect(tela.motivoDo(botao)).toBe('Confirme o seu acesso a este cadastro antes de devolver.');
    await tela.clicar(BOTAO);
    expect(tela.um<HTMLDialogElement>('dialog').open).toBe(false);
    expect(tela.um('sel-escritos-por-copiar').textContent).toContain('Conferir a renda.');
  });

  it('confirmado o acesso, o diálogo reabre com o texto que a pessoa escreveu', async () => {
    await perderAConfirmacaoComOTextoEscrito();
    await tela.clicar('Confirmar o acesso de novo');
    await tela.responder(CONCLUIDO);

    await tela.clicar(BOTAO);

    expect(tela.um<HTMLTextAreaElement>('dialog textarea').value).toBe('Conferir a renda.');
    expect(tela.todos('sel-escritos-por-copiar')).toHaveLength(0);
    await tela.clicar('Cancelar');
    expect(tela.fixture.componentInstance.confirmarSaida()).toBe(true);
  });

  it('com o texto guardado para copiar, sair pergunta antes, até o acesso terminar', async () => {
    const perguntar = vi
      .spyOn(TestBed.inject(ConfirmacaoDeSaida), 'confirmar')
      .mockReturnValue(false);
    await perderAConfirmacaoComOTextoEscrito();

    expect(tela.fixture.componentInstance.confirmarSaida()).toBe(false);
    expect(perguntar).toHaveBeenCalledOnce();

    await tela.clicar('Confirmar o acesso de novo');
    await tela.recusar(tela.pedidoDoCadastro(), 404, {});

    expect(tela.fixture.componentInstance.confirmarSaida()).toBe(true);
    expect(perguntar).toHaveBeenCalledOnce();
  });

  it('a recusa da justificativa pela API aparece no campo', async () => {
    await tela.abrir(CONCLUIDO);
    await escreverNoDialogo('Conferir a renda.');
    await confirmar();
    await tela.recusar(tela.http.expectOne(ROTA), 422, RECUSA_DA_JUSTIFICATIVA);
    await tela.responder(CONCLUIDO);

    const campo = tela.um<HTMLTextAreaElement>('dialog textarea');
    expect(campo.getAttribute('aria-invalid')).toBe('true');
    expect(tela.um('dialog').textContent).toContain(JUSTIFICATIVA_RECUSADA);
  });

  it('no 412 relê, conserva a justificativa e reenvia com a versão nova', async () => {
    await tela.abrir(CONCLUIDO);
    await escreverNoDialogo('Conferir a renda.');
    await confirmar();
    await tela.recusar(tela.http.expectOne(ROTA), 412, {
      code: `${PREFIXO}precondicao_falhou`,
    });
    await tela.responder(CONCLUIDO, '"2"');

    expect(tela.um<HTMLTextAreaElement>('dialog textarea').value).toBe('Conferir a renda.');
    await confirmar();
    const pedido = tela.http.expectOne(ROTA);
    expect(pedido.request.headers.get('If-Match')).toBe('"2"');
    pedido.flush({}, { status: 201, statusText: 'Created' });
    await aceitarEReler();
  });

  it('impedida enquanto o diálogo estava aberto, mostra o motivo e não envia mais', async () => {
    await tela.abrir(CONCLUIDO);
    await escreverNoDialogo('Conferir a renda.');
    await confirmar();
    await tela.recusar(tela.http.expectOne(ROTA), 409, {
      code: `${PREFIXO}resultado_publicado`,
      detail: PUBLICADO,
    });
    await tela.responder(IMPEDIDO_PELA_PUBLICACAO, '"2"');

    const botao = tela.botao('Confirmar devolução');
    expect(botao.getAttribute('aria-disabled')).toBe('true');
    expect(tela.motivoDo(botao)).toBe(PUBLICADO);
    botao.click();
    await tela.assentar();
    tela.http.expectNone(ROTA);
  });

  it('se a releitura falha, a justificativa e a recusa voltam com o cadastro', async () => {
    await tela.abrir(CONCLUIDO);
    await escreverNoDialogo('Conferir a renda.');
    await confirmar();
    await tela.recusar(tela.http.expectOne(ROTA), 422, RECUSA_DA_JUSTIFICATIVA);
    await tela.recusar(tela.http.expectOne(URL_DO_CADASTRO), 500, {});

    await tela.clicar('Tentar novamente');
    await tela.responder(CONCLUIDO);

    expect(tela.um<HTMLTextAreaElement>('dialog textarea').value).toBe('Conferir a renda.');
    expect(tela.um('dialog').textContent).toContain(JUSTIFICATIVA_RECUSADA);
  });

  it('perdido o acesso ao cadastro, sair não pergunta pela justificativa', async () => {
    const perguntar = vi.spyOn(TestBed.inject(ConfirmacaoDeSaida), 'confirmar');
    await tela.abrir(CONCLUIDO);
    await escreverNoDialogo('Conferir a renda.');
    await confirmar();
    await tela.recusar(tela.http.expectOne(ROTA), 409, {});
    await tela.recusar(tela.http.expectOne(URL_DO_CADASTRO), 404, {});

    expect(tela.fixture.componentInstance.confirmarSaida()).toBe(true);
    expect(perguntar).not.toHaveBeenCalled();
  });

  it('mostra quando, por quem e por que o cadastro foi devolvido', async () => {
    await tela.abrir(
      cadastroAberto({
        ultimaDevolucao: {
          justificativa: 'Conferir a renda.',
          devolvidaEm: '2027-02-06T12:00:00Z',
          devolvidaPor: { designacaoId: 'd1', nome: 'Pessoa Exemplo' },
        },
      }),
    );

    const aviso = tela.um('sel-ultima-devolucao').textContent?.replace(/\s+/g, ' ');
    expect(aviso).toContain('06/02/2027');
    expect(aviso).toContain('por Pessoa Exemplo');
    expect(aviso).toContain('Justificativa: Conferir a renda.');
  });

  it('com justificativa escrita e não enviada, sair pergunta antes', async () => {
    const perguntar = vi
      .spyOn(TestBed.inject(ConfirmacaoDeSaida), 'confirmar')
      .mockReturnValue(false);
    await tela.abrir(CONCLUIDO);
    await escreverNoDialogo('Conferir a renda.');

    expect(tela.fixture.componentInstance.confirmarSaida()).toBe(false);
    expect(perguntar).toHaveBeenCalledOnce();
  });
});
