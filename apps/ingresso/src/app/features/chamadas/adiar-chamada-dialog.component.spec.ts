import { ligarRelogioControlado, passarOTempo } from '@uniplus/shared-testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AdiarChamadaDialogComponent } from './adiar-chamada-dialog.component';
import {
  CHAMADA_ID,
  FASE_ID,
  PROCESSO_ID,
  ROTA_DA_CHAMADA,
  montar,
  type Tela,
} from './chamadas.testing';

const ROTA_DO_ADIAMENTO = `${ROTA_DA_CHAMADA}/prorrogacoes`;

const recusa = (status: number, code: string, detail: string) => ({
  type: `https://erros.uniplus.unifesspa.edu.br/${code}`,
  title: 'Recusado',
  status,
  code,
  detail,
  traceId: 't1',
});

describe('AdiarChamadaDialogComponent', () => {
  let tela: Tela<AdiarChamadaDialogComponent>;
  let adiamentos: number;

  beforeEach(async () => {
    adiamentos = 0;
    tela = await montar(AdiarChamadaDialogComponent, {
      chamada: { processoSeletivoId: PROCESSO_ID, faseId: FASE_ID, chamadaId: CHAMADA_ID },
      fimAtual: '2027-02-02T21:00:00Z',
    });
    tela.fixture.componentInstance.adiada.subscribe(() => adiamentos++);
    tela.fixture.componentInstance.abrir();
    await tela.propagar();
  });
  afterEach(() => {
    vi.useRealTimers();
    tela.api.verify();
  });

  function achar<T extends Element>(seletor: string): T {
    const elemento = tela.host.querySelector<T>(seletor);
    if (elemento === null) throw new Error(`não há ${seletor} na tela`);
    return elemento;
  }

  const campoDoFim = () => achar<HTMLInputElement>('input[type=datetime-local]');
  const campoDoMotivo = () => achar<HTMLTextAreaElement>('textarea');

  async function preencher(fim: string, motivo: string): Promise<void> {
    for (const [campo, valor] of [
      [campoDoFim(), fim],
      [campoDoMotivo(), motivo],
    ] as const) {
      campo.value = valor;
      campo.dispatchEvent(new Event('input'));
    }
    await tela.propagar();
  }

  async function enviar(): Promise<void> {
    achar('form').dispatchEvent(new Event('submit'));
    await tela.propagar();
  }

  const pedidoDeAdiamento = () => tela.api.expectOne((r) => r.url === ROTA_DO_ADIAMENTO);

  it('não envia sem o novo fim e o motivo', async () => {
    await enviar();

    expect(tela.texto()).toContain('Informe a data e a hora do novo fim.');
    expect(tela.texto()).toContain('Informe o motivo, com até 500 caracteres.');
    expect(document.activeElement).toBe(campoDoFim());
    tela.api.expectNone(ROTA_DO_ADIAMENTO);
  });

  it('não deixa mudar os campos enquanto o envio está em andamento', async () => {
    await preencher('2027-02-04T18:00', 'Falta de energia');
    await enviar();

    expect([campoDoFim().disabled, campoDoMotivo().disabled]).toEqual([true, true]);
    pedidoDeAdiamento().flush({}, { status: 201, statusText: 'Created' });
  });

  it('não aceita motivo só com espaços', async () => {
    await preencher('2027-02-04T18:00', '   ');
    await enviar();

    expect(tela.texto()).toContain('Informe o motivo, com até 500 caracteres.');
    tela.api.expectNone(ROTA_DO_ADIAMENTO);
  });

  it('fecha quando a tela passa a mostrar outra chamada', async () => {
    tela.fixture.componentRef.setInput('chamada', {
      processoSeletivoId: PROCESSO_ID,
      faseId: FASE_ID,
      chamadaId: 'outra',
    });
    await tela.propagar();

    expect(tela.host.querySelector('dialog')?.hasAttribute('open')).toBe(false);
  });

  it('envia o novo fim no horário de Belém, com a chave de idempotência, e avisa quem mostra', async () => {
    await preencher('2027-02-04T18:00', '  Falta de energia  ');
    await enviar();

    const pedido = pedidoDeAdiamento();
    expect(pedido.request.body).toEqual({
      fimDoEnvio: '2027-02-04T18:00:00-03:00',
      motivo: 'Falta de energia',
    });
    expect(pedido.request.headers.get('Idempotency-Key')).toBeTruthy();
    pedido.flush({}, { status: 201, statusText: 'Created' });
    await tela.propagar();

    expect(adiamentos).toBe(1);
  });

  it('sem saber se adiou, trava os campos e repete o mesmo pedido com a mesma chave', async () => {
    await preencher('2027-02-04T18:00', 'Falta de energia');
    await enviar();
    const primeiro = pedidoDeAdiamento();
    primeiro.flush(recusa(500, 'uniplus.erro_interno', ''), {
      status: 500,
      statusText: 'erro',
      headers: { 'Content-Type': 'application/problem+json' },
    });
    await tela.propagar();

    expect(campoDoMotivo().disabled).toBe(true);
    expect(tela.texto()).toContain('Repetir envio');
    await enviar();
    const segundo = pedidoDeAdiamento();
    expect(segundo.request.body).toEqual(primeiro.request.body);
    expect(segundo.request.headers.get('Idempotency-Key')).toBe(
      primeiro.request.headers.get('Idempotency-Key'),
    );
    segundo.flush({}, { status: 201, statusText: 'Created' });
    await tela.propagar();
    expect(adiamentos).toBe(1);
  });

  it('sem resposta por 60 segundos, libera a tela, conserva o preenchido e repete o mesmo pedido', async () => {
    await preencher('2027-02-04T18:00', 'Falta de energia');
    ligarRelogioControlado();
    const repetir = async (espera: number) => {
      achar('form').dispatchEvent(new Event('submit'));
      const { request } = pedidoDeAdiamento();
      await passarOTempo(espera);
      tela.fixture.detectChanges();
      return request;
    };

    const primeiro = await repetir(60_000);

    const aviso = achar('[role="alert"]').textContent;
    expect(aviso).toContain('Sem resposta do servidor');
    expect(aviso).toContain('Você pode tentar de novo');
    expect(aviso).not.toContain('Não foi possível');
    expect(tela.texto()).toContain('Repetir envio');
    expect([campoDoFim().value, campoDoMotivo().value]).toEqual([
      '2027-02-04T18:00',
      'Falta de energia',
    ]);
    const segundo = await repetir(60_000);
    expect(segundo.headers.get('Idempotency-Key')).toBeTruthy();
    expect(segundo.headers.get('Idempotency-Key')).toBe(primeiro.headers.get('Idempotency-Key'));
    expect(segundo.body).toEqual(primeiro.body);
    expect(adiamentos).toBe(0);
  });

  it('mostra no campo do fim a recusa do novo fim e deixa corrigir', async () => {
    await preencher('2027-02-01T18:00', 'Falta de energia');
    await enviar();
    pedidoDeAdiamento().flush(
      recusa(422, 'uniplus.ingresso.chamada.novo_fim_invalido', 'O novo fim é anterior ao atual.'),
      {
        status: 422,
        statusText: 'erro',
        headers: { 'Content-Type': 'application/problem+json' },
      },
    );
    await tela.propagar();

    expect(campoDoFim().closest('label')?.textContent).toContain('O novo fim é anterior ao atual.');
    expect(campoDoFim().disabled).toBe(false);
    expect(adiamentos).toBe(0);
  });
  it('sem permissão para adiar, mostra a recusa na janela, sem levar ao acesso negado', async () => {
    await preencher('2027-02-04T18:00', 'Falta de energia');
    await enviar();
    pedidoDeAdiamento().flush(recusa(403, 'uniplus.auth.sem_permissao', 'Sem permissão.'), {
      status: 403,
      statusText: 'erro',
      headers: { 'Content-Type': 'application/problem+json' },
    });
    await tela.propagar();

    expect(tela.navegar).not.toHaveBeenCalled();
    expect(campoDoMotivo().value).toBe('Falta de energia');
    expect(adiamentos).toBe(0);
  });
});
