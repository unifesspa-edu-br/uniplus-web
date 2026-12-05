import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { AcoesDaInscricaoComponent } from './acoes-da-inscricao.component';

describe('ações da inscrição', () => {
  it.each([
    ['gravação bloqueada', true, true],
    ['pendência fora do curso', false, false],
  ])('não envia com %s', (_motivo, bloqueada, semCurso) => {
    const fixture = TestBed.createComponent(AcoesDaInscricaoComponent);
    fixture.componentRef.setInput('bloqueada', bloqueada);
    fixture.componentRef.setInput('semCurso', semCurso);
    fixture.componentRef.setInput('motivoDoEnvioBloqueado', 'Falta corrigir um item.');
    const emitir = vi.fn();
    fixture.componentInstance.enviar.subscribe(emitir);
    fixture.detectChanges();
    const botao = fixture.nativeElement.querySelector('.btn--primary') as HTMLButtonElement;
    expect(botao.getAttribute('aria-disabled')).toBe('true');
    botao.click();
    expect(emitir).not.toHaveBeenCalled();
    fixture.destroy();
  });

  function montar(entradas: Record<string, unknown>) {
    const fixture = TestBed.createComponent(AcoesDaInscricaoComponent);
    Object.entries(entradas).forEach(([nome, valor]) => fixture.componentRef.setInput(nome, valor));
    const emitir = vi.fn();
    fixture.componentInstance.enviar.subscribe(emitir);
    fixture.detectChanges();
    const tela = fixture.nativeElement as HTMLElement;
    const botao = tela.querySelector('.btn--primary') as HTMLButtonElement;
    return { fixture, tela, botao, emitir };
  }

  function iniciarGravacao(indice: number) {
    const { fixture, tela } = montar({});
    const botoes = tela.querySelectorAll<HTMLButtonElement>('.inscricao-acoes button');
    botoes[indice].click();
    fixture.componentRef.setInput('bloqueada', true);
    fixture.componentRef.setInput('operacao', 'salvando');
    fixture.detectChanges();
    return { fixture, tela, botoes };
  }

  function conferirSemGravacao(tela: HTMLElement, botoes: NodeListOf<HTMLButtonElement>) {
    expect(tela.querySelector('[role="status"]')?.textContent?.trim()).toBe('');
    expect(botoes[0].textContent?.trim()).toBe('Salvar rascunho');
    expect(botoes[1].textContent?.trim()).toBe('Salvar rascunho e sair');
  }

  it('esquece o botão anterior e recusa outro clique após a gravação', () => {
    const { fixture, tela, botoes } = iniciarGravacao(0);
    const sair = vi.fn();
    fixture.componentInstance.salvarESair.subscribe(sair);
    fixture.componentRef.setInput('operacao', null);
    fixture.detectChanges();
    conferirSemGravacao(tela, botoes);
    botoes[1].click();
    expect(sair).not.toHaveBeenCalled();
    fixture.componentRef.setInput('operacao', 'salvando');
    fixture.detectChanges();
    conferirSemGravacao(tela, botoes);
    fixture.destroy();
  });

  it.each([
    [0, 'Salvando o rascunho…', 'Salvar rascunho e sair'],
    [1, 'Salvando e saindo…', 'Salvar rascunho'],
  ])('identifica somente o botão de rascunho acionado (%i)', (indice, texto, outroNome) => {
    const { fixture, botoes } = iniciarGravacao(indice);
    const acionado = botoes[indice];
    const outro = botoes[1 - indice];
    expect(acionado.textContent?.trim()).toBe(texto);
    expect(acionado.getAttribute('aria-busy')).toBe('true');
    expect(outro.textContent?.trim()).toBe(outroNome);
    expect(outro.getAttribute('aria-disabled')).toBe('true');
    expect(outro.getAttribute('aria-busy')).toBeNull();
    expect(outro.disabled).toBe(false);
    outro.focus();
    expect(document.activeElement).toBe(outro);
    fixture.destroy();
  });

  it.each([
    [0, 'Salvando o rascunho…'],
    [1, 'Salvando e saindo…'],
  ])('anuncia a gravação %i e limpa a região ao terminar', (indice, texto) => {
    const { fixture, tela } = iniciarGravacao(indice);
    const status = tela.querySelector('[role="status"][aria-live="polite"]');
    expect(status?.textContent?.trim()).toBe(texto);
    fixture.componentRef.setInput('operacao', null);
    fixture.detectChanges();
    expect(status?.textContent?.trim()).toBe('');
    fixture.destroy();
  });

  it.each([0, 1])('não registra o botão %i quando o clique é recusado', (indice) => {
    const { fixture, tela } = montar({ bloqueada: true });
    const botoes = tela.querySelectorAll<HTMLButtonElement>('.inscricao-acoes button');
    botoes[indice].click();
    fixture.componentRef.setInput('operacao', 'salvando');
    fixture.detectChanges();
    expect(botoes[indice].getAttribute('aria-busy')).toBeNull();
    expect(tela.querySelector('[role="status"]')?.textContent?.trim()).toBe('');
    expect(botoes[0].textContent?.trim()).toBe('Salvar rascunho');
    expect(botoes[1].textContent?.trim()).toBe('Salvar rascunho e sair');
    fixture.destroy();
  });

  it('mantém a região de status vazia durante o envio e após a inscrição enviada', () => {
    const { fixture, tela } = montar({ operacao: 'enviando', enviada: true });
    expect(tela.querySelector('[role="status"]')?.textContent?.trim()).toBe('');
    fixture.destroy();
  });

  it('impede o envio por pendência e o explica só a quem usa leitor de tela', () => {
    const { fixture, tela, botao, emitir } = montar({ faltaCorrigir: true });
    expect(tela.querySelector('#inscricao-motivo-envio')).toBeNull();
    expect(botao.getAttribute('aria-describedby')).toBe('inscricao-pendencias-envio');
    const explicacao = tela.querySelector('#inscricao-pendencias-envio');
    expect(explicacao?.textContent).toContain(
      'Há campos a corrigir. Volte às seções pelo indicador',
    );
    expect(explicacao?.textContent).toContain('o foco vai ao primeiro campo pendente');
    expect(explicacao?.textContent).not.toMatch(/\d/);
    expect(botao.getAttribute('aria-disabled')).toBe('true');
    botao.click();
    expect(emitir).not.toHaveBeenCalled();
    fixture.destroy();
  });

  it('com pendência e sem curso o envio segue disponível e as duas explicações o descrevem', () => {
    const { fixture, tela, botao } = montar({
      faltaCorrigir: true,
      semCurso: true,
      motivoDoEnvioBloqueado: 'Escolha o curso.',
    });
    expect(botao.getAttribute('aria-disabled')).toBeNull();
    expect(botao.getAttribute('aria-describedby')?.split(' ')).toEqual([
      'inscricao-motivo-envio',
      'inscricao-pendencias-envio',
      'inscricao-ir-ao-curso',
    ]);
    expect(tela.querySelector('#inscricao-pendencias-envio')?.textContent).not.toContain(
      'indispon',
    );
    fixture.destroy();
  });

  it('associa o aviso ao envio e apresenta as ações em ordem', () => {
    const fixture = TestBed.createComponent(AcoesDaInscricaoComponent);
    fixture.componentRef.setInput('motivoDoEnvioBloqueado', 'Faltam respostas.');
    fixture.detectChanges();
    const secao = fixture.nativeElement.querySelector(
      'section.inscricao-fechamento',
    ) as HTMLElement;
    const botoes = secao.querySelectorAll('.inscricao-acoes button');
    expect(secao.getAttribute('aria-labelledby')).toBe('inscricao-fechamento-titulo');
    expect(secao.querySelector('h2')?.textContent).toContain('Concluir a inscrição');
    expect(botoes[0].textContent).toContain('Salvar rascunho');
    expect(botoes[1].textContent).toContain('Salvar rascunho e sair');
    expect(botoes[2].textContent).toContain('Enviar inscrição');
    expect(botoes[2].getAttribute('aria-describedby')).toContain('inscricao-motivo-envio');
    expect(botoes[2].getAttribute('aria-disabled')).toBe('true');
    fixture.destroy();
  });

  it('permite quebrar a linha do botão de recusa', () => {
    const fixture = TestBed.createComponent(AcoesDaInscricaoComponent);
    fixture.componentRef.setInput('comVariosFormularios', true);
    fixture.componentRef.setInput('recusas', [
      {
        campo: 'NOME',
        mensagem: 'Confira a resposta.',
        destino: { tipo: 'campo' },
        formularioCodigo: 'INSCRICAO',
        formularioTitulo: 'Dados da inscrição',
        rotulo: 'Nome completo',
      },
    ]);
    fixture.detectChanges();
    const botao = fixture.nativeElement.querySelector(
      '#inscricao-recusas-titulo + ul button',
    ) as HTMLButtonElement;
    const titulo = fixture.nativeElement.querySelector('#inscricao-recusas-titulo') as HTMLElement;
    expect(titulo.tagName).toBe('H3');
    expect(botao.classList).toContain('btn--quebrar-linha');
    expect(botao.textContent).toContain('Confira a resposta.');
    fixture.destroy();
  });
});
