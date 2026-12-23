import { IDEMPOTENCY_KEY_TOKEN } from '@uniplus/shared-core/idempotency';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { ModoDaPublicacao } from './modo-da-publicacao';
import {
  ANEXOS,
  DOCUMENTO_ANEXO,
  DOCUMENTO_PRINCIPAL,
  DOCX,
  PRINCIPAL,
  ROTA_PRODUTO,
  TelaDePublicarDocumento,
  item,
  problema,
  tick,
} from './publicar-documento.component.testing';

const ITEM: ModoDaPublicacao = {
  tipo: 'previsto',
  item: item({ papel: null }),
  politica: null,
  corrigido: null,
};
const PREFIXO = 'uniplus.selecao.classificacao.';
const EXIGIDA = `${PREFIXO}publicacao_sem_calculo_nao_confirmada`;
const MENSAGEM = 'O sistema não calcula esta classificação. Confirme a publicação sem cálculo.';
const RAZAO = 'O edital deste processo não prevê que o sistema calcule a classificação.';

function recusaSemCalculo() {
  const recusa = problema(422, EXIGIDA, 'Publicação sem cálculo não confirmada');
  const errors = [
    { field: 'publicacaoSemCalculoConfirmada', code: EXIGIDA, message: MENSAGEM },
    { code: `${PREFIXO}calculo_local_nao_previsto`, message: RAZAO },
  ];
  return { ...recusa, body: { ...recusa.body, errors } };
}

describe('PublicarDocumentoComponent — resultado que o sistema não calcula', () => {
  let tela: TelaDePublicarDocumento;

  beforeEach(async () => {
    tela = new TelaDePublicarDocumento();
    await tela.abrir(ITEM);
    tela.preencher({ assinante: 'Pró-reitoria de Ensino' });
    await tela.enviar(PRINCIPAL, 'resultado.pdf', DOCUMENTO_PRINCIPAL, 'application/pdf');
  });

  afterEach(() => tela.controller.verify());

  const caixa = (): HTMLInputElement | null => tela.host.querySelector('#pub-sem-calculo');
  const texto = (seletor: string): string =>
    tela.host.querySelector(seletor)?.textContent?.replace(/\s+/g, ' ').trim() ?? '';

  const publicar = () => {
    tela.clicar('button[type="submit"]');
    tela.clicar('[data-testid="confirm-dialog-confirm"]');
    return tela.controller.expectOne(ROTA_PRODUTO);
  };

  const responder = async (pedido: ReturnType<typeof publicar>, recusa = recusaSemCalculo()) => {
    pedido.flush(recusa.body, recusa.opts);
    await tick();
    tela.fixture.detectChanges();
    await tela.fixture.whenStable();
  };

  it('publica sem pedir confirmação quando a API aceita', async () => {
    const pedido = publicar();
    expect(pedido.request.body.publicacaoSemCalculoConfirmada).toBe(false);
    pedido.flush({}, { status: 201, statusText: 'Created' });
    await tick();

    expect(tela.publicados).toBe(1);
  });

  it('na recusa, mostra as razões e a mensagem junto da caixa desmarcada, com o foco nela', async () => {
    expect(caixa()).toBeNull();

    await responder(publicar());

    expect(caixa()?.checked).toBe(false);
    expect(document.activeElement).toBe(caixa());
    expect(caixa()?.getAttribute('aria-describedby')).toBe(
      'pub-sem-calculo-dica pub-sem-calculo-motivos pub-sem-calculo-erro',
    );
    expect(texto('#pub-sem-calculo-dica')).toContain('quem publica responde pela conferência');
    expect(texto('#pub-sem-calculo-motivos')).toBe(RAZAO);
    expect(texto('#pub-sem-calculo-erro')).toBe(MENSAGEM);
    expect(tela.textoDoResumo()).toBe('');
  });

  it('não reenvia sem a caixa marcada', async () => {
    await responder(publicar());

    tela.clicar('button[type="submit"]');

    expect(tela.confirmando()).toBe(false);
    expect(texto('#pub-sem-calculo-erro')).toContain('Confirme que conferiu');
    tela.controller.expectNone(ROTA_PRODUTO);
  });

  it('reenvia o mesmo pedido com a confirmação e outra chave de idempotência', async () => {
    const primeiro = publicar();
    await responder(primeiro);
    caixa()?.click();
    tela.fixture.detectChanges();

    const segundo = publicar();

    expect(segundo.request.body).toEqual({
      ...primeiro.request.body,
      publicacaoSemCalculoConfirmada: true,
    });
    expect(segundo.request.context.get(IDEMPOTENCY_KEY_TOKEN)).not.toBe(
      primeiro.request.context.get(IDEMPOTENCY_KEY_TOKEN),
    );
    segundo.flush({}, { status: 201, statusText: 'Created' });
    await tick();
    expect(tela.publicados).toBe(1);
  });

  it('desmarca a caixa quando um dado do ato muda', async () => {
    await responder(publicar());
    caixa()?.click();

    tela.preencher({ numero: '07/2026' });

    expect(caixa()?.checked).toBe(false);
  });

  it('desmarca a caixa quando um arquivo muda', async () => {
    await responder(publicar());
    caixa()?.click();

    await tela.enviar(ANEXOS, 'quadro.docx', DOCUMENTO_ANEXO, DOCX);

    expect(caixa()?.checked).toBe(false);
  });

  it('não pede confirmação em outra recusa', async () => {
    const codigo = 'uniplus.selecao.preenchimento_das_vagas.nao_declarado';

    await responder(publicar(), {
      ...recusaSemCalculo(),
      ...problema(422, codigo, 'Declare o preenchimento das vagas'),
    } as ReturnType<typeof recusaSemCalculo>);

    expect(caixa()).toBeNull();
    expect(tela.textoDoResumo()).not.toBe('');
  });

  it('esquece o pedido de confirmação ao reabrir o formulário', async () => {
    await responder(publicar());

    tela.fixture.componentRef.setInput('aberto', false);
    tela.fixture.detectChanges();
    tela.fixture.componentRef.setInput('aberto', true);
    tela.fixture.detectChanges();
    await tela.fixture.whenStable();

    expect(caixa()).toBeNull();
  });
});
