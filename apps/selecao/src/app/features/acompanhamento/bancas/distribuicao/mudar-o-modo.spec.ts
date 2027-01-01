import { TestBed } from '@angular/core/testing';
import { ModoDeDistribuicaoCodigo } from '@uniplus/shared-data/selecao';
import { NotificationService } from '@uniplus/shared-core/notifications';
import { afterEach, describe, expect, it, onTestFinished, vi } from 'vitest';

import { assentar, clicar, recusar, textoDe } from '../dialogos.testing';
import {
  MODO,
  analise,
  definida,
  escolherModo,
  montarComAnalises,
  responderModo,
  type PainelMontado,
} from './distribuicao.testing';
import { MudarModoDialogComponent } from './mudar-modo-dialog.component';

const DESATUALIZADA = 'uniplus.selecao.forma_de_encaminhamento.desatualizada';

describe('Mudar o modo de distribuição', () => {
  let painel: PainelMontado;

  afterEach(() => painel.http.verify());

  const tela = (): string => textoDe(painel.fixture);
  const clicarEm = (texto: string) => clicar(painel.fixture, texto);
  const assentarTela = () => assentar(painel.fixture);
  const botoes = (): string[] =>
    Array.from((painel.fixture.nativeElement as HTMLElement).querySelectorAll('button'), (botao) =>
      (botao.textContent ?? '').trim(),
    );
  const pedidoDeGravacao = () => painel.http.expectOne({ method: 'PUT', url: MODO });

  async function abrir(): Promise<void> {
    painel = await montarComAnalises();
    await clicarEm('Definir o modo');
  }

  async function confirmar(codigo: ModoDeDistribuicaoCodigo): Promise<void> {
    await escolherModo(painel.fixture, codigo);
    await clicarEm('Confirmar');
  }

  it('diz a quem a mudança se aplica e, na automática, quando quem espera é distribuído', async () => {
    await abrir();

    expect(tela()).toContain('Banca de cada pessoa — Banca de heteroidentificação');
    expect(tela()).toContain('Como se define a banca de cada pessoa');
    expect(tela()).toContain(
      'O sistema escolhe a banca de cada pessoa, entre as prontas, quando ela conclui o envio. Na entrevista por videoconferência, escolhe a banca com o primeiro horário livre. Não define quem avalia.',
    );
    expect(tela()).toContain('A unidade indica a banca de cada pessoa. Não define quem avalia.');
    expect(tela()).toContain('Quem já foi encaminhado continua na mesma banca.');
    expect(tela()).not.toContain('são distribuídas em até 1 hora');
    await escolherModo(painel.fixture, ModoDeDistribuicaoCodigo.AUTOMATICA);
    expect(tela()).toContain('As pessoas que esperam a indicação são distribuídas em até 1 hora.');
  });

  it('não envia sem uma escolha', async () => {
    await abrir();

    await clicarEm('Confirmar');

    painel.http.expectNone({ method: 'PUT', url: MODO });
    expect(tela()).toContain('Escolha um modo para confirmar.');
  });

  it('confirmar «Manual» sem definição grava sobre a revisão lida e tira o aviso', async () => {
    await abrir();
    const sucesso = vi.spyOn(TestBed.inject(NotificationService), 'success');

    await confirmar(ModoDeDistribuicaoCodigo.MANUAL);
    const pedido = pedidoDeGravacao();
    expect(pedido.request.headers.get('If-Match')).toBe('"0"');
    expect(pedido.request.body).toEqual({ formaDeEncaminhamento: ModoDeDistribuicaoCodigo.MANUAL });
    responderModo(pedido, ModoDeDistribuicaoCodigo.MANUAL, '"1"');
    await assentarTela();

    expect(sucesso).toHaveBeenCalledWith('Banca de cada pessoa: escolha manual');
    expect(tela()).toContain('Definido por Fernanda Teste em');
    expect(tela()).not.toContain('ainda não definida pela unidade');
  });

  it('não envia o modo que já está em vigor', async () => {
    painel = await montarComAnalises([
      analise({ formaDeEncaminhamento: definida(ModoDeDistribuicaoCodigo.MANUAL) }),
    ]);
    responderModo(painel.http.expectOne(MODO), ModoDeDistribuicaoCodigo.MANUAL, '"1"');
    await assentarTela();

    await clicarEm('Mudar o modo');
    await clicarEm('Confirmar');

    painel.http.expectNone({ method: 'PUT', url: MODO });
    expect(tela()).toContain('O modo escolhido já está em vigor.');
  });

  it('avisa que a escolha automática foi gravada', async () => {
    await abrir();
    const sucesso = vi.spyOn(TestBed.inject(NotificationService), 'success');
    await confirmar(ModoDeDistribuicaoCodigo.AUTOMATICA);
    responderModo(pedidoDeGravacao(), ModoDeDistribuicaoCodigo.AUTOMATICA, '"1"');
    await assentarTela();

    expect(sucesso).toHaveBeenCalledWith('Banca de cada pessoa: escolha automática');
  });

  it('com a revisão desatualizada, lê de novo, mostra o modo e só grava com nova confirmação', async () => {
    await abrir();
    await confirmar(ModoDeDistribuicaoCodigo.MANUAL);

    recusar(pedidoDeGravacao(), 412, [DESATUALIZADA]);
    await assentarTela();
    responderModo(painel.http.expectOne(MODO), ModoDeDistribuicaoCodigo.AUTOMATICA, '"2"');
    await assentarTela();

    expect(tela()).toContain('O modo foi alterado por outra pessoa');
    expect(tela()).toContain('O modo em vigor agora é «Automático».');
    await clicarEm('Confirmar');
    expect(pedidoDeGravacao().request.headers.get('If-Match')).toBe('"2"');
  });

  it('sem resposta, avisa que o modo já vale quando a releitura mostra o escolhido', async () => {
    await abrir();
    const sucesso = vi.spyOn(TestBed.inject(NotificationService), 'success');
    await confirmar(ModoDeDistribuicaoCodigo.AUTOMATICA);

    pedidoDeGravacao().error(new ProgressEvent('error'));
    await assentarTela();
    responderModo(painel.http.expectOne(MODO), ModoDeDistribuicaoCodigo.AUTOMATICA, '"1"');
    await assentarTela();

    expect(sucesso).toHaveBeenCalledWith('O modo «Automático» já está em vigor');
  });

  it('sem resposta e sem releitura, só oferece conferir de novo', async () => {
    await abrir();
    await confirmar(ModoDeDistribuicaoCodigo.AUTOMATICA);
    pedidoDeGravacao().error(new ProgressEvent('error'));
    await assentarTela();
    painel.http.expectOne(MODO).error(new ProgressEvent('error'));
    await assentarTela();

    expect(tela()).toContain('Não foi possível ler o modo em vigor.');
    expect(botoes()).not.toContain('Confirmar');
    await clicarEm('Conferir de novo');
    await clicarEm('Conferir de novo');
    responderModo(painel.http.expectOne(MODO), ModoDeDistribuicaoCodigo.MANUAL, '"3"');
    await assentarTela();

    expect(tela()).toContain('Confira o modo em vigor antes de confirmar de novo.');
    await clicarEm('Confirmar');
    expect(pedidoDeGravacao().request.headers.get('If-Match')).toBe('"3"');
  });

  it('mostra a recusa de quem tem inscrição no processo e mantém o diálogo', async () => {
    await abrir();
    await confirmar(ModoDeDistribuicaoCodigo.MANUAL);

    recusar(pedidoDeGravacao(), 403, ['uniplus.auth.impedido_por_inscricao_no_processo']);
    await assentarTela();

    expect(tela()).toContain('Não foi possível concluir');
    expect(tela()).toContain('Mensagem da API');
  });

  it('a recusa que chega depois de a tela ser fechada não gera erro', async () => {
    const envio = vi.spyOn(
      MudarModoDialogComponent.prototype as unknown as { confirmar(): Promise<void> },
      'confirmar',
    );
    onTestFinished(() => envio.mockRestore());
    await abrir();
    await confirmar(ModoDeDistribuicaoCodigo.MANUAL);
    const pedido = pedidoDeGravacao();

    painel.fixture.destroy();
    recusar(pedido, 422, ['uniplus.selecao.forma_de_encaminhamento.invalida']);

    await expect(envio.mock.results[0]?.value).resolves.toBeUndefined();
  });

  it('põe junto da escolha a recusa do modo informado', async () => {
    await abrir();
    await confirmar(ModoDeDistribuicaoCodigo.MANUAL);

    recusar(pedidoDeGravacao(), 422, ['uniplus.selecao.forma_de_encaminhamento.invalida']);
    await assentarTela();

    const grupo = (painel.fixture.nativeElement as HTMLElement).querySelector('fieldset');
    expect(grupo?.getAttribute('aria-invalid')).toBe('true');
    expect(grupo?.textContent).toContain('Escolha o modo automático ou o manual.');
  });
});
