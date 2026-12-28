import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { ConfirmacaoDoEmailDto } from '@uniplus/shared-data/selecao';
import { vi } from 'vitest';

import { CONFIRMACAO_DO_EMAIL_NO_FORMULARIO } from './confirmacao-do-email-no-formulario';
import { CenarioDoFormularioDoCandidato } from './formulario-do-candidato.testing';
import {
  FORMULARIO_DE_DUAS_SECOES,
  campoApresentado,
  itemDasRegras,
} from './formularios-de-exemplo.testing';

const resposta: ConfirmacaoDoEmailDto = {
  dadoCodigo: 'EMAIL_GOOGLE_BANCA',
  pedidoDeConfirmacao: { codigo: 'OPCIONAL', rotulo: 'Opcional' },
  situacao: { codigo: 'AGUARDANDO_CONFIRMACAO', rotulo: 'Aguardando confirmação' },
  ultimoPedido: {
    endereco: 'teste@example.com',
    confirmado: false,
    venceEm: '',
    segundosParaVencer: 30,
    tentativasRestantes: 5,
  },
  enderecoSugerido: null,
  novoCodigoAPartirDe: null,
  segundosParaNovoCodigo: 0,
  alteravelAte: '',
};

const formulario = {
  ...FORMULARIO_DE_DUAS_SECOES,
  coleta: { itens: [campoApresentado('EMAIL_GOOGLE_BANCA', 'E-mail', 'TEXTO')], grupos: [] },
  regras: {
    paginas: [{ codigo: 'Inscricao:CONTATO', itens: [itemDasRegras('EMAIL_GOOGLE_BANCA')] }],
  },
};

function provedor() {
  return {
    resposta: signal<ConfirmacaoDoEmailDto | null>(resposta),
    confirmado: signal(false),
    enderecoDoPedidoCorresponde: signal(true),
    segundosParaVencer: signal(30),
    segundosParaNovoCodigo: signal(0),
    anuncio: signal(''),
    recusasDoPedido: signal<readonly string[]>([]),
    recusasDaConfirmacao: signal<readonly string[]>([]),
    motivoParaNaoPedir: signal(''),
    motivoParaNaoConfirmar: signal(''),
    manual: signal(null),
    pedirCodigo: vi.fn(),
    confirmar: vi.fn(),
    enderecoAlterado: vi.fn(),
  };
}

describe('confirmação do e-mail na seção', () => {
  it('não apresenta confirmação sem provedor', () => {
    const cenario = CenarioDoFormularioDoCandidato.preparar();
    const tela = cenario.montar(FORMULARIO_DE_DUAS_SECOES);
    expect(tela.querySelector('insc-confirmacao-do-email')).toBeNull();
  });

  it('não apresenta confirmação quando o código é diferente', () => {
    const cenario = CenarioDoFormularioDoCandidato.preparar();
    const confirmacao = provedor();
    TestBed.configureTestingModule({
      providers: [{ provide: CONFIRMACAO_DO_EMAIL_NO_FORMULARIO, useValue: confirmacao }],
    });
    const tela = cenario.montar(FORMULARIO_DE_DUAS_SECOES);
    expect(tela.querySelector('insc-confirmacao-do-email')).toBeNull();
  });

  it('não apresenta confirmação para campo oculto', () => {
    const cenario = CenarioDoFormularioDoCandidato.preparar();
    TestBed.configureTestingModule({
      providers: [{ provide: CONFIRMACAO_DO_EMAIL_NO_FORMULARIO, useValue: provedor() }],
    });
    const tela = cenario.montar({
      ...formulario,
      regras: {
        paginas: [
          {
            codigo: 'Inscricao:CONTATO',
            itens: [
              itemDasRegras('EMAIL_GOOGLE_BANCA', {
                exibicao: [[{ dado: 'OUTRO', operador: 'IGUAL', valor: 'SIM' }]],
              }),
            ],
          },
        ],
      },
    });
    expect(tela.querySelector('[data-campo="EMAIL_GOOGLE_BANCA"]')).toBeNull();
    expect(tela.querySelector('insc-confirmacao-do-email')).toBeNull();
  });

  it('apresenta confirmação depois do campo correspondente', () => {
    const cenario = CenarioDoFormularioDoCandidato.preparar();
    TestBed.configureTestingModule({
      providers: [{ provide: CONFIRMACAO_DO_EMAIL_NO_FORMULARIO, useValue: provedor() }],
    });
    const tela = cenario.montar(formulario);
    const campo = tela.querySelector('insc-campo-do-candidato[data-campo="EMAIL_GOOGLE_BANCA"]');
    expect(campo?.nextElementSibling?.tagName.toLowerCase()).toBe('insc-confirmacao-do-email');
    expect(tela.textContent).toContain('Aguardando confirmação');
  });

  it('encaminha as duas ações ao provedor', () => {
    const cenario = CenarioDoFormularioDoCandidato.preparar();
    const confirmacao = provedor();
    TestBed.configureTestingModule({
      providers: [{ provide: CONFIRMACAO_DO_EMAIL_NO_FORMULARIO, useValue: confirmacao }],
    });
    const tela = cenario.montar(formulario);
    const bloco = tela.querySelector('insc-confirmacao-do-email') as HTMLElement;
    (bloco.querySelector('button') as HTMLButtonElement).click();
    cenario.digitar(bloco.querySelector('input') as HTMLInputElement, '12345678');
    (bloco.querySelectorAll('button')[1] as HTMLButtonElement).click();
    expect(confirmacao.pedirCodigo).toHaveBeenCalledOnce();
    expect(confirmacao.confirmar).toHaveBeenCalledWith('12345678');
  });

  it('avisa a alteração e preserva a resposta do formulário', () => {
    const cenario = CenarioDoFormularioDoCandidato.preparar();
    const confirmacao = provedor();
    TestBed.configureTestingModule({
      providers: [{ provide: CONFIRMACAO_DO_EMAIL_NO_FORMULARIO, useValue: confirmacao }],
    });
    const tela = cenario.montar(formulario);
    cenario.digitar(
      tela.querySelector('[data-campo="EMAIL_GOOGLE_BANCA"] input') as HTMLInputElement,
      'teste@example.com',
    );
    expect(confirmacao.enderecoAlterado).toHaveBeenCalledWith('teste@example.com');
    expect(cenario.respostasDaUltimaSimulacao()['EMAIL_GOOGLE_BANCA']).toBe('teste@example.com');
  });
});
