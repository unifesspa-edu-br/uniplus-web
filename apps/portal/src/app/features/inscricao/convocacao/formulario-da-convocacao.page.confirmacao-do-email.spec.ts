import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { type ConfirmacaoDoEmailDto, TipoDeCampoCodigo } from '@uniplus/shared-data/selecao';
import { campoColetado, comCampoColetado } from '../formulario/inscricao-do-candidato.testing';
import { ENCERRADO, comEnvio, formularioAberto, recusaDaApi } from './convocacao.testing';
import { PaginaDaConvocacao } from './formulario-da-convocacao.page.testing';
import { LeituraDaConvocacao } from './leitura-da-convocacao';

const codigo = 'EMAIL_GOOGLE_BANCA';
const confirmacao: ConfirmacaoDoEmailDto = {
  dadoCodigo: codigo,
  pedidoDeConfirmacao: { codigo: 'OPCIONAL', rotulo: 'Opcional' },
  situacao: { codigo: 'AGUARDANDO_CONFIRMACAO', rotulo: 'Aguardando confirmação' },
  ultimoPedido: null,
  enderecoSugerido: 'pessoa.teste@gmail.com',
  novoCodigoAPartirDe: null,
  segundosParaNovoCodigo: 0,
  alteravelAte: '',
};

function aberto(respostas: Record<string, string> = {}) {
  const base = formularioAberto();
  return formularioAberto({
    formulario: comCampoColetado(
      base.formulario,
      campoColetado(codigo, 'E-mail', TipoDeCampoCodigo.TEXTO),
    ),
    respostas: { ...base.respostas, ...respostas },
    confirmacaoDoEmail: confirmacao,
  });
}

describe('confirmação do e-mail no formulário da convocação', () => {
  let pagina: PaginaDaConvocacao;
  beforeEach(() => {
    pagina = new PaginaDaConvocacao();
  });
  afterEach(() => pagina.encerrar());

  it('mostra o trecho e preenche a sugestão na abertura', () => {
    pagina.abrir(aberto());
    expect(pagina.valorDe(codigo)).toBe(confirmacao.enderecoSugerido);
    expect(pagina.tela.textContent).toContain('Aguardando confirmação');
  });

  it('abre e fecha o manual sem perder o endereço digitado', () => {
    pagina.abrir(aberto());
    pagina.digitar(codigo, 'novo.teste@gmail.com');
    pagina.clicar('Como criar uma conta Gmail');
    const confirmacaoNaTela = pagina.tela.querySelector('insc-confirmacao-do-email');
    expect(confirmacaoNaTela?.querySelector('h3')?.textContent).toBe('Como criar uma conta Gmail');
    expect(
      [...confirmacaoNaTela!.querySelectorAll('h4')].map((titulo) => titulo.textContent),
    ).toEqual(['Criar a conta', 'Informar o endereço no Uni+', 'Cuidados']);
    expect(confirmacaoNaTela?.querySelectorAll('ol')).toHaveLength(2);
    expect(confirmacaoNaTela?.querySelectorAll('ul')).toHaveLength(1);
    expect(confirmacaoNaTela?.querySelector('img')).toBeNull();
    expect(pagina.valorDe(codigo)).toBe('novo.teste@gmail.com');
    pagina.clicar('Como criar uma conta Gmail');
    expect(confirmacaoNaTela?.querySelector('h3')).toBeNull();
    expect(pagina.valorDe(codigo)).toBe('novo.teste@gmail.com');
  });

  it('mantém o endereço gravado em vez da sugestão', () => {
    pagina.abrir(aberto({ [codigo]: 'gravado.teste@gmail.com' }));
    expect(pagina.valorDe(codigo)).toBe('gravado.teste@gmail.com');
  });

  it('não mostra o trecho quando o formulário não pede a confirmação', () => {
    pagina.abrir(formularioAberto());
    expect(pagina.tela.querySelector('insc-confirmacao-do-email')).toBeNull();
  });

  it('distingue confirmação ausente de confirmação nula', () => {
    const semConfirmacao = { ...aberto({ [codigo]: 'pessoa.teste@gmail.com' }) };
    Reflect.deleteProperty(semConfirmacao, 'confirmacaoDoEmail');
    pagina.abrir(semConfirmacao);
    expect(pagina.tela.textContent).toContain('A confirmação do endereço está indisponível');
    expect(pagina.botao('Pedir código')).toBeUndefined();
    expect(pagina.errosRegistrados).not.toHaveBeenCalled();
    const envio = pagina.enviar();
    pagina.responder(envio, ...recusaDaApi(422, 'Envio recusado'));
    pagina.fixture.debugElement.injector.get(LeituraDaConvocacao).adotarSituacao({
      ...aberto(),
      confirmacaoDoEmail: null,
    });
    pagina.irAoPasso('Dados pessoais');
    expect(pagina.tela.querySelector('insc-confirmacao-do-email')).toBeNull();
  });

  it('ao editar o endereço confirmado, mostra que aguarda confirmação', () => {
    const resposta = {
      ...confirmacao,
      situacao: { codigo: 'CONFIRMADO' as const, rotulo: 'Confirmado' },
    };
    pagina.abrir({
      ...aberto({ [codigo]: 'gravado.teste@gmail.com' }),
      confirmacaoDoEmail: resposta,
    });
    expect(pagina.tela.textContent).toContain('Confirmado');
    pagina.digitar(codigo, 'novo.teste@gmail.com');
    expect(pagina.tela.textContent).toContain('Aguardando confirmação');
  });

  it('atualiza a confirmação após salvar sem substituir o endereço digitado', () => {
    pagina.abrir(aberto());
    pagina.digitar(codigo, 'novo.teste@gmail.com');
    const pedido = pagina.salvar();
    const resposta = {
      ...confirmacao,
      situacao: { codigo: 'CONFIRMADO' as const, rotulo: 'Confirmado' },
    };
    pagina.responder(pedido, {
      ...aberto({ [codigo]: 'novo.teste@gmail.com' }),
      confirmacaoDoEmail: resposta,
    });
    expect(pagina.valorDe(codigo)).toBe('novo.teste@gmail.com');
    expect(pagina.tela.textContent).toContain('Confirmado');
  });

  it('pede e confirma o código nas rotas próprias sem alterar a versão do formulário', () => {
    pagina.abrir(aberto());
    pagina.clicar('Pedir código');
    const http = TestBed.inject(HttpTestingController);
    const pedido = http.expectOne(
      (p) => p.method === 'POST' && p.url.endsWith('/confirmacao-do-email/codigo'),
    );
    expect(pedido.request.body).toEqual({ endereco: confirmacao.enderecoSugerido });
    const ultimoPedido = {
      endereco: 'pessoa.teste@gmail.com',
      confirmado: false,
      venceEm: '',
      segundosParaVencer: 60,
      tentativasRestantes: 5,
    };
    pagina.responder(pedido, { ...confirmacao, ultimoPedido });
    const campo = pagina.tela.querySelector<HTMLInputElement>(
      'input[autocomplete="one-time-code"]',
    );
    if (!campo) throw new Error('Campo do código não encontrado');
    campo.value = '12345678';
    campo.dispatchEvent(new Event('input'));
    pagina.clicar('Confirmar código');
    const confirmar = http.expectOne(
      (p) => p.method === 'POST' && p.url.endsWith('/confirmacao-do-email'),
    );
    expect(confirmar.request.body).toEqual({ codigo: '12345678' });
    pagina.responder(confirmar, {
      ...confirmacao,
      ultimoPedido: { ...ultimoPedido, confirmado: true },
    });
    const salvar = pagina.salvar();
    expect(salvar.request.headers.get('If-Match')).toBe(aberto().eTag);
    pagina.responder(salvar, ...recusaDaApi(422, 'Recusado'));
  });

  it('impede pedir e confirmar quando o prazo termina com o formulário aberto', () => {
    const ultimoPedido = {
      endereco: 'pessoa.teste@gmail.com',
      confirmado: false,
      venceEm: '',
      segundosParaVencer: 60,
      tentativasRestantes: 5,
    };
    const abertoComPedido = { ...aberto(), confirmacaoDoEmail: { ...confirmacao, ultimoPedido } };
    pagina.abrir(abertoComPedido);
    pagina.fixture.debugElement.injector
      .get(LeituraDaConvocacao)
      .adotarSituacao({ ...abertoComPedido, resumo: ENCERRADO });
    pagina.fixture.detectChanges();
    expect(pagina.botao('Pedir código')?.getAttribute('aria-disabled')).toBe('true');
    expect(pagina.botao('Confirmar código')?.getAttribute('aria-disabled')).toBe('true');
    pagina.clicar('Pedir código');
    pagina.clicar('Confirmar código');
    expect(
      pagina.cenario.pedidos.filter((p) => p.url.includes('/confirmacao-do-email')),
    ).toHaveLength(0);
  });

  it('explica o prazo terminado nos botões que permanecem no formulário', () => {
    const ultimoPedido = {
      endereco: 'pessoa.teste@gmail.com',
      confirmado: false,
      venceEm: '',
      segundosParaVencer: 60,
      tentativasRestantes: 5,
    };
    const resposta = { ...aberto(), confirmacaoDoEmail: { ...confirmacao, ultimoPedido } };
    pagina.abrir(resposta);
    pagina.fixture.debugElement.injector
      .get(LeituraDaConvocacao)
      .adotarSituacao({ ...resposta, resumo: ENCERRADO });
    pagina.fixture.detectChanges();
    for (const nome of ['Pedir código', 'Confirmar código']) {
      const botao = pagina.botao(nome);
      const id = botao?.getAttribute('aria-describedby');
      expect(botao?.getAttribute('aria-disabled')).toBe('true');
      expect(id && document.getElementById(id)?.textContent).toContain(
        'O prazo terminou: o endereço não pode mais ser trocado.',
      );
    }
  });

  it('mostra o endereço enviado ao abrir depois do prazo', () => {
    pagina.abrir({
      ...aberto({ [codigo]: 'gravado.teste@gmail.com' }),
      resumo: comEnvio(ENCERRADO),
    });
    expect(pagina.tela.textContent).toContain(
      'E-mail para a entrevista: gravado.teste@gmail.com. O prazo terminou: o endereço não pode mais ser trocado.',
    );
    expect(pagina.tela.querySelector('insc-confirmacao-do-email')).toBeNull();
  });

  it('mostra o endereço enviado mesmo com alteração de documentos não enviada', () => {
    pagina.abrir({
      ...aberto({ [codigo]: 'enviado.teste@gmail.com' }),
      resumo: { ...comEnvio(ENCERRADO), alteracaoNaoEnviada: true },
    });
    expect(pagina.tela.textContent).toContain(
      'E-mail para a entrevista: enviado.teste@gmail.com. O prazo terminou: o endereço não pode mais ser trocado.',
    );
    expect(pagina.tela.querySelector('insc-confirmacao-do-email')).toBeNull();
  });

  it('não mostra aviso quando o envio não tinha endereço', () => {
    pagina.abrir({
      ...aberto(),
      resumo: comEnvio(ENCERRADO),
    });
    expect(pagina.tela.textContent).not.toContain('E-mail para a entrevista:');
  });

  it('não mostra endereço nem aviso de troca quando não houve envio', () => {
    pagina.abrir({ ...aberto({ [codigo]: 'gravado.teste@gmail.com' }), resumo: ENCERRADO });
    expect(pagina.tela.textContent).not.toContain('gravado.teste@gmail.com');
    expect(pagina.tela.textContent).not.toContain('o endereço não pode mais ser trocado');
    expect(pagina.tela.querySelector('insc-confirmacao-do-email')).toBeNull();
  });

  it('não mostra o aviso de e-mail quando o formulário não pede confirmação', () => {
    pagina.abrir(formularioAberto({ resumo: comEnvio(ENCERRADO) }));
    expect(pagina.tela.textContent).not.toContain('E-mail para a entrevista:');
  });

  it('mostra junto ao endereço a recusa do envio por falta de confirmação', () => {
    pagina.abrir(aberto());
    const pedido = pagina.enviar();
    const mensagem = 'Confirme o endereço de e-mail.';
    const code = 'uniplus.selecao.preenchimento_da_convocacao.email_nao_confirmado';
    pagina.responder(
      pedido,
      ...recusaDaApi(422, 'Envio recusado', {
        errors: [{ field: codigo, code, message: mensagem }],
      }),
    );
    pagina.irAoPasso('Dados pessoais');
    const campo = pagina.tela.querySelector<HTMLInputElement>(`[data-campo="${codigo}"] input`);
    const descricao = campo?.getAttribute('aria-describedby')?.split(' ') ?? [];
    expect(
      descricao.some((id) => document.getElementById(id)?.textContent?.includes(mensagem)),
    ).toBe(true);
  });
});
