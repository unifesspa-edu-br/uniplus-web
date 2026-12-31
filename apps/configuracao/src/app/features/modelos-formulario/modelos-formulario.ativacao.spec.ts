import { TestRequest } from '@angular/common/http/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  PROBLEMA,
  PaginaDosModelos,
  URL,
  modelo,
  problema,
} from './modelos-formulario.escritas.testing';

describe('ModelosFormularioPage — repetição da ativação', () => {
  const pagina = new PaginaDosModelos();
  const inativo = { ...modelo, id: 'modelo-2', codigo: 'INATIVO', ativo: false };
  const urlAtivacao = (id: string): string => `${URL}/${id}/ativacao`;

  beforeEach(async () => {
    await pagina.montar();
    await pagina.carregar();
  });
  afterEach(() => pagina.desmontar());

  const chave = (req: TestRequest): string | null => req.request.headers.get('Idempotency-Key');

  async function falhar(req: TestRequest, kind: string): Promise<void> {
    if (kind === 'rede') req.error(new ProgressEvent('error'));
    else if (kind === '5xx')
      req.flush(problema(500, 'uniplus.internal.unexpected', 'Erro interno'), {
        status: 500,
        statusText: 'Internal Server Error',
        headers: PROBLEMA,
      });
    else
      req.flush(
        problema(
          409,
          'uniplus.idempotency.processing_conflict',
          'A operação anterior ainda está em andamento.',
        ),
        { status: 409, statusText: 'Conflict', headers: PROBLEMA },
      );
    await pagina.propagar();
    await pagina.propagar();
  }

  async function concluirAtivacao(req: TestRequest, lista: object[]): Promise<void> {
    req.flush(null, { status: 204, statusText: 'No Content' });
    await pagina.propagar();
    pagina.controller.expectOne((r) => r.url === URL).flush(lista);
    await pagina.propagar();
    await pagina.propagar();
  }

  async function desativarComSucesso(alvo: typeof modelo, lista: object[]): Promise<void> {
    pagina.edicao.desativar(alvo);
    pagina.controller
      .expectOne(`${URL}/${alvo.id}`)
      .flush(null, { status: 204, statusText: 'No Content' });
    await pagina.propagar();
    pagina.controller.expectOne((r) => r.url === URL).flush(lista);
    await pagina.propagar();
    await pagina.propagar();
  }

  it.each(['rede', '5xx', 'processamento'])(
    'ativação sem desfecho (%s): repetir no mesmo modelo leva a mesma chave',
    async (kind) => {
      pagina.edicao.ativar(inativo);
      const primeira = pagina.controller.expectOne(urlAtivacao(inativo.id));
      await falhar(primeira, kind);
      pagina.edicao.ativar(inativo);
      const segunda = pagina.controller.expectOne(urlAtivacao(inativo.id));
      expect(chave(segunda)).toBe(chave(primeira));
      await concluirAtivacao(segunda, [{ ...inativo, ativo: true }]);
    },
  );

  it('ativação com sucesso: a ativação seguinte leva chave nova', async () => {
    pagina.edicao.ativar(inativo);
    const primeira = pagina.controller.expectOne(urlAtivacao(inativo.id));
    await concluirAtivacao(primeira, [{ ...inativo, ativo: true }]);
    pagina.edicao.ativar(inativo);
    const segunda = pagina.controller.expectOne(urlAtivacao(inativo.id));
    expect(chave(segunda)).not.toBe(chave(primeira));
    await concluirAtivacao(segunda, [{ ...inativo, ativo: true }]);
  });

  it('ativação recusada (422): a ativação seguinte leva chave nova', async () => {
    pagina.edicao.ativar(inativo);
    const primeira = pagina.controller.expectOne(urlAtivacao(inativo.id));
    primeira.flush(problema(422, 'uniplus.teste', 'Recusa'), {
      status: 422,
      statusText: 'Unprocessable Entity',
      headers: PROBLEMA,
    });
    await pagina.propagar();
    await pagina.propagar();
    pagina.edicao.ativar(inativo);
    const segunda = pagina.controller.expectOne(urlAtivacao(inativo.id));
    expect(chave(segunda)).not.toBe(chave(primeira));
    await concluirAtivacao(segunda, [{ ...inativo, ativo: true }]);
  });

  it('cada modelo guarda a própria pendência de ativação', async () => {
    const outro = { ...inativo, id: 'modelo-3', codigo: 'TERCEIRO' };
    pagina.edicao.ativar(inativo);
    const a = pagina.controller.expectOne(urlAtivacao(inativo.id));
    await falhar(a, 'rede');
    pagina.edicao.ativar(outro);
    const b = pagina.controller.expectOne(urlAtivacao(outro.id));
    await falhar(b, 'rede');
    expect(chave(a)).not.toBe(chave(b));
    pagina.edicao.ativar(inativo);
    const a2 = pagina.controller.expectOne(urlAtivacao(inativo.id));
    expect(chave(a2)).toBe(chave(a));
    await concluirAtivacao(a2, [{ ...inativo, ativo: true }]);
    pagina.edicao.ativar(outro);
    const b2 = pagina.controller.expectOne(urlAtivacao(outro.id));
    expect(chave(b2)).toBe(chave(b));
    await concluirAtivacao(b2, [{ ...outro, ativo: true }]);
  });

  it('a pendência do cadastro não se mistura com a da ativação', async () => {
    await pagina.preencher();
    pagina.enviar();
    const criacao = pagina.controller.expectOne(URL);
    const chaveCriacao = chave(criacao);
    await falhar(criacao, 'rede');
    pagina.edicao.ativar(inativo);
    const ativacao = pagina.controller.expectOne(urlAtivacao(inativo.id));
    expect(chave(ativacao)).not.toBe(chaveCriacao);
    await falhar(ativacao, 'rede');
    pagina.enviar();
    const criacao2 = pagina.controller.expectOne(URL);
    expect(chave(criacao2)).toBe(chaveCriacao);
    criacao2.flush('novo-id', { status: 201, statusText: 'Created' });
    await pagina.propagar();
    pagina.edicao.ativar(inativo);
    const ativacao2 = pagina.controller.expectOne(urlAtivacao(inativo.id));
    expect(chave(ativacao2)).toBe(chave(ativacao));
    await concluirAtivacao(ativacao2, [{ ...inativo, ativo: true }]);
  });

  it('desativar com sucesso encerra a pendência de ativação do mesmo modelo', async () => {
    pagina.edicao.ativar(inativo);
    const primeira = pagina.controller.expectOne(urlAtivacao(inativo.id));
    await falhar(primeira, 'rede');
    await desativarComSucesso({ ...inativo, ativo: true }, [{ ...inativo, ativo: false }]);
    pagina.edicao.ativar(inativo);
    const segunda = pagina.controller.expectOne(urlAtivacao(inativo.id));
    expect(chave(segunda)).not.toBe(chave(primeira));
    await concluirAtivacao(segunda, [{ ...inativo, ativo: true }]);
  });

  it('desativar outro modelo não perde a pendência de ativação deste', async () => {
    pagina.edicao.ativar(inativo);
    const primeira = pagina.controller.expectOne(urlAtivacao(inativo.id));
    await falhar(primeira, 'rede');
    await desativarComSucesso(modelo, [modelo, { ...inativo, ativo: true }]);
    pagina.edicao.ativar(inativo);
    const segunda = pagina.controller.expectOne(urlAtivacao(inativo.id));
    expect(chave(segunda)).toBe(chave(primeira));
    await concluirAtivacao(segunda, [{ ...inativo, ativo: true }]);
  });

  it('desativar sem resposta também encerra a pendência de ativação do mesmo modelo', async () => {
    pagina.edicao.ativar(inativo);
    const primeira = pagina.controller.expectOne(urlAtivacao(inativo.id));
    await falhar(primeira, 'rede');
    pagina.edicao.desativar({ ...inativo, ativo: true });
    const desativacao = pagina.controller.expectOne(`${URL}/${inativo.id}`);
    await falhar(desativacao, 'rede');
    pagina.edicao.ativar(inativo);
    const segunda = pagina.controller.expectOne(urlAtivacao(inativo.id));
    expect(chave(segunda)).not.toBe(chave(primeira));
    await concluirAtivacao(segunda, [{ ...inativo, ativo: true }]);
  });

  it('recusa definitiva de desativar preserva a pendência de ativação', async () => {
    pagina.edicao.ativar(inativo);
    const primeira = pagina.controller.expectOne(urlAtivacao(inativo.id));
    await falhar(primeira, 'rede');
    pagina.edicao.desativar({ ...inativo, ativo: true });
    pagina.controller
      .expectOne(`${URL}/${inativo.id}`)
      .flush(problema(422, 'uniplus.teste', 'Recusa'), {
        status: 422,
        statusText: 'Unprocessable Entity',
        headers: PROBLEMA,
      });
    await pagina.propagar();
    await pagina.propagar();
    pagina.edicao.ativar(inativo);
    const segunda = pagina.controller.expectOne(urlAtivacao(inativo.id));
    expect(chave(segunda)).toBe(chave(primeira));
    await concluirAtivacao(segunda, [{ ...inativo, ativo: true }]);
  });

  it('ativação com sucesso não perde a pendência do cadastro', async () => {
    await pagina.preencher();
    pagina.enviar();
    const criacao = pagina.controller.expectOne(URL);
    const chaveCriacao = chave(criacao);
    await falhar(criacao, 'rede');
    pagina.edicao.ativar(inativo);
    const ativacao = pagina.controller.expectOne(urlAtivacao(inativo.id));
    await concluirAtivacao(ativacao, [{ ...inativo, ativo: true }]);
    pagina.enviar();
    const criacao2 = pagina.controller.expectOne(URL);
    expect(chave(criacao2)).toBe(chaveCriacao);
    criacao2.flush('novo-id', { status: 201, statusText: 'Created' });
    await pagina.propagar();
  });

  it('a pessoa repete a ativação sem resposta clicando de novo no botão da linha', async () => {
    const botao = (): HTMLButtonElement =>
      pagina.elemento('[aria-label="Ativar o modelo INATIVO"]');
    botao().click();
    const primeira = pagina.controller.expectOne(urlAtivacao(inativo.id));
    await pagina.propagar();
    await falhar(primeira, 'rede');
    expect(pagina.elemento('[role="status"]').textContent).toContain(
      'Sem resposta do servidor (modelo INATIVO).',
    );
    expect(botao().disabled).toBe(false);
    botao().click();
    const segunda = pagina.controller.expectOne(urlAtivacao(inativo.id));
    expect(chave(segunda)).toBe(chave(primeira));
    await concluirAtivacao(segunda, [{ ...inativo, ativo: true }]);
  });
});
