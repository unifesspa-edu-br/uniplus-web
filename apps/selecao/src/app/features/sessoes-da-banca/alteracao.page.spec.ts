import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import type { SessaoAgendadaDto } from '@uniplus/shared-data/selecao';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  ACOES,
  acoesDaSessao,
  URL_DA_BANCA,
  assentar,
  celulas,
  clicar,
  marcar,
  montar,
  preencher,
  recusar,
  responder,
  responderReleitura,
  sessaoPorVideo,
  sessaoPresencial,
  texto,
  type Montagem,
} from './sessoes-da-banca.testing';

const DIALOGO = 'dialog[open]';
const MOTIVO = 'Esta sessão não pode mais ser alterada.';
const ACOES_COM_MOTIVO = acoesDaSessao({
  alterarHorario: { permitida: true, exigeMotivoDaRemarcacao: true },
});

function campoDoMotivo(): HTMLTextAreaElement {
  const campo = document.querySelector<HTMLTextAreaElement>(`${DIALOGO} textarea`);
  if (!campo) throw new Error('Não há campo para o motivo da remarcação.');
  return campo;
}

function informarMotivo(valor: string): void {
  const campo = campoDoMotivo();
  campo.value = valor;
  campo.dispatchEvent(new Event('input'));
}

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

async function mudarHorario(montagem: Montagem): Promise<void> {
  preencher(montagem.tela, 'Início', '2027-02-03T09:10');
  await assentar(montagem.tela);
}

function pedidoDe(montagem: Montagem, caminho: string) {
  return montagem.http.expectOne((req) => req.url === `${URL_DA_BANCA}/${caminho}`);
}

function indisponivel(caixa: HTMLInputElement): boolean {
  return caixa.getAttribute('aria-disabled') === 'true';
}

describe('agenda das sessões: alterar', () => {
  it('reabre com os dados e a versão atuais após recusa 412', async () => {
    const montagem = await abrirAlteracao(sessaoPresencial({ acoes: ACOES_COM_MOTIVO }));
    await mudarHorario(montagem);
    informarMotivo('Alteração necessária.');
    await salvar(montagem);
    recusar(pedidoDe(montagem, 'sessoes/s1/alteracoes'), 412);
    await assentar(montagem.tela);
    await responderReleitura(montagem, {
      sessoes: [
        sessaoPresencial({ versaoDaSessao: 2, local: 'Sala atual', acoes: ACOES_COM_MOTIVO }),
      ],
    });
    await clicar(montagem.tela, 'Alterar');
    expect(document.querySelector(`${DIALOGO} ui-recusa-no-dialogo`)?.textContent).not.toContain(
      'Recusa do teste',
    );
    await mudarHorario(montagem);
    expect(campoDoMotivo().value).toBe('');
    informarMotivo('Novo motivo.');
    await salvar(montagem);
    const pedido = pedidoDe(montagem, 'sessoes/s1/alteracoes').request;
    expect(pedido.headers.get('If-Match')).toBe('"2"');
    expect(pedido.body).toMatchObject({ local: 'Sala atual', motivoDaRemarcacao: 'Novo motivo.' });
  });

  it('exige o motivo e envia o texto informado', async () => {
    const montagem = await abrirAlteracao(sessaoPresencial({ acoes: ACOES_COM_MOTIVO }));
    await mudarHorario(montagem);
    const campo = campoDoMotivo();
    expect(campo.required).toBe(true);
    expect(campo.maxLength).toBe(500);
    expect(document.querySelector(`label[for="${campo.id}"]`)?.textContent).toContain(
      'Motivo da remarcação',
    );
    informarMotivo('Alteração necessária.');
    await salvar(montagem);
    expect(pedidoDe(montagem, 'sessoes/s1/alteracoes').request.body).toEqual({
      inicio: '2027-02-03T09:10:00-03:00',
      termino: '2027-02-03T12:30:00+00:00',
      local: 'Sala 12 do bloco de teste',
      motivoDaRemarcacao: 'Alteração necessária.',
    });
  });

  it('não mostra nem envia o motivo quando não é exigido', async () => {
    const montagem = await abrirAlteracao(sessaoPresencial({ acoes: ACOES }));
    expect(document.querySelector(`${DIALOGO} textarea`)).toBeNull();
    await salvar(montagem);
    expect(pedidoDe(montagem, 'sessoes/s1/alteracoes').request.body).not.toHaveProperty(
      'motivoDaRemarcacao',
    );
  });

  it('mostra o motivo ao mudar o horário e guarda o texto ao voltar', async () => {
    const montagem = await abrirAlteracao(sessaoPresencial({ acoes: ACOES_COM_MOTIVO }));
    expect(document.querySelector(`${DIALOGO} textarea`)).toBeNull();
    await mudarHorario(montagem);
    informarMotivo('Alteração necessária.');
    preencher(montagem.tela, 'Início', '2027-02-03T09:00');
    await assentar(montagem.tela);
    expect(document.querySelector(`${DIALOGO} textarea`)).toBeNull();
    await mudarHorario(montagem);
    expect(campoDoMotivo().value).toBe('Alteração necessária.');
  });

  it('não envia o motivo guardado quando só o local muda', async () => {
    const montagem = await abrirAlteracao(sessaoPresencial({ acoes: ACOES_COM_MOTIVO }));
    await mudarHorario(montagem);
    informarMotivo('Alteração necessária.');
    preencher(montagem.tela, 'Início', '2027-02-03T09:00');
    preencher(montagem.tela, 'Local', 'Sala 3');
    await assentar(montagem.tela);
    await salvar(montagem);
    expect(pedidoDe(montagem, 'sessoes/s1/alteracoes').request.body).not.toHaveProperty(
      'motivoDaRemarcacao',
    );
  });

  it('mantém o horário em consulta e permite alterar o local', async () => {
    const acoes = acoesDaSessao({
      alterarHorario: { permitida: false, motivo: MOTIVO, exigeMotivoDaRemarcacao: false },
    });
    const montagem = await abrirAlteracao(sessaoPresencial({ acoes }));
    const horarios = document.querySelectorAll(`${DIALOGO} ui-valor-em-consulta`);
    expect(horarios).toHaveLength(2);
    for (const horario of horarios) {
      expect(
        document.getElementById(horario.getAttribute('aria-describedby') ?? '')?.textContent,
      ).toContain(MOTIVO);
    }
    preencher(montagem.tela, 'Local', 'Sala 3');
    await salvar(montagem);
    expect(pedidoDe(montagem, 'sessoes/s1/alteracoes').request.body.local).toBe('Sala 3');
  });

  it('indisponibiliza a alteração de videoconferência quando o horário está bloqueado', async () => {
    const acoes = acoesDaSessao({
      alterarHorario: { permitida: false, motivo: MOTIVO, exigeMotivoDaRemarcacao: false },
    });
    await abrirAlteracao(sessaoPorVideo({ acoes }));
    const botao = document.querySelector('sel-acoes-da-sessao button');
    expect(botao?.getAttribute('aria-disabled')).toBe('true');
    expect(
      document.getElementById(botao?.getAttribute('aria-describedby') ?? '')?.textContent,
    ).toContain(MOTIVO);
    expect(document.querySelector(DIALOGO)).toBeNull();
  });

  it('não envia motivo vazio e associa o erro ao campo', async () => {
    const montagem = await abrirAlteracao(sessaoPresencial({ acoes: ACOES_COM_MOTIVO }));
    await mudarHorario(montagem);
    informarMotivo('   ');
    await salvar(montagem);
    montagem.http.expectNone(`${URL_DA_BANCA}/sessoes/s1/alteracoes`);
    const campo = campoDoMotivo();
    expect(campo.getAttribute('aria-invalid')).toBe('true');
    expect(
      document.getElementById(campo.getAttribute('aria-describedby') ?? '')?.textContent,
    ).toContain('Informe o motivo');
  });

  it('mantém o motivo ao reabrir a mesma alteração antes de enviar', async () => {
    const montagem = await abrirAlteracao(sessaoPresencial({ acoes: ACOES_COM_MOTIVO }));
    await mudarHorario(montagem);
    informarMotivo('Alteração necessária.');
    await clicar(montagem.tela, 'Cancelar', DIALOGO);
    await clicar(montagem.tela, 'Alterar');
    expect(campoDoMotivo().value).toBe('Alteração necessária.');
  });

  it.each(['codigo', 'campo'])(
    'mostra a recusa por %s junto ao campo e mantém o texto',
    async (tipo) => {
      const montagem = await abrirAlteracao(sessaoPresencial({ acoes: ACOES_COM_MOTIVO }));
      await mudarHorario(montagem);
      informarMotivo('Alteração necessária.');
      await salvar(montagem);
      const codigo = 'uniplus.selecao.sessao_da_banca.motivo_da_remarcacao_invalido';
      recusar(
        pedidoDe(montagem, 'sessoes/s1/alteracoes'),
        422,
        tipo === 'codigo'
          ? { code: codigo, detail: 'Motivo recusado.' }
          : {
              errors: [{ field: 'motivoDaRemarcacao', code: codigo, message: 'Motivo recusado.' }],
            },
      );
      await assentar(montagem.tela);
      const campo = campoDoMotivo();
      expect(campo.value).toBe('Alteração necessária.');
      expect(campo.getAttribute('aria-invalid')).toBe('true');
      expect(
        document.getElementById(campo.getAttribute('aria-describedby') ?? '')?.textContent,
      ).toContain('Motivo recusado.');
      expect(document.querySelector(`${DIALOGO} [role="alert"]`)?.textContent).toContain(
        'Motivo recusado.',
      );
      await clicar(montagem.tela, 'Cancelar', DIALOGO);
      await clicar(montagem.tela, 'Alterar');
      expect(campoDoMotivo().value).toBe('Alteração necessária.');
    },
  );

  it('repete o mesmo corpo após envio sem resposta e reabertura', async () => {
    const montagem = await abrirAlteracao(sessaoPresencial({ acoes: ACOES_COM_MOTIVO }));
    await mudarHorario(montagem);
    informarMotivo('Alteração necessária.');
    await salvar(montagem);
    const primeiro = pedidoDe(montagem, 'sessoes/s1/alteracoes');
    const corpo = primeiro.request.body;
    expect(corpo.motivoDaRemarcacao).toBe('Alteração necessária.');
    const chave = primeiro.request.headers.get('Idempotency-Key');
    primeiro.error(new ProgressEvent('error'));
    await assentar(montagem.tela);
    await clicar(montagem.tela, 'Cancelar', DIALOGO);
    await clicar(montagem.tela, 'Alterar');
    expect(campoDoMotivo().value).toBe('Alteração necessária.');
    await clicar(montagem.tela, 'Repetir envio', DIALOGO);
    const repetido = pedidoDe(montagem, 'sessoes/s1/alteracoes').request;
    expect(repetido.body).toEqual(corpo);
    expect(repetido.headers.get('Idempotency-Key')).toBe(chave);
  });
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

  it('na videoconferência envia só o período, sem pedir link', async () => {
    const montagem = await abrirAlteracao(sessaoPorVideo({ acoes: ACOES }));

    expect(document.querySelector(`${DIALOGO} input[type="url"]`)).toBeNull();
    await salvar(montagem);

    expect(pedidoDe(montagem, 'sessoes/s2/alteracoes').request.body).toEqual({
      inicio: '2027-02-04T12:00:00+00:00',
      termino: '2027-02-04T12:30:00+00:00',
      local: null,
    });
  });

  it('remarca a videoconferência marcada pelo sistema e mostra a sala informada', async () => {
    const sessao = sessaoPorVideo({ marcadaPeloSistema: true, acoes: ACOES });
    const montagem = await abrirAlteracao(sessao);
    preencher(montagem.tela, 'Início', '2027-02-04T09:10');
    await assentar(montagem.tela);
    await salvar(montagem);
    const pedido = pedidoDe(montagem, 'sessoes/s2/alteracoes');
    expect(pedido.request.body.inicio).toBe('2027-02-04T09:10:00-03:00');
    pedido.flush({ id: 's2', versaoDaSessao: 4 });
    await assentar(montagem.tela);
    await responderReleitura(montagem, {
      sessoes: [{ ...sessao, inicio: '2027-02-04T12:10:00+00:00', versaoDaSessao: 4 }],
    });
    expect(celulas(montagem.tela, 'Forma')).toEqual(['Videoconferência']);
    expect(celulas(montagem.tela, 'Local')).toEqual(['Link da entrevista: informado']);
  });

  it('sem poder mudar os dados, Alterar fica indisponível com o motivo da API', async () => {
    const alterarDados = { permitida: false, motivo: MOTIVO };

    const montagem = await abrirAlteracao(
      sessaoPorVideo({ acoes: acoesDaSessao({ alterarDados }) }),
    );

    const botao = document.querySelector('sel-acoes-da-sessao button');
    expect(botao?.getAttribute('aria-disabled')).toBe('true');
    expect(texto(montagem.tela)).toContain(MOTIVO);
    expect(document.querySelector(DIALOGO)).toBeNull();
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

  it('cita pelo número e pelo nome quem a API identifica', async () => {
    const participantes = [
      {
        participacaoId: 'x1',
        convocacaoId: 'v1',
        numeroInscricao: '20270000123',
        nome: 'Ana Exemplo',
      },
      { participacaoId: 'x2', convocacaoId: 'v2', numeroInscricao: '20270000456' },
    ];
    const montagem = await comSessoes({ ...origem, participantes }, destino);
    await marcar(montagem.tela, '20270000123, Ana Exemplo');
    document.querySelectorAll<HTMLButtonElement>('sel-acoes-da-sessao button')[3].click();
    await assentar(montagem.tela);

    const pessoas = document.querySelector(`${DIALOGO} sel-pessoas-do-envio li`);
    expect(pessoas?.textContent).toContain('20270000123, Ana Exemplo');
  });

  it('não oferece marcar quem não pode sair, e diz o motivo da API', async () => {
    const passarParticipantes = { permitida: false, motivo: MOTIVO } as { permitida: boolean };
    const montagem = await comSessoes(
      sessaoPresencial({ acoes: acoesDaSessao({ passarParticipantes }) }),
    );

    const caixas = document.querySelectorAll<HTMLInputElement>('sel-participantes-da-sessao input');
    expect([...caixas].map(indisponivel)).toEqual([true, true]);
    caixas[0].click();
    expect(caixas[0].checked).toBe(false);
    expect(texto(montagem.tela)).toContain(MOTIVO);
  });

  it('na videoconferência não oferece passar a pessoa para outra sessão', async () => {
    await comSessoes(sessaoPorVideo({ acoes: ACOES }));

    expect(document.querySelector('sel-participantes-da-sessao input')).toBeNull();
    expect(document.querySelector('sel-acoes-da-sessao button')?.textContent).toContain('Alterar');
  });
});
