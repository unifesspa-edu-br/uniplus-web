import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { NotificationService } from '@uniplus/shared-core/notifications';
import type { PresencaNaSessaoDto, SessaoAgendadaDto } from '@uniplus/shared-data/selecao';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  RESUMO,
  URL_DA_BANCA,
  assentar,
  clicar,
  montar,
  recusar,
  responder,
  responderReleitura,
  sessaoPresencial,
  texto,
  type Montagem,
} from './sessoes-da-banca.testing';

const DIALOGO = 'dialog[open]';
const RESUMO_COM_MOTIVO = {
  chamadas: RESUMO.chamadas.map((chamada) => ({
    ...chamada,
    motivosDaFalta: [{ id: 'm1', codigo: 'M1', descricao: 'Motivo de exemplo' }],
  })),
};
const PERMITIDA = { permitida: true };

afterEach(() => {
  TestBed.inject(Router).dispose();
  document.body.replaceChildren();
});

async function abrir(
  sessao: SessaoAgendadaDto = sessaoPresencial({
    registrarPresenca: PERMITIDA,
    registrarFalta: PERMITIDA,
  }),
): Promise<Montagem> {
  const montagem = await montar();
  await responder(montagem, { sessoes: [sessao], resumo: RESUMO_COM_MOTIVO });
  await clicar(montagem.tela, 'Registrar presença');
  return montagem;
}

async function escolher(
  montagem: Montagem,
  indice: number,
  situacao: 'PRESENTE' | 'FALTA',
): Promise<void> {
  const campos = document.querySelectorAll<HTMLInputElement>(
    `${DIALOGO} input[value="${situacao}"]`,
  );
  campos[indice].click();
  await assentar(montagem.tela);
}

async function enviar(montagem: Montagem, nome = 'Registrar presença'): Promise<void> {
  await clicar(montagem.tela, nome, DIALOGO);
}

function pedido(montagem: Montagem) {
  return montagem.http.expectOne((req) => req.url === `${URL_DA_BANCA}/sessoes/s1/presencas`);
}

describe('registro de presença', () => {
  it('mostra o botão apenas quando a sessão traz a ação', async () => {
    const montagem = await montar();
    await responder(montagem, { sessoes: [sessaoPresencial()] });
    expect(texto(montagem.tela)).not.toContain('Registrar presença');
  });

  it('mostra o motivo e não abre quando a ação está indisponível', async () => {
    const montagem = await montar();
    await responder(montagem, {
      sessoes: [
        sessaoPresencial({ registrarPresenca: { permitida: false, motivo: 'Ainda não começou.' } }),
      ],
    });
    await clicar(montagem.tela, 'Registrar presença');
    expect(texto(montagem.tela)).toContain('Ainda não começou.');
    expect(document.querySelector(DIALOGO)).toBeNull();
    expect(
      document
        .querySelector('sel-acoes-da-sessao button:last-of-type')
        ?.getAttribute('aria-disabled'),
    ).toBe('true');
  });

  it('envia apenas quem mudou, com a versão da sessão', async () => {
    const montagem = await abrir();
    await escolher(montagem, 0, 'PRESENTE');
    await enviar(montagem);
    const requisicao = pedido(montagem);
    expect(requisicao.request.body).toEqual({
      registros: [{ participacaoId: 'x1', situacao: 'PRESENTE' }],
    });
    expect(requisicao.request.headers.get('If-Match')).toBe('"1"');
  });

  it('exige motivo para a falta', async () => {
    const montagem = await abrir();
    await escolher(montagem, 0, 'FALTA');
    await enviar(montagem);
    expect(texto(montagem.tela)).toContain('Informe o motivo da falta.');
    montagem.http.expectNone((req) => req.url.endsWith('/presencas'));
  });

  it('mostra a falta indisponível com o motivo informado', async () => {
    await abrir(
      sessaoPresencial({
        registrarPresenca: PERMITIDA,
        registrarFalta: { permitida: false, motivo: 'Ainda não é possível registrar falta.' },
      }),
    );
    const falta = document.querySelector<HTMLInputElement>(`${DIALOGO} input[value="FALTA"]`);
    if (!falta) throw new Error('Campo de falta não encontrado.');
    const idDoMotivo = falta.getAttribute('aria-describedby');
    if (!idDoMotivo) throw new Error('Motivo da indisponibilidade não associado.');
    expect(falta.disabled).toBe(true);
    expect(document.getElementById(idDoMotivo)?.textContent).toContain(
      'Ainda não é possível registrar falta.',
    );
  });

  it('não oferece falta quando a chamada não tem motivos', async () => {
    const montagem = await montar();
    await responder(montagem, {
      sessoes: [sessaoPresencial({ registrarPresenca: PERMITIDA, registrarFalta: PERMITIDA })],
    });
    await clicar(montagem.tela, 'Registrar presença');
    expect(document.querySelector(`${DIALOGO} input[value="FALTA"]`)).toBeNull();
    expect(
      document.querySelector<HTMLInputElement>(`${DIALOGO} input[value="PRESENTE"]`)?.checked,
    ).toBe(false);
  });

  it('explica uma vez quando a chamada não declara motivos de falta', async () => {
    const montagem = await montar();
    await responder(montagem, {
      sessoes: [sessaoPresencial({ registrarPresenca: PERMITIDA, registrarFalta: PERMITIDA })],
    });
    await clicar(montagem.tela, 'Registrar presença');
    const aviso =
      'O edital desta chamada não declara motivos de falta. Por isso, só é possível registrar a presença.';
    const dialogo = document.querySelector(DIALOGO);
    expect(dialogo?.textContent?.replace(/\s+/g, ' ').split(aviso)).toHaveLength(2);
  });

  it('não mostra o aviso quando a chamada declara motivos de falta', async () => {
    await abrir();
    expect(document.querySelector(DIALOGO)?.textContent).not.toContain(
      'O edital desta chamada não declara motivos de falta.',
    );
  });

  it('não mostra o aviso quando a chamada não foi encontrada no resumo', async () => {
    const montagem = await montar();
    await responder(montagem, {
      sessoes: [sessaoPresencial({ registrarPresenca: PERMITIDA, registrarFalta: PERMITIDA })],
      resumo: { chamadas: [] },
    });
    await clicar(montagem.tela, 'Registrar presença');
    expect(document.querySelector(DIALOGO)?.textContent).not.toContain(
      'O edital desta chamada não declara motivos de falta.',
    );
  });

  it('exige justificativa ao corrigir um registro', async () => {
    const sessao = sessaoPresencial({ registrarPresenca: PERMITIDA, registrarFalta: PERMITIDA });
    const participantes = sessao.participantes.map((pessoa, indice) =>
      indice
        ? pessoa
        : {
            ...pessoa,
            presenca: {
              situacao: {
                codigo: 'FALTA' as PresencaNaSessaoDto['situacao']['codigo'],
                rotulo: 'Falta',
              },
              motivo: { id: 'm1', descricao: 'Motivo de exemplo' },
              registradaEm: '2027-02-03T12:00:00Z',
              corrigida: false,
            },
          },
    );
    const montagem = await abrir({ ...sessao, participantes });
    expect(
      document.querySelector<HTMLInputElement>(`${DIALOGO} input[value="FALTA"]`)?.checked,
    ).toBe(true);
    await escolher(montagem, 0, 'PRESENTE');
    await enviar(montagem);
    expect(texto(montagem.tela)).toContain('Informe a justificativa da correção.');
    montagem.http.expectNone((req) => req.url.endsWith('/presencas'));
    const justificativa = document.querySelector<HTMLTextAreaElement>(`${DIALOGO} textarea`);
    if (!justificativa) throw new Error('Campo de justificativa não encontrado.');
    justificativa.value = 'Correção da presença informada.';
    justificativa.dispatchEvent(new Event('input'));
    await assentar(montagem.tela);
    await enviar(montagem);
    expect(pedido(montagem).request.body).toEqual({
      registros: [{ participacaoId: 'x1', situacao: 'PRESENTE' }],
      justificativaDaCorrecao: 'Correção da presença informada.',
    });
  });

  it('associa a recusa da API à justificativa da correção', async () => {
    const sessao = sessaoPresencial({ registrarPresenca: PERMITIDA, registrarFalta: PERMITIDA });
    const participantes = sessao.participantes.map((pessoa, indice) =>
      indice
        ? pessoa
        : {
            ...pessoa,
            presenca: {
              situacao: {
                codigo: 'FALTA' as PresencaNaSessaoDto['situacao']['codigo'],
                rotulo: 'Falta',
              },
              motivo: { id: 'm1', descricao: 'Motivo de exemplo' },
              registradaEm: '2027-02-03T12:00:00Z',
              corrigida: false,
            },
          },
    );
    const montagem = await abrir({ ...sessao, participantes });
    await escolher(montagem, 0, 'PRESENTE');
    const justificativa = document.querySelector<HTMLTextAreaElement>(`${DIALOGO} textarea`);
    if (!justificativa) throw new Error('Campo de justificativa não encontrado.');
    justificativa.value = 'Justificativa informada.';
    justificativa.dispatchEvent(new Event('input'));
    await assentar(montagem.tela);
    await enviar(montagem);
    recusar(pedido(montagem), 422, {
      errors: [
        { field: 'justificativaDaCorrecao', code: 'teste', message: 'Justificativa recusada.' },
      ],
    });
    await assentar(montagem.tela);
    expect(justificativa.value).toBe('Justificativa informada.');
    expect(justificativa.getAttribute('aria-invalid')).toBe('true');
    expect(
      document.getElementById(justificativa.getAttribute('aria-describedby') ?? '')?.textContent,
    ).toContain('Justificativa recusada.');
  });

  it('pede confirmação quando há duas faltas', async () => {
    const montagem = await abrir();
    for (const indice of [0, 1]) {
      await escolher(montagem, indice, 'FALTA');
      const select = document.querySelectorAll<HTMLSelectElement>(`${DIALOGO} select`)[indice];
      select.value = 'm1';
      select.dispatchEvent(new Event('change'));
      await assentar(montagem.tela);
    }
    await enviar(montagem);
    montagem.http.expectNone((req) => req.url.endsWith('/presencas'));
    expect(texto(montagem.tela)).toContain('Há mais de uma falta.');
    await enviar(montagem, 'Confirmar envio');
    expect(pedido(montagem).request.body.registros).toHaveLength(2);
  });

  it('repete o envio sem resposta com a mesma chave', async () => {
    const montagem = await abrir();
    await escolher(montagem, 0, 'PRESENTE');
    await enviar(montagem);
    const primeiro = pedido(montagem);
    const chave = primeiro.request.headers.get('Idempotency-Key');
    primeiro.error(new ProgressEvent('error'));
    await assentar(montagem.tela);
    await enviar(montagem, 'Repetir envio');
    expect(pedido(montagem).request.headers.get('Idempotency-Key')).toBe(chave);
  });

  it('associa a segunda posição enviada à terceira pessoa e mantém as escolhas', async () => {
    const sessao = sessaoPresencial({ registrarPresenca: PERMITIDA, registrarFalta: PERMITIDA });
    const terceira = { ...sessao.participantes[1], participacaoId: 'x3', convocacaoId: 'v3' };
    const montagem = await abrir({ ...sessao, participantes: [...sessao.participantes, terceira] });
    await escolher(montagem, 1, 'PRESENTE');
    await escolher(montagem, 2, 'PRESENTE');
    await enviar(montagem);
    const requisicao = pedido(montagem);
    expect(
      requisicao.request.body.registros.map(
        (item: { participacaoId: string }) => item.participacaoId,
      ),
    ).toEqual(['x2', 'x3']);
    recusar(requisicao, 422, {
      errors: [{ field: 'registros[1].situacao', code: 'teste', message: 'Situação recusada.' }],
    });
    await assentar(montagem.tela);
    const campos = document.querySelectorAll<HTMLInputElement>(
      `${DIALOGO} input[value="PRESENTE"]`,
    );
    expect(campos[1].checked).toBe(true);
    expect(campos[2].checked).toBe(true);
    expect(campos[1].getAttribute('aria-invalid')).toBeNull();
    expect(campos[2].getAttribute('aria-invalid')).toBe('true');
    expect(
      document.getElementById(campos[2].getAttribute('aria-describedby') ?? '')?.textContent,
    ).toContain('Situação recusada.');
  });

  it('mostra a recusa do motivo junto ao campo e mantém o preenchimento', async () => {
    const montagem = await abrir();
    await escolher(montagem, 1, 'FALTA');
    const motivo = document.querySelector<HTMLSelectElement>(`${DIALOGO} select`);
    if (!motivo) throw new Error('Campo de motivo não encontrado.');
    motivo.value = 'm1';
    motivo.dispatchEvent(new Event('change'));
    await assentar(montagem.tela);
    await enviar(montagem);
    recusar(pedido(montagem), 422, {
      errors: [{ field: 'registros[0].motivoId', code: 'teste', message: 'Motivo recusado.' }],
    });
    await assentar(montagem.tela);
    expect(motivo.value).toBe('m1');
    expect(motivo.getAttribute('aria-invalid')).toBe('true');
    expect(
      document.getElementById(motivo.getAttribute('aria-describedby')?.trim() ?? '')?.textContent,
    ).toContain('Motivo recusado.');
  });

  it('mantém a recusa sem campo no resumo', async () => {
    const montagem = await abrir();
    await escolher(montagem, 0, 'PRESENTE');
    await enviar(montagem);
    recusar(pedido(montagem), 422, { errors: [{ code: 'teste', message: 'Recusa geral.' }] });
    await assentar(montagem.tela);
    expect(document.querySelector(`${DIALOGO} [data-recusa-geral]`)?.textContent).toContain(
      'Recusa geral.',
    );
    expect(document.querySelector(`${DIALOGO} fieldset .field__error`)).toBeNull();
  });

  it('associa a recusa ao pedido repetido depois de reabrir o diálogo', async () => {
    const montagem = await abrir();
    await escolher(montagem, 1, 'PRESENTE');
    await enviar(montagem);
    pedido(montagem).error(new ProgressEvent('error'));
    await assentar(montagem.tela);
    await clicar(montagem.tela, 'Cancelar', DIALOGO);
    await clicar(montagem.tela, 'Registrar presença');
    await enviar(montagem, 'Repetir envio');
    recusar(pedido(montagem), 422, {
      errors: [{ field: 'registros[0]', code: 'teste', message: 'Registro recusado.' }],
    });
    await assentar(montagem.tela);
    const pessoas = document.querySelectorAll(`${DIALOGO} fieldset`);
    expect(pessoas[0].textContent).not.toContain('Registro recusado.');
    expect(pessoas[1].textContent).toContain('Registro recusado.');
    await enviar(montagem);
    expect(pessoas[1].textContent).not.toContain('Registro recusado.');
  });

  it('fecha o diálogo, relê a agenda e avisa quando o registro é aceito', async () => {
    const montagem = await abrir();
    const aviso = vi.spyOn(TestBed.inject(NotificationService), 'success');
    await escolher(montagem, 0, 'PRESENTE');
    await enviar(montagem);
    pedido(montagem).flush({ id: 's1', versaoDaSessao: 2 }, { status: 201, statusText: 'Criado' });
    await assentar(montagem.tela);
    expect(document.querySelector(DIALOGO)).toBeNull();
    expect(aviso).toHaveBeenCalledWith('Frequência registrada.');
    await responderReleitura(montagem, { sessoes: [sessaoPresencial({ versaoDaSessao: 2 })] });
  });
});
