import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  SituacaoInscricaoCodigo,
  TipoDeCampoCodigo,
  type FormularioApresentadoDoProcessoDto,
} from '@uniplus/shared-data/selecao';

import {
  FORMULARIO_DE_INSCRICAO_MOCK,
  campoColetado,
  comCampoColetado,
} from './inscricao-do-candidato.testing';
import { CenarioDaInscricao, RESPONDIDA, inscricao } from './inscricao-do-candidato.page.testing';

const EMAIL = 'pessoa.exemplo@gmail.com';
const PERGUNTA = campoColetado('EMAIL_DA_BANCA', 'E-mail da entrevista', TipoDeCampoCodigo.TEXTO, {
  ordem: 8,
});
const COM_CONFIRMACAO: FormularioApresentadoDoProcessoDto = comCampoColetado(
  FORMULARIO_DE_INSCRICAO_MOCK,
  { ...PERGUNTA, apresentacao: { ...PERGUNTA.apresentacao, pedirConfirmacao: true } },
);
const COM_EMAIL = {
  ...RESPONDIDA,
  respostas: { ...RESPONDIDA.respostas, EMAIL_DA_BANCA: EMAIL },
};

describe('confirmação digitada ao reabrir a inscrição', () => {
  let cenario: CenarioDaInscricao;

  beforeEach(() => {
    cenario = CenarioDaInscricao.preparar();
    cenario.servico.formularios = [COM_CONFIRMACAO];
  });
  afterEach(() => cenario.encerrar());

  const confirmacao = (tela: HTMLElement): HTMLInputElement | null =>
    tela.querySelector('input[id$="EMAIL_DA_BANCA-confirmacao"]');

  it('enviada, não pede de novo o que foi no último envio', async () => {
    cenario.servico.inscricao = inscricao({
      ...COM_EMAIL,
      situacao: { codigo: SituacaoInscricaoCodigo.ENVIADA, rotulo: 'Enviada' },
    });

    const tela = await cenario.abrir();

    expect(tela.querySelector('[data-campo="EMAIL_DA_BANCA"]')).not.toBeNull();
    expect(confirmacao(tela)).toBeNull();
  });

  it('em rascunho, pede de novo e explica', async () => {
    cenario.servico.inscricao = inscricao(COM_EMAIL);

    const tela = await cenario.abrir();

    expect(confirmacao(tela)?.value).toBe('');
    expect(tela.textContent).toContain('A confirmação não fica guardada no rascunho.');
  });
});
