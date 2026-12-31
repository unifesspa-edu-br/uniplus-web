import { EtapaDaVersao, ResultadoDaLiberacao } from '@uniplus/shared-data/autorizacao';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { IDEMPOTENCY_KEY_TOKEN } from '@uniplus/shared-core/idempotency';
import { ok, recusa, recusaPeloInterceptor, TIPO_DE_ESCOPO } from '../testes';
import {
  ID,
  abrirReclassificacao,
  api,
  botao,
  caixaDe,
  concessao,
  leituras,
  notificacoes,
  presente,
  reclassificacao,
  type PaginaDaReclassificacao,
} from './reclassificacao.testing';

const DECISAO = {
  loteId: 'lote-1',
  decididas: ['c1'],
  liberadas: ['c1'],
  paraOutraPessoa: [],
  puladasPorEscopo: [],
};

/** A recusa 422 da API com uma causa que aponta o campo dado. */
const recusaDoCampo = (field: string, message: string) => ({
  ...recusa('uniplus.validacao', 422),
  problem: {
    type: 'x',
    title: 'Dados inválidos',
    status: 422,
    code: 'uniplus.validacao',
    traceId: '',
    errors: [{ field, code: 'uniplus.validacao.obrigatorio', message }],
  },
});

describe('decisão da reclassificação', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    TestBed.resetTestingModule();
  });

  const marcarBetina = async (pagina: PaginaDaReclassificacao): Promise<void> => {
    presente(caixaDe(pagina.host, 'Betina Teste')).click();
    await pagina.assentar();
  };
  const motivo = (host: HTMLElement): HTMLTextAreaElement =>
    presente(host.querySelector<HTMLTextAreaElement>('cfg-motivo-dialog textarea'));
  const alertaDaAcao = (host: HTMLElement): HTMLElement | null =>
    host.querySelector<HTMLElement>('cfg-decisao-da-reclassificacao [role="alert"]');

  it('libera a concessão marcada, com chave, avisa e relê a reclassificação', async () => {
    api.decidir.mockReturnValue(of(ok(DECISAO)));
    const pagina = await abrirReclassificacao();
    await marcarBetina(pagina);

    presente(botao(pagina.host, 'Liberar as concessões')).click();
    await pagina.assentar();

    expect(api.decidir).toHaveBeenCalledWith(
      ID,
      {
        etapa: EtapaDaVersao.GESTAO_DE_ACESSOS,
        resultado: ResultadoDaLiberacao.LIBERADA,
        concessoes: ['c1'],
        todas: false,
      },
      expect.anything(),
    );
    expect(api.decidir.mock.calls[0]?.[2].get(IDEMPOTENCY_KEY_TOKEN)).toBeTruthy();
    expect(notificacoes.success).toHaveBeenCalledWith('Decisão registrada');
    expect(leituras).toHaveBeenCalledTimes(2);
    expect(pagina.host.textContent).toContain(
      'Decisão registrada. Concessões decididas: 1. Liberadas: 1.',
    );
  });

  /**
   * O grupo que escolhe as concessões: inválido, com o foco, ligado ao alerta que anuncia o erro e
   * com o texto esperado.
   */
  const conferirErroDasConcessoes = (host: HTMLElement, texto: string): void => {
    const grupo = presente(
      host.querySelector<HTMLElement>('fieldset[aria-describedby="cfg-decisao-concessoes-erro"]'),
    );
    const alerta = presente(host.querySelector<HTMLElement>('#cfg-decisao-concessoes-erro'));
    expect(grupo.getAttribute('aria-invalid')).toBe('true');
    expect(grupo.getAttribute('tabindex')).toBe('-1');
    expect(document.activeElement).toBe(grupo);
    expect(alerta.getAttribute('role')).toBe('alert');
    expect(alerta.textContent?.trim()).toBe(texto);
  };

  it('sem concessão marcada, não chama a API e mostra a mensagem no campo das concessões', async () => {
    const pagina = await abrirReclassificacao();

    presente(botao(pagina.host, 'Liberar as concessões')).click();
    await pagina.assentar();

    expect(api.decidir).not.toHaveBeenCalled();
    conferirErroDasConcessoes(
      pagina.host,
      'Marque ao menos uma concessão ou escolha decidir todas as pendentes da etapa.',
    );
  });

  it('mostra no campo das concessões a recusa 422 da API para o campo concessoes', async () => {
    api.decidir.mockReturnValue(of(recusaDoCampo('concessoes', 'Informe as concessões.')));
    const pagina = await abrirReclassificacao();
    await marcarBetina(pagina);

    presente(botao(pagina.host, 'Liberar as concessões')).click();
    await pagina.assentar();

    conferirErroDasConcessoes(pagina.host, 'Informe as concessões.');
  });

  it('decide todas as pendentes da etapa e lista as que ficaram para outra pessoa ou foram puladas por escopo', async () => {
    api.decidir.mockReturnValue(
      of(
        ok({
          loteId: 'lote-2',
          decididas: ['c1'],
          liberadas: ['c1'],
          paraOutraPessoa: ['c2'],
          puladasPorEscopo: ['c3'],
        }),
      ),
    );
    const pagina = await abrirReclassificacao();
    const todas = [
      ...pagina.host.querySelectorAll<HTMLInputElement>('input[name="cfg-decisao-alcance"]'),
    ][1];
    presente(todas).click();
    await pagina.assentar();

    presente(botao(pagina.host, 'Liberar as concessões')).click();
    await pagina.assentar();

    expect(api.decidir.mock.calls[0]?.[1]).toEqual({
      etapa: EtapaDaVersao.GESTAO_DE_ACESSOS,
      resultado: ResultadoDaLiberacao.LIBERADA,
      todas: true,
    });
    expect(pagina.host.textContent).toContain('Ficaram para outra pessoa decidir');
    expect(pagina.host.textContent).toContain('Diogo Teste');
    expect(pagina.host.textContent).toContain('Puladas porque o escopo não comporta a liberação');
    expect(pagina.host.textContent).toContain('Paulo Teste');
  });

  it('distingue as puladas homônimas pelo escopo e pela versão, que o contrato traz', async () => {
    api.decidir.mockReturnValue(of(ok({ ...DECISAO, puladasPorEscopo: ['c5', 'c6'] })));
    const rec = reclassificacao({
      concessoes: [
        concessao(),
        concessao({
          concessaoId: 'c5',
          beneficiarioNome: 'Paulo Teste',
          unidadeId: null,
          escopoTipo: TIPO_DE_ESCOPO.INSTITUICAO,
          versao: 1,
        }),
        concessao({
          concessaoId: 'c6',
          beneficiarioNome: 'Paulo Teste',
          unidadeId: null,
          escopoTipo: TIPO_DE_ESCOPO.INSTITUICAO,
          versao: 2,
        }),
      ],
    });
    const pagina = await abrirReclassificacao(ok(rec));
    await marcarBetina(pagina);

    presente(botao(pagina.host, 'Liberar as concessões')).click();
    await pagina.assentar();

    const itens = [...pagina.host.querySelectorAll('cfg-decisao-da-reclassificacao ul li')].map(
      (li) => li.textContent?.trim(),
    );
    expect(itens).toEqual([
      'Paulo Teste — Instituição, versão 1',
      'Paulo Teste — Instituição, versão 2',
    ]);
  });

  it('diz que a concessão não está mais na lista e oferece recarregar, sem inventar nome', async () => {
    api.decidir.mockReturnValue(of(ok({ ...DECISAO, puladasPorEscopo: ['c-sumiu'] })));
    const pagina = await abrirReclassificacao();
    await marcarBetina(pagina);
    presente(botao(pagina.host, 'Liberar as concessões')).click();
    await pagina.assentar();
    leituras.mockClear();

    expect(pagina.host.textContent).toContain(
      'Uma concessão do resultado não está mais na lista lida.',
    );
    expect(pagina.host.textContent).not.toContain('Pessoa sem nome informado');
    presente(botao(pagina.host, 'Recarregar a lista')).click();
    await pagina.assentar();

    expect(leituras).toHaveBeenCalledTimes(1);
  });

  it('manter suspensa pede o motivo, não envia sem ele e marca o campo', async () => {
    const pagina = await abrirReclassificacao();
    await marcarBetina(pagina);

    presente(botao(pagina.host, 'Manter suspensas')).click();
    await pagina.assentar();
    presente(
      botao(presente(pagina.host.querySelector('cfg-motivo-dialog')), 'Manter suspensas'),
    ).click();
    await pagina.assentar();

    expect(api.decidir).not.toHaveBeenCalled();
    expect(motivo(pagina.host).getAttribute('aria-invalid')).toBe('true');
  });

  it('manter suspensa envia o motivo aparado', async () => {
    api.decidir.mockReturnValue(of(ok({ ...DECISAO, liberadas: [] })));
    const pagina = await abrirReclassificacao();
    await marcarBetina(pagina);
    presente(botao(pagina.host, 'Manter suspensas')).click();
    await pagina.assentar();
    const campo = motivo(pagina.host);
    campo.value = '  Aguarda esclarecimento do documento.  ';
    campo.dispatchEvent(new Event('input'));
    await pagina.assentar();

    presente(
      botao(presente(pagina.host.querySelector('cfg-motivo-dialog')), 'Manter suspensas'),
    ).click();
    await pagina.assentar();

    expect(api.decidir.mock.calls[0]?.[1]).toMatchObject({
      resultado: ResultadoDaLiberacao.MANTIDA,
      motivo: 'Aguarda esclarecimento do documento.',
    });
  });

  it('o motivo recusado pela API fica no campo do diálogo, ligado ao alerta com a mensagem', async () => {
    api.decidir.mockReturnValue(of(recusaDoCampo('Motivo', 'Motivo inválido.')));
    const pagina = await abrirReclassificacao();
    await marcarBetina(pagina);
    presente(botao(pagina.host, 'Manter suspensas')).click();
    await pagina.assentar();
    const campo = motivo(pagina.host);
    campo.value = 'Motivo longo.';
    campo.dispatchEvent(new Event('input'));
    await pagina.assentar();

    presente(
      botao(presente(pagina.host.querySelector('cfg-motivo-dialog')), 'Manter suspensas'),
    ).click();
    await pagina.assentar();

    const descricao = campo.getAttribute('aria-describedby') ?? '';
    const alerta = presente(
      pagina.host.querySelector<HTMLElement>('cfg-motivo-dialog [role="alert"]'),
    );
    expect(campo.getAttribute('aria-invalid')).toBe('true');
    expect(descricao.split(' ')).toContain(alerta.id);
    expect(alerta.textContent).toContain('Motivo inválido.');
    expect(document.activeElement).toBe(campo);
  });

  it('documento não lido mostra a orientação junto à ação e leva o foco à leitura das versões', async () => {
    api.decidir.mockReturnValue(
      of(
        recusa(
          'uniplus.autorizacao.reclassificacao.documento_nao_lido',
          422,
          'O documento instituidor ainda não foi lido.',
        ),
      ),
    );
    const pagina = await abrirReclassificacao();
    await marcarBetina(pagina);

    presente(botao(pagina.host, 'Liberar as concessões')).click();
    await pagina.assentar();

    expect(alertaDaAcao(pagina.host)?.textContent).toContain(
      'O documento instituidor ainda não foi lido.',
    );
    expect(document.activeElement?.id).toBe('cfg-versoes-em-uso');
  });

  it('reclassificação superada pede a recarga e tira os botões de decidir', async () => {
    api.decidir.mockReturnValue(of(recusa('uniplus.autorizacao.reclassificacao.superada', 409)));
    const pagina = await abrirReclassificacao();
    await marcarBetina(pagina);

    presente(botao(pagina.host, 'Liberar as concessões')).click();
    await pagina.assentar();

    expect(pagina.host.textContent).toContain(
      'Esta reclassificação foi substituída por outra mais recente.',
    );
    expect(botao(pagina.host, 'Liberar as concessões')).toBeUndefined();
    leituras.mockClear();
    presente(botao(pagina.host, 'Recarregar')).click();
    await pagina.assentar();
    expect(leituras).toHaveBeenCalledTimes(1);
  });

  it('reclassificação que a leitura já traz como substituída não oferece decidir', async () => {
    const { host } = await abrirReclassificacao(ok(reclassificacao({ vigente: false })));

    expect(host.textContent).toContain('Reclassificação substituída');
    expect(botao(host, 'Liberar as concessões')).toBeUndefined();
    expect(host.querySelectorAll('input[type="checkbox"]')).toHaveLength(0);
  });

  it.each([
    ['etapa_ja_decidida', 'A etapa já foi decidida para uma das concessões.'],
    ['mesmo_decisor_nas_duas_etapas', 'Você já decidiu a outra etapa desta reclassificação.'],
    ['sem_permissao_na_etapa', 'Falta a permissão da etapa para esta decisão.'],
    ['decisor_e_beneficiario', 'Ninguém decide a própria concessão.'],
  ])('a recusa %s tem o texto da reclassificação junto à ação', async (codigo, texto) => {
    api.decidir.mockReturnValue(
      of(recusa(`uniplus.autorizacao.reclassificacao.${codigo}`, 422, texto)),
    );
    const pagina = await abrirReclassificacao();
    await marcarBetina(pagina);

    presente(botao(pagina.host, 'Liberar as concessões')).click();
    await pagina.assentar();

    expect(alertaDaAcao(pagina.host)?.textContent).toContain(texto);
  });

  /** Libera a concessão de Betina Teste com a API respondendo o catálogo desatualizado. */
  const liberarComCatalogoDesatualizado = async (): Promise<PaginaDaReclassificacao> => {
    const codigo = 'uniplus.autorizacao.catalogo.desatualizado';
    api.decidir.mockReturnValue(of(recusaPeloInterceptor(codigo, 503, 'Sistema em atualização')));
    const pagina = await abrirReclassificacao();
    await marcarBetina(pagina);
    presente(botao(pagina.host, 'Liberar as concessões')).click();
    await pagina.assentar();
    return pagina;
  };

  it('o catálogo desatualizado mantém a mensagem da falha de servidor', async () => {
    const pagina = await liberarComCatalogoDesatualizado();

    const texto = alertaDaAcao(pagina.host)?.textContent ?? '';
    expect(texto).toContain('Sistema em atualização');
    expect(texto.split('Sistema em atualização').length - 1).toBe(1);
    expect(texto).not.toContain('undefined');
    expect(presente(botao(pagina.host, 'Liberar as concessões')).disabled).toBe(false);
  });

  it.each([
    ['sem resposta', 'uniplus.client.network_error', 0, 'Sem resposta do servidor'],
    ['com recusa da API', 'x', 422, 'Não foi possível registrar a decisão'],
  ])('%s ao liberar, o título do aviso diz o que se sabe', async (_caso, code, status, titulo) => {
    api.decidir.mockReturnValue(of(recusa(code, status)));
    const pagina = await abrirReclassificacao();
    await marcarBetina(pagina);

    presente(botao(pagina.host, 'Liberar as concessões')).click();
    await pagina.assentar();

    expect(alertaDaAcao(pagina.host)?.querySelector('.alert__title')?.textContent?.trim()).toBe(
      titulo,
    );
  });
});
