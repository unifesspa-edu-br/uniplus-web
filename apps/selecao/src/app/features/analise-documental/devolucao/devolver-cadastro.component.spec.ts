import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { SituacaoDoCadastroCodigo } from '@uniplus/shared-data/selecao';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ConfirmacaoDeSaida } from '../../processo-seletivo/wizard/shared/saida-com-ato-digitado.guard';
import { CadastroAbertoComponent } from '../cadastro/cadastro-aberto.component';
import { URL_DO_CADASTRO } from '../cadastro/cadastro.testing';
import { LeituraDoCadastro } from '../cadastro/leitura-do-cadastro';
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

  it('sem resposta da rede, repete o mesmo envio com a mesma chave', async () => {
    await tela.abrir(CONCLUIDO);
    await escreverNoDialogo('Conferir a renda.');
    await confirmar();
    const primeiro = tela.http.expectOne(ROTA);
    const chave = primeiro.request.headers.get('Idempotency-Key');
    primeiro.error(new ProgressEvent('error'));
    await tela.assentar();

    await tela.clicar('Repetir envio');

    expect(tela.botao('Repetir envio').getAttribute('aria-busy')).toBe('true');
    expect(tela.um('dialog').textContent).toContain('Este é o envio anterior, sem confirmação');
    expect(tela.todos('dialog textarea')).toHaveLength(0);
    const segundo = tela.http.expectOne(ROTA);
    expect(segundo.request.headers.get('Idempotency-Key')).toBe(chave);
    segundo.flush({}, { status: 201, statusText: 'Created' });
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

  it('sem resposta, repete o envio mesmo que o cadastro relido já não possa ser devolvido', async () => {
    await tela.abrir(CONCLUIDO);
    await escreverNoDialogo('Conferir a renda.');
    await confirmar();
    const primeiro = tela.http.expectOne(ROTA);
    const chave = primeiro.request.headers.get('Idempotency-Key');
    primeiro.error(new ProgressEvent('error'));
    await tela.assentar();
    await tela.clicar('Cancelar');
    const aberto = tela.fixture.debugElement.query(By.directive(CadastroAbertoComponent));
    aberto.injector.get(LeituraDoCadastro).reler();
    await tela.assentar();
    await tela.responder(cadastroAberto({ podeDevolver: false }), '"2"');

    await tela.clicar(BOTAO);
    await tela.clicar('Repetir envio');

    const segundo = tela.http.expectOne(ROTA);
    expect(segundo.request.headers.get('Idempotency-Key')).toBe(chave);
    segundo.flush({}, { status: 201, statusText: 'Created' });
    await aceitarEReler();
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
