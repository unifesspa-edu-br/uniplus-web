import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import type { SessaoAgendadaDto } from '@uniplus/shared-data/selecao';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  ACOES,
  URL_DA_BANCA,
  assentar,
  clicar,
  marcar,
  montar,
  preencher,
  recusar,
  responder,
  sessaoPorVideo,
  sessaoPresencial,
  texto,
  type Montagem,
} from './sessoes-da-banca.testing';

const DIALOGO = 'dialog[open]';
const MOTIVO = 'Esta sessão não pode mais ser alterada.';

afterEach(() => {
  vi.restoreAllMocks();
  TestBed.inject(Router).dispose();
  document.body.replaceChildren();
});

async function comSessoes(...sessoes: SessaoAgendadaDto[]): Promise<Montagem> {
  const montagem = await montar();
  await responder(montagem, { sessoes });
  return montagem;
}

async function abrirAlteracao(sessao: SessaoAgendadaDto): Promise<Montagem> {
  const montagem = await comSessoes(sessao);
  await clicar(montagem.tela, 'Alterar');
  return montagem;
}

async function salvar(montagem: Montagem): Promise<void> {
  await clicar(montagem.tela, 'Salvar alteração', DIALOGO);
}

function pedidoDe(montagem: Montagem, caminho: string) {
  return montagem.http.expectOne((req) => req.url === `${URL_DA_BANCA}/${caminho}`);
}

describe('agenda das sessões: alterar', () => {
  it('devolve o período que não mudou como veio e o local, com a versão no If-Match', async () => {
    const montagem = await abrirAlteracao(sessaoPresencial({ versaoDaSessao: 5, acoes: ACOES }));
    preencher(montagem.tela, 'Local', 'Sala 3');
    await salvar(montagem);

    const { request } = pedidoDe(montagem, 'sessoes/s1/alteracoes');

    expect(request.headers.get('If-Match')).toBe('"5"');
    expect(request.body).toEqual({
      inicio: '2027-02-03T12:00:00+00:00',
      termino: '2027-02-03T12:30:00+00:00',
      local: 'Sala 3',
    });
  });

  it('o link em branco é omitido, para manter o atual', async () => {
    const montagem = await abrirAlteracao(sessaoPorVideo({ acoes: ACOES }));
    preencher(montagem.tela, 'Link da discussão', 'https://sala.exemplo.invalid/d');
    await salvar(montagem);

    const { body } = pedidoDe(montagem, 'sessoes/s2/alteracoes').request;

    expect(Object.keys(body as object).sort()).toEqual(['inicio', 'linkDaDiscussao', 'termino']);
  });

  it('o que a API não permite mudar aparece só para leitura, com o motivo', async () => {
    const acoes = {
      ...ACOES,
      alterarDados: { permitida: false, motivo: MOTIVO } as { permitida: boolean },
      alterarLinkDaEntrevista: { permitida: false, motivo: MOTIVO } as { permitida: boolean },
    };

    await abrirAlteracao(sessaoPorVideo({ acoes }));

    const dialogo = document.querySelector(DIALOGO);
    expect(dialogo?.querySelector('input[type="datetime-local"]')).toBeNull();
    expect(dialogo?.querySelectorAll('input[type="url"]')).toHaveLength(1);
    expect(dialogo?.textContent).toContain(MOTIVO);
  });

  it('com a versão vencida, fecha, avisa e relê', async () => {
    const montagem = await abrirAlteracao(sessaoPresencial({ acoes: ACOES }));
    await salvar(montagem);

    recusar(pedidoDe(montagem, 'sessoes/s1/alteracoes'), 412);
    await assentar(montagem.tela);

    expect(texto(montagem.tela)).toContain('Outra pessoa mudou a sessão');
    expect(document.querySelector(DIALOGO)).toBeNull();
    pedidoDe(montagem, 'sessoes');
  });
});

describe('agenda das sessões: passar de sessão', () => {
  const origem = sessaoPresencial({ acoes: ACOES });
  const destino = sessaoPresencial({ id: 's3', participantes: [], acoes: ACOES });

  it('inclui no destino quem saiu da origem, citando a participação que deixa', async () => {
    const montagem = await comSessoes(origem, destino);
    await marcar(montagem.tela, '20270000123');
    const botoes = document.querySelectorAll<HTMLButtonElement>('sel-acoes-da-sessao button');
    botoes[3].click();
    await assentar(montagem.tela);
    expect(texto(montagem.tela)).toContain('(deixa a sessão em que está)');

    await clicar(montagem.tela, 'Incluir', DIALOGO);

    expect(pedidoDe(montagem, 'sessoes/s3/participantes').request.body).toEqual({
      participantes: [{ convocacaoId: 'v1', participacaoAnteriorId: 'x1' }],
    });
  });

  it('não oferece marcar quem não pode sair, e diz o motivo da API', async () => {
    const passarParticipantes = { permitida: false, motivo: MOTIVO } as { permitida: boolean };
    const montagem = await comSessoes(
      sessaoPresencial({ acoes: { ...ACOES, passarParticipantes } }),
    );

    const caixas = document.querySelectorAll<HTMLInputElement>('sel-participantes-da-sessao input');
    expect([...caixas].map((caixa) => caixa.disabled)).toEqual([true, true]);
    expect(texto(montagem.tela)).toContain(MOTIVO);
  });

  it('na videoconferência não oferece passar a pessoa para outra sessão', async () => {
    await comSessoes(sessaoPorVideo({ acoes: ACOES }));

    expect(document.querySelector('sel-participantes-da-sessao input')).toBeNull();
    expect(document.querySelector('sel-acoes-da-sessao button')?.textContent).toContain('Alterar');
  });
});
