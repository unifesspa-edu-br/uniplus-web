import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  AVISO,
  botao,
  COM_MOMENTO,
  configurarPagina,
  DETALHE,
  elemento,
  FALHA_DO_SERVIDOR,
  gravar,
  gravarAteOPreenchimento,
  irPara,
  MOMENTO,
  montar,
  pedido,
  PREENCHIMENTO_URL,
  processo,
  revisao,
  SEM_CONTEUDO,
  SEM_MOMENTO,
} from './processo-seletivo.page.gravacao-das-vagas.testing';
import type { SinalDeRequisicoes } from './sinal-de-requisicoes.testing';

describe('Aviso da regra do momento na Revisão, depois de gravar as vagas', () => {
  let requisicoes: SinalDeRequisicoes;

  beforeEach(async () => {
    requisicoes = await configurarPagina();
  });

  it('não mostra o aviso depois de gravar com a regra no passo Vagas', async () => {
    const m = montar(requisicoes, SEM_MOMENTO);
    expect(revisao(m)).toContain(AVISO);
    m.escolha.escolher('momento', MOMENTO);

    const corpo = await gravar(m, COM_MOMENTO);

    expect(corpo).toMatchObject({ regraDoMomentoDoRemanejamento: MOMENTO });
    expect(revisao(m)).not.toContain(AVISO);
  });

  it('mostra o aviso, na região antes vazia, depois de gravar pela primeira vez sem a regra', async () => {
    const m = montar(requisicoes, null);
    irPara(m, 'Revisão e publicação');
    const regiao = elemento(m, 'sel-step-revisao p[role="status"]:not([class])');
    expect(regiao.textContent?.trim()).toBe('');

    const corpo = await gravar(m, SEM_MOMENTO);

    expect(corpo).not.toHaveProperty('regraDoMomentoDoRemanejamento');
    expect(revisao(m)).toContain(AVISO);
    expect(regiao.textContent).toContain(AVISO);
  });

  it('mantém o aviso quando o preenchimento é recusado', async () => {
    const m = montar(requisicoes, SEM_MOMENTO);
    m.escolha.escolher('momento', MOMENTO);
    const { preenchimento, concluir } = await gravarAteOPreenchimento(m);

    preenchimento.flush(
      { type: 'about:blank', title: 'Recusa', status: 422, code: 'recusa', traceId: 't' },
      { status: 422, statusText: 'Unprocessable Entity' },
    );
    await concluir();

    expect(revisao(m)).toContain(AVISO);
  });

  it('não mostra o aviso depois de gravação aceita cuja releitura falhou', async () => {
    const m = montar(requisicoes, SEM_MOMENTO);
    m.escolha.escolher('momento', MOMENTO);
    const { preenchimento, concluir } = await gravarAteOPreenchimento(m);

    preenchimento.flush(null, SEM_CONTEUDO);
    (await pedido(m, DETALHE)).flush(null, FALHA_DO_SERVIDOR);
    await concluir();

    expect(revisao(m)).not.toContain(AVISO);
  });

  it('não mostra o aviso depois da repetição aceita da gravação do preenchimento', async () => {
    const m = montar(requisicoes, SEM_MOMENTO);
    m.escolha.escolher('momento', MOMENTO);
    const { preenchimento, concluir } = await gravarAteOPreenchimento(m);
    preenchimento.error(new ProgressEvent('error'));
    await concluir();
    m.fixture.detectChanges();
    expect(botao(m).textContent).toContain('Repetir a gravação');

    botao(m).click();
    (await pedido(m, PREENCHIMENTO_URL)).flush(null, SEM_CONTEUDO);
    (await pedido(m, DETALHE)).flush(processo(COM_MOMENTO));
    await vi.waitFor(() => expect(m.store.releituraPendente()).toBe(false));
    await vi.waitFor(() => expect(m.store.salvando()).toBe(false));

    expect(revisao(m)).not.toContain(AVISO);
  });

  it('conserva o padrão em tela depois de gravar, sem oferta que o siga', async () => {
    const m = montar(requisicoes, SEM_MOMENTO);
    const proprias = m.store.draft().vagas.ofertas.map((oferta) => ({ ...oferta, propria: true }));
    m.store.patchObjectSection('vagas', { ofertas: proprias });
    const padrao = m.estado.padrao();
    m.store.patchObjectSection('vagas', {
      ofertas: proprias.map((oferta) => ({ ...oferta, pr: '0,6' })),
    });

    await gravar(m, SEM_MOMENTO);

    expect(padrao.pr).toBe('0,5');
    expect(m.estado.padrao()).toEqual(padrao);
  });
});
