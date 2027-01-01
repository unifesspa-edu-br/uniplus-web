import type { ParecerPreliminarDoRascunhoDto } from '@uniplus/shared-data/selecao';
import { ligarRelogioControlado } from '@uniplus/shared-testing';
import axe from 'axe-core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  ILEGIVEL,
  TelaDaPreAnalise,
  URL_DO_RASCUNHO,
  cadastroEmPreAnalise,
  confirmarSaida,
  preAnalise,
} from './pre-analise.testing';

const ESCREVER = 'Escrever parecer preliminar';
const GRAVAR = 'Gravar parecer preliminar';
const comParecer = (parecerPreliminar: ParecerPreliminarDoRascunhoDto) =>
  cadastroEmPreAnalise({
    rascunhoDaConferencia: {
      versaoDasMarcacoes: 'v1',
      gravadoEm: '2027-02-01T12:00:00Z',
      pedidos: [],
      parecerPreliminar,
    },
  });

describe('parecer preliminar', () => {
  let tela: TelaDaPreAnalise;

  beforeEach(() => {
    ligarRelogioControlado();
    tela = new TelaDaPreAnalise();
  });

  afterEach(() => {
    try {
      tela.desmontar();
    } finally {
      vi.useRealTimers();
    }
  });

  const area = () => tela.um('sel-parecer-preliminar section');
  const motivo = () => tela.um<HTMLSelectElement>('sel-parecer-preliminar select');
  const texto = () => tela.um<HTMLTextAreaElement>('sel-parecer-preliminar textarea');
  const envio = () => tela.unicoPedido(URL_DO_RASCUNHO);
  const semEnvio = () => tela.http.expectNone(URL_DO_RASCUNHO);

  it('mostra inteiro o motivo longo escolhido no parecer', async () => {
    const descricao = 'Documento com informações que precisam ser conferidas novamente pela banca.';
    await tela.abrir(
      cadastroEmPreAnalise({ preAnalise: preAnalise({ motivos: [{ ...ILEGIVEL, descricao }] }) }),
    );

    await tela.clicar(ESCREVER);

    expect(motivo().selectedOptions[0]?.textContent?.trim()).toBe(descricao);
    expect(tela.motivoDo(motivo())).toContain(descricao);
  });

  it('abrir com motivo único já escolhido não grava parecer nem impede de sair', async () => {
    await tela.abrir(cadastroEmPreAnalise({ preAnalise: preAnalise({ motivos: [ILEGIVEL] }) }));

    await tela.clicar(ESCREVER);
    await tela.aguardarAsMarcacoes();

    expect(motivo().value).toBe('m1');
    expect(document.activeElement).toBe(motivo());
    semEnvio();
    confirmarSaida.mockClear();
    expect(tela.fixture.componentInstance.confirmarSaida()).toBe(true);
    expect(confirmarSaida).not.toHaveBeenCalled();
  });

  it('explica nos dois campos quando a pessoa candidata lê e que não é decisão', async () => {
    await tela.abrir();
    await tela.clicar(ESCREVER);

    const ajuda =
      'A pessoa candidata verá este parecer quando você concluir a pré-análise. Ele não é decisão.';
    expect(tela.motivoDo(motivo())).toContain(ajuda);
    expect(tela.motivoDo(texto())).toContain(ajuda);
  });

  it('o que se digita só é gravado pelo botão, que exige o motivo', async () => {
    await tela.abrir();
    await tela.clicar(ESCREVER);
    await tela.escrever(texto(), '  Confira a renda.  ');
    await tela.aguardarAsMarcacoes();
    semEnvio();

    await tela.clicar(GRAVAR);
    expect(tela.motivoDo(motivo())).toContain('Escolha o motivo do parecer preliminar.');
    expect(document.activeElement).toBe(motivo());
    semEnvio();
    await tela.escolher(motivo(), 'm2');
    await tela.clicar(GRAVAR);

    const pedido = envio();
    expect(pedido.request.body).toEqual({
      parecerPreliminar: { motivoId: 'm2', texto: 'Confira a renda.' },
    });
    await tela.gravarRascunho('v1', pedido);
    expect(area().textContent).toContain('Parecer preliminar gravado.');
    expect(area().textContent).toContain('Confira a renda.');
    expect(tela.todos('sel-parecer-preliminar textarea')).toHaveLength(0);
    expect(document.activeElement).toBe(area());
  });

  it('recusa o texto acima do limite sem gravar', async () => {
    await tela.abrir();
    await tela.clicar(ESCREVER);
    await tela.escolher(motivo(), 'm1');
    await tela.escrever(texto(), 'x'.repeat(2001));

    await tela.clicar(GRAVAR);

    expect(tela.motivoDo(texto())).toContain('Use no máximo 2000 caracteres.');
    semEnvio();
  });

  it('retirar pede confirmação e envia o parecer nulo', async () => {
    await tela.abrir(comParecer({ motivoId: 'm1', texto: 'Confira a renda.' }));

    await tela.clicar('Retirar parecer preliminar');
    semEnvio();
    await tela.clicar('Retirar parecer');

    const pedido = envio();
    expect(pedido.request.body).toEqual({ versaoDasMarcacoes: 'v1', parecerPreliminar: null });
    await tela.gravarRascunho('v2', pedido);
    expect(tela.botao(ESCREVER)).toBeTruthy();
  });

  it('recusado, mantém o que foi escrito e mostra o motivo ao lado do gravado', async () => {
    await tela.abrir(comParecer({ motivoId: 'm1', texto: 'Texto antigo.' }));
    await tela.clicar('Alterar parecer preliminar');
    await tela.escrever(texto(), 'Texto novo.');
    await tela.clicar(GRAVAR);

    await tela.recusar(envio(), 422, {
      errors: [{ field: 'parecerPreliminar.texto', code: 'x', message: 'Texto inválido.' }],
    });
    await tela.responder(comParecer({ motivoId: 'm1', texto: 'Texto antigo.' }));

    expect(texto().value).toBe('Texto novo.');
    expect(area().textContent).toContain('Ainda não gravado: Texto inválido.');
    expect(area().textContent).toContain('Texto (gravado)');
    await tela.clicar('Descartar o que escrevi');
    await tela.clicar('Descartar alteração do parecer preliminar');
    expect(area().textContent).not.toContain('Texto novo.');
  });

  it('mostra no campo a recusa do motivo na gravação, sem repeti-la no bloco', async () => {
    await tela.abrir();
    await tela.clicar(ESCREVER);
    await tela.escolher(motivo(), 'm1');
    await tela.clicar(GRAVAR);
    await tela.recusar(envio(), 422, {
      errors: [{ field: 'parecerPreliminar.motivoId', code: 'x', message: 'Motivo inválido.' }],
    });

    expect(tela.motivoDo(motivo())).toContain('Motivo inválido.');
    expect(motivo().getAttribute('aria-invalid')).toBe('true');
    expect(area().textContent?.match(/Motivo inválido\./g)).toHaveLength(1);
    await tela.responder(cadastroEmPreAnalise());
    expect(tela.motivoDo(motivo())).toContain('Motivo inválido.');
  });

  it('ao descartar o parecer recusado não mostra a recusa no parecer gravado', async () => {
    await tela.abrir(comParecer({ motivoId: 'm1', texto: 'Texto antigo.' }));
    await tela.clicar('Alterar parecer preliminar');
    await tela.escolher(motivo(), 'm2');
    await tela.clicar(GRAVAR);
    await tela.recusar(envio(), 422, {
      errors: [{ field: 'parecerPreliminar.motivoId', code: 'x', message: 'Motivo inválido.' }],
    });
    await tela.responder(comParecer({ motivoId: 'm1', texto: 'Texto antigo.' }));
    expect(tela.motivoDo(motivo())).toContain('Motivo inválido.');
    await tela.clicar('Descartar o que escrevi');
    await tela.clicar('Descartar alteração do parecer preliminar');
    await tela.clicar('Alterar parecer preliminar');
    expect(motivo().value).toBe('m1');
    expect(tela.motivoDo(motivo())).not.toContain('Motivo inválido.');
  });

  it('sem motivo no edital, não abre e diz por quê', async () => {
    await tela.abrir(cadastroEmPreAnalise({ preAnalise: preAnalise({ motivos: [] }) }));

    await tela.clicar(ESCREVER);

    expect(tela.motivoDo(tela.botao(ESCREVER))).toContain('O edital não traz motivo');
    expect(tela.todos('sel-parecer-preliminar select')).toHaveLength(0);
  });

  it('reaberta, mostra o parecer entregue em consulta e o formulário vazio', async () => {
    await tela.abrir(
      cadastroEmPreAnalise({
        pareceresPreliminares: [
          {
            etapaNome: 'Pré-análise dos documentos',
            concluidaEm: '2027-02-01T15:00:00Z',
            motivo: ILEGIVEL,
            texto: 'Texto entregue.',
          },
        ],
      }),
    );

    await tela.clicar(ESCREVER);

    expect(tela.um('sel-pareceres-preliminares').textContent).toContain('Texto entregue.');
    expect(texto().value).toBe('');
  });

  it('perdido o acesso, deixa para copiar o parecer que estava no formulário', async () => {
    await tela.abrir();
    await tela.marcar(0);
    await tela.aguardarAsMarcacoes();
    await tela.clicar(ESCREVER);
    await tela.escrever(texto(), 'Confira a renda.');

    await tela.recusar(envio(), 403, {});
    await tela.recusar(tela.pedidoDoCadastro(), 403, {});

    const textos = tela.um('sel-textos-nao-gravados').textContent;
    expect(textos).toContain('Parecer preliminar');
    expect(textos).toContain('Confira a renda.');
  });

  it('não tem violação de acessibilidade com o formulário aberto e um campo recusado', async () => {
    await tela.abrir();
    await tela.clicar(ESCREVER);
    await tela.clicar(GRAVAR);
    vi.useRealTimers();

    const resultado = await axe.run(tela.elemento, {
      rules: { 'color-contrast': { enabled: false } },
    });

    expect(resultado.violations.map((violacao) => violacao.id)).toEqual([]);
  });
});
