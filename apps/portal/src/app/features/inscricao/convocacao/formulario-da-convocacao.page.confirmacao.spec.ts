import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  FormatoTextoCodigo,
  TipoDeCampoCodigo,
  type FormularioDaConvocacaoDto,
  type FormularioDaConvocacaoResumoDto,
} from '@uniplus/shared-data/selecao';

import { campoColetado, comCampoColetado } from '../formulario/inscricao-do-candidato.testing';
import { ABERTO, comEnvio, formularioAberto } from './convocacao.testing';
import {
  COM_FAMILIA,
  PaginaDaConvocacao,
  abertoComFamilia,
} from './formulario-da-convocacao.page.testing';

const EMAIL = 'pessoa.exemplo@gmail.com';
const OUTRO = 'outro.exemplo@gmail.com';
const AVISO_DO_RASCUNHO = 'Confirme de novo. A confirmação não fica guardada no rascunho.';
const PERGUNTA = campoColetado('EMAIL_DA_BANCA', 'E-mail da entrevista', TipoDeCampoCodigo.TEXTO, {
  ordem: 10,
});
const COM_CONFIRMACAO = comCampoColetado(COM_FAMILIA, {
  ...PERGUNTA,
  formato: { codigo: FormatoTextoCodigo.EMAIL, rotulo: 'E-mail' },
  apresentacao: { ...PERGUNTA.apresentacao, pedirConfirmacao: true },
});

const aberto = (
  resumo: FormularioDaConvocacaoResumoDto,
  email = EMAIL,
): FormularioDaConvocacaoDto => {
  const respostas: Record<string, string> = email === '' ? {} : { EMAIL_DA_BANCA: email };
  const base = abertoComFamilia(1, { respostas, resumo });
  return formularioAberto({ ...base, formulario: COM_CONFIRMACAO });
};

describe('confirmação digitada ao reabrir o formulário da convocação', () => {
  let pagina: PaginaDaConvocacao;

  beforeEach(() => {
    pagina = new PaginaDaConvocacao();
  });
  afterEach(() => pagina.encerrar());

  const confirmacao = (): HTMLInputElement | null =>
    pagina.tela.querySelector('input[id$="EMAIL_DA_BANCA-confirmacao"]');
  const texto = (): string => pagina.tela.textContent?.replace(/\s+/g, ' ') ?? '';
  const avancar = (): void => pagina.clicar('Avançar para Endereço');
  const passoAtual = (): string =>
    pagina.tela.querySelector('[aria-current="step"]')?.textContent?.trim() ?? '';

  function confirmar(valor: string): void {
    const campo = confirmacao() as HTMLInputElement;
    campo.value = valor;
    campo.dispatchEvent(new Event('input'));
    pagina.fixture.detectChanges();
  }

  it('enviado, o endereço do último envio não pede confirmação nem deixa a seção pendente', () => {
    pagina.abrir(aberto(comEnvio(ABERTO)));

    expect(confirmacao()).toBeNull();
    avancar();

    expect(texto()).not.toContain('a corrigir');
    expect(passoAtual()).toContain('Endereço');
  });

  it('enviado, o endereço mudado pede a confirmação de novo', () => {
    pagina.abrir(aberto(comEnvio(ABERTO)));

    pagina.digitar('EMAIL_DA_BANCA', OUTRO);
    avancar();

    expect(confirmacao()?.getAttribute('aria-invalid')).toBe('true');
    expect(passoAtual()).toContain('Dados pessoais');
  });

  it('enviado, o endereço só em maiúsculas continua o mesmo', () => {
    pagina.abrir(aberto(comEnvio(ABERTO)));

    pagina.digitar('EMAIL_DA_BANCA', EMAIL.toUpperCase());

    expect(confirmacao()).toBeNull();
  });

  it('devolvido ao enviado, deixa de pedir, e o que foi confirmado volta com o endereço novo', () => {
    pagina.abrir(aberto(comEnvio(ABERTO)));
    pagina.digitar('EMAIL_DA_BANCA', OUTRO);
    confirmar(OUTRO);
    expect(confirmacao()?.value).toBe(OUTRO);

    pagina.digitar('EMAIL_DA_BANCA', EMAIL);
    expect(confirmacao()).toBeNull();

    pagina.digitar('EMAIL_DA_BANCA', OUTRO);
    expect(confirmacao()?.value).toBe(OUTRO);
    expect(confirmacao()?.getAttribute('aria-invalid')).toBeNull();
  });

  it('enviado em branco, o campo opcional continua com a confirmação', () => {
    pagina.abrir(aberto(comEnvio(ABERTO), ''));

    expect(confirmacao()).not.toBeNull();
  });

  it('no rascunho reaberto, pede de novo, explica e só acusa o erro ao tentar avançar', () => {
    pagina.abrir(aberto(ABERTO));
    const campo = confirmacao() as HTMLInputElement;

    expect(campo.value).toBe('');
    expect(texto()).toContain(AVISO_DO_RASCUNHO);
    expect(campo.getAttribute('aria-invalid')).toBeNull();
    expect(campo.getAttribute('aria-describedby')).toBe(`${campo.id}-rascunho`);

    avancar();

    expect(campo.getAttribute('aria-invalid')).toBe('true');
    expect(campo.getAttribute('aria-describedby')).toBe(`${campo.id}-rascunho ${campo.id}-erro`);
    expect(passoAtual()).toContain('Dados pessoais');
  });

  it('no rascunho, o endereço digitado agora não leva a explicação', () => {
    pagina.abrir(aberto(ABERTO));

    pagina.digitar('EMAIL_DA_BANCA', OUTRO);

    expect(texto()).not.toContain(AVISO_DO_RASCUNHO);
  });
});
