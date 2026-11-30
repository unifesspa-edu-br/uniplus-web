import { TestBed } from '@angular/core/testing';
import { NotificationService } from '@uniplus/shared-core/notifications';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { recusasDoControle } from '../../shared/formulario';
import {
  ESCRITA,
  PaginaDeLocais,
  abrirCadastroPreenchido,
  mensagemDoEndereco,
  montarPaginaComListaCarregada,
  raizDa,
} from './locais-oferta.pagina.testing';

const CONFLITO_COM_CAUSAS = {
  code: 'uniplus.configuracao.conflito',
  traceId: 'trace-1',
  errors: [
    { field: 'CodigoEmec', code: 'em_uso', message: 'O código já está em uso.' },
    { code: 'geral', message: 'O local mudou desde a leitura.' },
    { field: 'endereco.cep', code: 'cep', message: 'CEP inválido.' },
  ],
};

describe('Recusas do servidor ao enviar o formulário de locais de oferta', () => {
  let pagina: PaginaDeLocais;

  beforeEach(async () => {
    pagina = await montarPaginaComListaCarregada();
  });
  afterEach(() => pagina.controller.verify());

  function recusar(status: number, corpo: Record<string, unknown>): string | null {
    const requisicao = pagina.controller.expectOne(ESCRITA);
    requisicao.flush(JSON.stringify({ type: 'about:blank', title: 'Recusado', status, ...corpo }), {
      status,
      statusText: 'Erro',
      headers: { 'content-type': 'application/problem+json' },
    });
    return requisicao.request.headers.get('Idempotency-Key');
  }

  async function reenviarRecusado(status: number, corpo: Record<string, unknown>) {
    pagina.edicao.salvar();
    await pagina.propagar();
    const chave = recusar(status, corpo);
    await pagina.propagar();
    return chave;
  }

  async function enviarRecusado(status: number, corpo: Record<string, unknown>) {
    await abrirCadastroPreenchido(pagina);
    return reenviarRecusado(status, corpo);
  }

  /** A chave do próximo envio do mesmo formulário, respondido com falha do servidor. */
  const chaveDoReenvio = () => reenviarRecusado(500, { code: 'uniplus.internal.unexpected' });

  it('mantém a chave de idempotência e mostra a mensagem quando a execução anterior ainda corre', async () => {
    const { edicao, elemento } = pagina;
    const chave = await enviarRecusado(409, {
      title: 'Requisição ainda em processamento',
      code: 'uniplus.idempotency.processing_conflict',
    });
    expect(edicao.formError()).toBeTruthy();
    expect(elemento('dialog ui-alert').textContent).toContain(edicao.formError() as string);
    expect(await chaveDoReenvio()).toBe(chave);
  });

  it('renova a chave após recusa definitiva do servidor, mesmo com 409', async () => {
    const chave = await enviarRecusado(409, { code: 'uniplus.configuracao.conflito' });
    expect(pagina.edicao.formError()).toBeTruthy();
    expect(await chaveDoReenvio()).not.toBe(chave);
  });

  it('mantém a chave e notifica quando o servidor falha (5xx)', async () => {
    const { edicao } = pagina;
    const notificar = vi.spyOn(TestBed.inject(NotificationService), 'errorFromProblem');
    const chave = await enviarRecusado(500, { code: 'uniplus.internal.unexpected' });
    expect(notificar).toHaveBeenCalledTimes(1);
    expect(notificar).toHaveBeenCalledWith(
      expect.objectContaining({ status: 500, code: 'uniplus.internal.unexpected' }),
    );
    expect(edicao.formError()).toBeTruthy();
    expect(edicao.gravando()).toBe(false);
    expect(await chaveDoReenvio()).toBe(chave);
  });

  it('reenviar sem editar o campo recusado volta a enviar o formulário à API', async () => {
    const recusaDoCodigo = {
      code: 'uniplus.validacao',
      errors: [
        {
          field: 'CodigoEmec',
          code: 'uniplus.configuracao.local_oferta.codigo_emec_tamanho',
          message: 'Código fora do tamanho permitido.',
        },
      ],
    };
    await enviarRecusado(422, recusaDoCodigo);

    pagina.edicao.salvar();
    await pagina.propagar();

    recusar(422, recusaDoCodigo);
  });

  it('marca todas as recusas do campo e leva à área geral as que a tela não tem onde marcar', async () => {
    await enviarRecusado(422, {
      code: 'uniplus.validacao',
      errors: [
        { field: 'codigoEmec', code: 'a', message: 'Código curto.' },
        { field: 'Comando.Itens[0].CodigoEmec', code: 'b', message: 'Código repetido.' },
        { field: 'Desconhecido', code: 'x', message: 'Sem destino.' },
        { field: 'itens[0].id', code: 'y', message: 'Item recusado.' },
        { code: 'z', message: 'Cadastro bloqueado.' },
      ],
    });

    const doCodigo = recusasDoControle(pagina.edicao.form.controls.codigoEmec);
    expect(doCodigo.map((recusa) => recusa.mensagem)).toEqual([
      'Código curto.',
      'Código repetido.',
    ]);
    expect(pagina.edicao.formError()).toBe('Sem destino. Item recusado. Cadastro bloqueado.');
  });

  it('apresenta a recusa de endereço no bloco do endereço e leva o foco a ela', async () => {
    const chave = await enviarRecusado(422, {
      code: 'uniplus.validacao',
      errors: [{ field: 'Endereco.Cep', code: 'cep', message: 'CEP inválido.' }],
    });
    await pagina.propagar();
    expect(mensagemDoEndereco(pagina).textContent?.trim()).toBe('CEP: CEP inválido.');
    expect(document.activeElement).toBe(mensagemDoEndereco(pagina));
    expect(raizDa(pagina).querySelector('dialog ui-alert')).toBeNull();
    expect(await chaveDoReenvio()).not.toBe(chave);
  });

  it('soma no bloco do endereço todas as recusas de endereco.<campo>', async () => {
    await enviarRecusado(422, {
      code: 'uniplus.validacao',
      errors: [
        { field: 'endereco.cep', code: 'c1', message: 'CEP inválido.' },
        { field: 'endereco.numero', code: 'c2', message: 'Número longo demais.' },
        { field: 'CodigoEmec', code: 'c3', message: 'Código e-MEC recusado.' },
      ],
    });
    await pagina.propagar();

    const bloco = mensagemDoEndereco(pagina).textContent ?? '';
    expect(bloco).toContain('CEP: CEP inválido.');
    expect(bloco).toContain('Número: Número longo demais.');
    expect(pagina.edicao.form.controls.codigoEmec.errors).not.toBeNull();
  });

  it('no 409 com causas, leva a do campo ao campo, a geral à área geral e a de endereço ao bloco, sem título', async () => {
    await enviarRecusado(409, CONFLITO_COM_CAUSAS);
    await pagina.propagar();

    const doCodigo = recusasDoControle(pagina.edicao.form.controls.codigoEmec);
    expect(doCodigo.map((recusa) => recusa.mensagem)).toEqual(['O código já está em uso.']);
    expect(pagina.edicao.formError()).toBe('O local mudou desde a leitura.');
    expect(mensagemDoEndereco(pagina).textContent?.trim()).toBe('CEP: CEP inválido.');
    expect(raizDa(pagina).textContent).not.toContain('Recusado');
  });

  it('a recusa do endereço sai do bloco quando a pessoa edita o endereço', async () => {
    await enviarRecusado(409, CONFLITO_COM_CAUSAS);
    expect(pagina.edicao.enderecoErro()).toBe('CEP: CEP inválido.');

    const endereco = pagina.edicao.form.controls.endereco;
    endereco.setValue(endereco.value && { ...endereco.value, complemento: 'Sala 2' });

    expect(pagina.edicao.enderecoErro()).toBeNull();
  });

  it('mantém a chave no 422 com causas e o código de processamento em curso', async () => {
    const chave = await enviarRecusado(422, {
      code: 'uniplus.idempotency.processing_conflict',
      traceId: 'trace-1',
      errors: [{ field: 'CodigoEmec', code: 'em_uso', message: 'O código já está em uso.' }],
    });
    expect(await chaveDoReenvio()).toBe(chave);
  });

  it('mantém a chave na falha do servidor, mesmo com código de endereço', async () => {
    const chave = await enviarRecusado(503, { code: 'EnderecoReferencia.CepFormatoInvalido' });
    expect(await chaveDoReenvio()).toBe(chave);
  });

  it('apresenta a falha de endereço informada só pelo código do problema e leva o foco a ela', async () => {
    await enviarRecusado(400, { code: 'EnderecoReferencia.CepFormatoInvalido' });
    await pagina.propagar();
    expect(mensagemDoEndereco(pagina).textContent?.trim()).toBeTruthy();
    expect(document.activeElement).toBe(mensagemDoEndereco(pagina));
    expect(raizDa(pagina).querySelector('dialog ui-alert')).toBeNull();
  });
});
