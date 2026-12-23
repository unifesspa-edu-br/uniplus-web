import { ComponentFixture, TestBed } from '@angular/core/testing';
import { EstadoDaDesignacaoNaBancaCodigo } from '@uniplus/shared-data/selecao';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { IntegrantesDaBancaComponent } from './integrantes-da-banca.component';
import { PRESIDENCIA, SUPLENTE, composicao, designacao } from './bancas.testing';

const montagem = designacao({
  designacaoId: 'm',
  estado: { codigo: EstadoDaDesignacaoNaBancaCodigo.EM_MONTAGEM, rotulo: 'Em montagem' },
});
const titular = designacao({ designacaoId: 'p', ...PRESIDENCIA });
const substituicao = {
  id: 's',
  designacaoSubstituidaId: 'p',
  designacaoSubstitutaId: 'm',
  iniciadaEm: '2027-02-01T11:00:00Z',
  encerradaEm: '2027-03-01T11:00:00Z',
  registradaEm: '2027-01-20T11:00:00Z',
};

function encontrarBotao(elemento: HTMLElement, texto: string): HTMLButtonElement {
  const botao = Array.from(elemento.querySelectorAll('button')).find((item) =>
    item.textContent?.includes(texto),
  );
  if (!botao) throw new Error('Botão não encontrado: ' + texto);
  return botao;
}

describe('Motivos das ações da banca', () => {
  let fixture: ComponentFixture<IntegrantesDaBancaComponent>;
  const atualizar = () => fixture.detectChanges();
  const botao = (texto: string): HTMLButtonElement =>
    encontrarBotao(fixture.nativeElement as HTMLElement, texto);
  const texto = () => (fixture.nativeElement as HTMLElement).textContent ?? '';
  const motivo = (elemento: HTMLButtonElement) =>
    (fixture.nativeElement as HTMLElement).querySelector(
      '#' + elemento.getAttribute('aria-describedby'),
    );

  beforeEach(() => {
    fixture = TestBed.createComponent(IntegrantesDaBancaComponent);
    fixture.componentRef.setInput('idBase', 'banca-1');
    fixture.componentRef.setInput('nomeDaBanca', 'Teste');
    fixture.componentRef.setInput('podeDesignar', true);
    fixture.componentRef.setInput('composicao', composicao());
    atualizar();
  });

  function colocarEmMontagem(): void {
    fixture.componentRef.setInput('composicao', composicao([montagem]));
    atualizar();
  }

  it('explica a confirmação indisponível e recusa o clique', () => {
    const emitir = vi.fn();
    fixture.componentInstance.confirmar.subscribe(emitir);
    const alvo = botao('Confirmar composição');
    expect(alvo.hasAttribute('disabled')).toBe(false);
    expect(alvo.getAttribute('aria-disabled')).toBe('true');
    expect(motivo(alvo)?.textContent).toContain('Não há ninguém em montagem para confirmar.');
    alvo.click();
    expect(emitir).not.toHaveBeenCalled();
    colocarEmMontagem();
    expect(alvo.hasAttribute('aria-disabled')).toBe(false);
    expect(alvo.hasAttribute('aria-describedby')).toBe(false);
    alvo.click();
    expect(emitir).toHaveBeenCalledOnce();
  });

  it('mantém o botão indisponível focável', () => {
    document.body.appendChild(fixture.nativeElement);
    const alvo = botao('Confirmar composição');
    alvo.focus();
    expect(document.activeElement).toBe(alvo);
    fixture.nativeElement.remove();
  });

  it('explica a falta de composição confirmada e recusa substituição', () => {
    const emitir = vi.fn();
    fixture.componentInstance.substituir.subscribe(emitir);
    const alvo = botao('Registrar substituição');
    expect(alvo.getAttribute('aria-disabled')).toBe('true');
    expect(alvo.hasAttribute('disabled')).toBe(false);
    expect(motivo(alvo)?.textContent).toContain(
      'Confirme a composição da banca antes de registrar uma substituição.',
    );
    expect(texto()).not.toContain('Não há titular');
    alvo.click();
    expect(emitir).not.toHaveBeenCalled();
  });

  function designacaoComEstado(codigo: EstadoDaDesignacaoNaBancaCodigo) {
    return designacao({ designacaoId: 'x', estado: { codigo, rotulo: codigo } });
  }

  it.each([EstadoDaDesignacaoNaBancaCodigo.REVOGADA, EstadoDaDesignacaoNaBancaCodigo.EM_MONTAGEM])(
    'prioriza a falta de confirmação para designação %s',
    (codigo) => {
      fixture.componentRef.setInput('composicao', composicao([designacaoComEstado(codigo)]));
      atualizar();
      expect(motivo(botao('Registrar substituição'))?.textContent).toContain(
        'Confirme a composição da banca antes de registrar uma substituição.',
      );
    },
  );

  const suplente = designacao({ designacaoId: 'u', ...SUPLENTE });

  it('explica a falta de titular e recusa substituição', () => {
    const emitir = vi.fn();
    fixture.componentInstance.substituir.subscribe(emitir);
    fixture.componentRef.setInput('composicao', composicao([suplente]));
    atualizar();
    const alvo = botao('Registrar substituição');
    expect(motivo(alvo)?.textContent).toContain(
      'Não há titular com designação confirmada para ser substituído.',
    );
    expect(texto()).not.toContain('Confirme a composição da banca antes');
    alvo.click();
    expect(emitir).not.toHaveBeenCalled();
  });

  it('libera substituição quando existe titular confirmado, sem dados preenchidos', () => {
    const emitir = vi.fn();
    fixture.componentInstance.substituir.subscribe(emitir);
    fixture.componentRef.setInput('composicao', composicao([suplente]));
    atualizar();
    const alvo = botao('Registrar substituição');
    expect(alvo.getAttribute('aria-disabled')).toBe('true');
    fixture.componentRef.setInput('composicao', composicao([titular]));
    atualizar();
    expect(alvo.hasAttribute('aria-disabled')).toBe(false);
    expect(alvo.hasAttribute('aria-describedby')).toBe(false);
    alvo.click();
    expect(emitir).toHaveBeenCalledExactlyOnceWith({});
  });

  function prepararOcupada(): void {
    fixture.componentRef.setInput('composicao', composicao([montagem, titular], [substituicao]));
    fixture.componentRef.setInput('ocupada', true);
    atualizar();
  }

  const acoes = [
    ['Retirar', 'retirar', 'm'],
    ['Substituir', 'substituir', { substituida: 'p' }],
    ['Revogar', 'revogar', titular],
    ['Encerrar antes do prazo', 'anteciparFim', substituicao],
  ] as const;

  it.each(acoes)('bloqueia %s durante uma ação em andamento', (nome, evento) => {
    prepararOcupada();
    const emitir = vi.fn();
    fixture.componentInstance[evento].subscribe(emitir);
    const alvo = botao(nome);
    expect(alvo.getAttribute('aria-disabled')).toBe('true');
    expect(alvo.hasAttribute('disabled')).toBe(false);
    expect(alvo.getAttribute('aria-describedby')).toBe('banca-1-ocupada');
    expect(motivo(alvo)?.textContent).toContain('Aguarde a ação em andamento terminar.');
    alvo.click();
    expect(emitir).not.toHaveBeenCalled();
  });

  it('compartilha um único motivo para as ações em andamento', () => {
    prepararOcupada();
    expect((fixture.nativeElement as HTMLElement).querySelectorAll('#banca-1-ocupada').length).toBe(
      1,
    );
  });

  it.each(acoes)('libera %s quando termina a ação em andamento', (nome, evento, esperado) => {
    prepararOcupada();
    const emitir = vi.fn();
    fixture.componentInstance[evento].subscribe(emitir);
    const alvo = botao(nome);
    expect(motivo(alvo)?.textContent).toContain('Aguarde a ação em andamento terminar.');
    fixture.componentRef.setInput('ocupada', false);
    atualizar();
    expect(alvo.hasAttribute('aria-disabled')).toBe(false);
    expect(alvo.hasAttribute('aria-describedby')).toBe(false);
    expect(texto()).not.toContain('Aguarde a ação em andamento terminar.');
    alvo.click();
    expect(emitir).toHaveBeenCalledWith(esperado);
  });

  function montarOutraBanca(): ComponentFixture<IntegrantesDaBancaComponent> {
    const outra = TestBed.createComponent(IntegrantesDaBancaComponent);
    outra.componentRef.setInput('idBase', 'banca-2');
    outra.componentRef.setInput('nomeDaBanca', 'Outra');
    outra.componentRef.setInput('podeDesignar', true);
    outra.componentRef.setInput('composicao', composicao([titular], [substituicao]));
    outra.componentRef.setInput('ocupada', true);
    outra.detectChanges();
    return outra;
  }

  it('usa ids diferentes para duas bancas na página', () => {
    fixture.componentRef.setInput('composicao', composicao([titular], [substituicao]));
    fixture.componentRef.setInput('ocupada', true);
    atualizar();
    const outra = montarOutraBanca();
    document.body.append(fixture.nativeElement, outra.nativeElement);
    const ids = Array.from(document.querySelectorAll('[id]'), (elemento) => elemento.id);
    expect(new Set(ids).size).toBe(ids.length);
    fixture.nativeElement.remove();
    outra.nativeElement.remove();
    outra.destroy();
  });

  it.each(['banca-1', 'banca-2'])('associa os motivos à banca %s', (base) => {
    fixture.componentRef.setInput('idBase', base);
    fixture.componentRef.setInput('composicao', composicao([titular], [substituicao]));
    fixture.componentRef.setInput('ocupada', true);
    atualizar();
    const confirmar = botao('Confirmar composição');
    expect(confirmar.getAttribute('aria-describedby')).toBe(`${base}-motivo-da-confirmacao`);
    expect(motivo(confirmar)?.textContent).toContain('Não há ninguém em montagem para confirmar.');
    ['Revogar', 'Encerrar antes do prazo'].forEach((nome) => {
      const alvo = botao(nome);
      expect(alvo.getAttribute('aria-describedby')).toBe(`${base}-ocupada`);
      expect(motivo(alvo)?.textContent).toContain('Aguarde a ação em andamento terminar.');
    });
  });
});
