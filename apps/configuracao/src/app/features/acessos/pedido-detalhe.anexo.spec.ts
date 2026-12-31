import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it } from 'vitest';
import { ok, pedido } from './testes';
import {
  presente,
  esperar,
  botao,
  edicaoDe,
  clicar,
  selecionarArquivo,
  pdf,
  dublesDoPedido,
  abrirPedido,
  solicitadoPorMim,
} from './pedido-detalhe.page.testing';

describe('PedidoDetalhePage — envio do anexo', () => {
  const dubles = dublesDoPedido();
  const { api, anexos, notificacoes } = dubles;
  const abrir = abrirPedido(dubles);

  it('mostra a falha do anexo no próprio campo', async () => {
    const { fixture, host } = await abrir([], solicitadoPorMim());
    anexos.anexar.mockResolvedValue({ ok: false, mensagem: 'Falha ao enviar o arquivo.' });

    await selecionarArquivo(fixture, host, pdf());

    expect(edicaoDe(fixture).erroDoAnexo()).toBe('Falha ao enviar o arquivo.');
    expect(host.querySelector('cfg-pedido-documentos [role="alert"]')?.textContent).toContain(
      'Falha ao enviar o arquivo.',
    );
    const alerta = presente(
      host.querySelector<HTMLElement>('cfg-pedido-documentos [role="alert"]'),
    );
    const campo = presente(
      host.querySelector<HTMLElement>('cfg-pedido-documentos .uni-uploader__drop'),
    );
    expect(campo.getAttribute('aria-describedby')?.split(' ')).toContain(alerta.id);
    expect(notificacoes.success).not.toHaveBeenCalled();
    expect(api.obter).toHaveBeenCalledTimes(1);
  });

  it('repete o envio sem resposta com o mesmo arquivo e mantém o foco após o sucesso', async () => {
    const { fixture, host } = await abrir([], solicitadoPorMim());
    const arquivo = pdf();
    anexos.anexar.mockResolvedValueOnce({ ok: false, mensagem: 'Sem resposta.' });
    anexos.anexar.mockResolvedValueOnce({ ok: true });
    await selecionarArquivo(fixture, host, arquivo);
    const tentar = presente(botao(host, 'Tentar de novo'));
    tentar.focus();
    await clicar(fixture, tentar);
    expect(anexos.anexar).toHaveBeenCalledTimes(2);
    expect(anexos.anexar.mock.calls[1][1]).toBe(arquivo);
    expect(document.activeElement).toBe(host.querySelector('#cfg-pedido-anexos'));
    expect(host.textContent).not.toContain('Sem resposta.');
  });

  it('escolher outro arquivo após a falha inicia outro envio', async () => {
    const { fixture, host } = await abrir([], solicitadoPorMim());
    const primeiro = pdf();
    const outro = pdf();
    anexos.anexar.mockResolvedValueOnce({ ok: false, mensagem: 'Sem resposta.' });
    anexos.anexar.mockResolvedValueOnce({ ok: true });
    await selecionarArquivo(fixture, host, primeiro);
    await selecionarArquivo(fixture, host, outro);
    expect(anexos.anexar.mock.calls[1][1]).toBe(outro);
    expect(botao(host, 'Tentar de novo')).toBeUndefined();
  });

  it('esquece a falha quando o campo recusa outro arquivo', async () => {
    const { fixture, host } = await abrir([], solicitadoPorMim());
    anexos.anexar.mockResolvedValue({ ok: false, mensagem: 'Sem resposta.' });
    await selecionarArquivo(fixture, host, pdf());
    await selecionarArquivo(
      fixture,
      host,
      new File(['texto'], 'texto.txt', { type: 'text/plain' }),
    );
    expect(edicaoDe(fixture).arquivoDoAnexo()).toBeNull();
    expect(edicaoDe(fixture).erroDoAnexo()).toBeNull();
    expect(botao(host, 'Tentar de novo')).toBeUndefined();
    expect(host.querySelector('cfg-pedido-documentos [role="alert"]')?.textContent).toContain(
      'Este arquivo não está em um formato aceito.',
    );
    expect(anexos.anexar).toHaveBeenCalledTimes(1);
  });

  it('esquece a falha quando o arquivo é removido', async () => {
    const { fixture, host } = await abrir([], solicitadoPorMim());
    anexos.anexar.mockResolvedValue({ ok: false, mensagem: 'Sem resposta.' });
    await selecionarArquivo(fixture, host, pdf());
    presente(botao(host, 'Remover')).focus();
    await clicar(fixture, botao(host, 'Remover'));
    expect(edicaoDe(fixture).arquivoDoAnexo()).toBeNull();
    expect(edicaoDe(fixture).erroDoAnexo()).toBeNull();
    expect(botao(host, 'Tentar de novo')).toBeUndefined();
    expect(anexos.anexar).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(host.querySelector('.uni-uploader__drop'));
  });

  it('limpa o nome do arquivo após o sucesso', async () => {
    const { fixture, host } = await abrir([], solicitadoPorMim());
    let responder!: (valor: { ok: true }) => void;
    anexos.anexar.mockReturnValue(new Promise((resolve) => (responder = resolve)));
    await selecionarArquivo(fixture, host, pdf());
    expect(host.querySelector('.uni-uploader__item-name')?.textContent).toContain('d.pdf');
    responder({ ok: true });
    await esperar(fixture);
    expect(host.querySelector('.uni-uploader__item-name')).toBeNull();
    expect(botao(host, 'Remover')).toBeUndefined();
  });

  it('limpa o nome do arquivo ao abrir outro pedido', async () => {
    const { fixture, host } = await abrir([], solicitadoPorMim());
    anexos.anexar.mockResolvedValue({ ok: false, mensagem: 'Sem resposta.' });
    await selecionarArquivo(fixture, host, pdf());
    expect(host.querySelector('.uni-uploader__item-name')?.textContent).toContain('d.pdf');
    api.obter.mockReturnValue(of(ok(pedido({ ...solicitadoPorMim(), id: 'pedido-2' }))));
    fixture.componentRef.setInput('id', 'pedido-2');
    await esperar(fixture);
    expect(host.querySelector('.uni-uploader__item-name')).toBeNull();
    expect(botao(host, 'Remover')).toBeUndefined();
  });

  it('esquece a falha ao abrir outro pedido', async () => {
    const { fixture, host } = await abrir([], solicitadoPorMim());
    anexos.anexar.mockResolvedValue({ ok: false, mensagem: 'Sem resposta.' });
    await selecionarArquivo(fixture, host, pdf());
    api.obter.mockReturnValue(of(ok(pedido({ ...solicitadoPorMim(), id: 'pedido-2' }))));
    fixture.componentRef.setInput('id', 'pedido-2');
    await esperar(fixture);
    expect(botao(host, 'Tentar de novo')).toBeUndefined();
    expect(host.textContent).not.toContain('Sem resposta.');
  });

  it('mantém o foco e impede nova tentativa durante o envio e após outra falha', async () => {
    const { fixture, host } = await abrir([], solicitadoPorMim());
    let responder!: (valor: { ok: false; mensagem: string }) => void;
    anexos.anexar.mockResolvedValueOnce({ ok: false, mensagem: 'Sem resposta.' });
    anexos.anexar.mockReturnValueOnce(new Promise((resolve) => (responder = resolve)));
    await selecionarArquivo(fixture, host, pdf());
    const tentar = presente(botao(host, 'Tentar de novo'));
    tentar.focus();
    await clicar(fixture, tentar);
    expect(tentar.getAttribute('aria-disabled')).toBe('true');
    expect(host.querySelector('.uni-uploader__item-name')?.textContent).toContain('d.pdf');
    expect(presente(botao(host, 'Remover')).disabled).toBe(true);
    await clicar(fixture, botao(host, 'Remover'));
    expect(edicaoDe(fixture).arquivoDoAnexo()?.name).toBe('d.pdf');
    await clicar(fixture, tentar);
    expect(anexos.anexar).toHaveBeenCalledTimes(2);
    responder({ ok: false, mensagem: 'Ainda sem resposta.' });
    await esperar(fixture);
    expect(document.activeElement).toBe(tentar);
    expect(host.textContent).toContain('Ainda sem resposta.');
  });

  it('ignora a resposta de anexo do pedido anterior', async () => {
    const { fixture, host } = await abrir([], solicitadoPorMim());
    let responder!: (valor: { ok: false; mensagem: string }) => void;
    anexos.anexar.mockReturnValue(new Promise((resolve) => (responder = resolve)));
    await selecionarArquivo(fixture, host, pdf());
    api.obter.mockReturnValue(of(ok(pedido({ ...solicitadoPorMim(), id: 'pedido-2' }))));
    fixture.componentRef.setInput('id', 'pedido-2');
    await esperar(fixture);
    responder({ ok: false, mensagem: 'Falha do pedido anterior.' });
    await esperar(fixture);
    expect(host.textContent).not.toContain('Falha do pedido anterior.');
    expect(botao(host, 'Tentar de novo')).toBeUndefined();
  });

  beforeEach(() => TestBed.resetTestingModule());
});
