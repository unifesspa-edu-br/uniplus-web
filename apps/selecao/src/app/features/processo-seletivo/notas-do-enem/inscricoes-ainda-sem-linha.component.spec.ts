import { afterEach, describe, expect, it } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { DIREITO, FERNANDA, MEDICINA } from '../../inscricoes/inscricoes-do-processo.testing';
import { atualizar, conferirColunas, configurar, ROTA } from './inscricoes-ainda-sem-linha.testing';

describe('Inscrições ainda sem linha', () => {
  afterEach(() => TestBed.resetTestingModule());

  it('anuncia o carregamento e marca a região ocupada até a resposta', async () => {
    const { fixture, controller } = configurar();
    await atualizar(fixture);
    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('[aria-busy="true"]')).not.toBeNull();
    expect(host.querySelector('[role="status"]')?.textContent).toContain('Carregando');
    controller.expectOne((r) => r.url === ROTA).flush([]);
    await atualizar(fixture);
    expect(host.querySelector('[aria-busy="true"]')).toBeNull();
    expect(host.querySelector('[role="status"]')?.textContent ?? '').not.toContain('Carregando');
    controller.verify();
  });

  it('informa quando a edição não está disponível', async () => {
    const { fixture, controller } = configurar();
    await atualizar(fixture);
    controller
      .expectOne((r) => r.url === ROTA)
      .flush(null, { status: 404, statusText: 'Não encontrado' });
    await atualizar(fixture);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'A edição não está disponível.',
    );
    controller.verify();
  });

  it('mostra campos presentes, CPF da API e total', async () => {
    const { fixture, controller } = configurar();
    await atualizar(fixture);
    controller
      .expectOne((r) => r.url === ROTA)
      .flush([FERNANDA], { headers: { 'X-Total-Count': '1' } });
    await atualizar(fixture);
    const host = fixture.nativeElement as HTMLElement;
    expect(host.textContent).toContain('Total de inscrições: 1');
    expect(host.textContent).toContain(FERNANDA.cpf?.valor);
    expect(host.querySelectorAll('th')).toHaveLength(4);
    expect(host.querySelectorAll('td')).toHaveLength(4);
    expect(host.querySelector('ui-dado-revelavel')).toBeNull();
    controller.verify();
  });

  it('omite campos ausentes e não inventa total', async () => {
    const { fixture, controller } = configurar();
    await atualizar(fixture);
    controller.expectOne((r) => r.url === ROTA).flush([{ id: FERNANDA.id }]);
    await atualizar(fixture);
    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('table')).toBeNull();
    expect(host.textContent).not.toMatch(/Total de inscrições|oculto|omitido/);
    controller.verify();
  });

  it.each([
    ['número', { numeroInscricao: FERNANDA.numeroInscricao }, ['Inscrição']],
    ['nome', { nome: FERNANDA.nome }, ['Nome']],
    ['CPF', { cpf: FERNANDA.cpf }, ['Nome', 'CPF']],
    ['cursos', { ofertas: FERNANDA.ofertas }, ['Cursos']],
    ['nome e CPF', { nome: FERNANDA.nome, cpf: FERNANDA.cpf }, ['Nome', 'CPF']],
    ['nenhuma coluna', {}, []],
  ])('apresenta somente as colunas disponíveis: %s', async (_descricao, campos, cabecalhos) => {
    const { fixture, controller } = configurar();
    await atualizar(fixture);
    controller
      .expectOne((r) => r.url === ROTA)
      .flush([{ id: FERNANDA.id, ...campos }], {
        headers: { 'X-Total-Count': '1' },
      });
    await atualizar(fixture);
    const textos = cabecalhos.map((coluna) => {
      if (coluna === 'Nome') return 'nome' in campos ? FERNANDA.nome?.valor : 'Nome não informado';
      if (coluna === 'CPF') return FERNANDA.cpf?.valor;
      if (coluna === 'Inscrição') return FERNANDA.numeroInscricao;
      return `${MEDICINA}${DIREITO}`;
    });
    conferirColunas(fixture.nativeElement as HTMLElement, cabecalhos, textos as string[]);
    controller.verify();
  });

  it('apresenta o CPF exatamente como recebido, sem botão de revelar', async () => {
    const { fixture, controller } = configurar();
    await atualizar(fixture);
    controller.expectOne((r) => r.url === ROTA).flush([{ id: FERNANDA.id, cpf: FERNANDA.cpf }]);
    await atualizar(fixture);
    const host = fixture.nativeElement as HTMLElement;
    expect(host.querySelector('tbody td[data-label=CPF]')?.textContent?.trim()).toBe(
      FERNANDA.cpf?.valor,
    );
    expect(host.querySelector('ui-dado-revelavel')).toBeNull();
    expect(
      Array.from(host.querySelectorAll('button')).some((botao) =>
        /revelar/i.test(botao.textContent ?? ''),
      ),
    ).toBe(false);
    controller.verify();
  });

  it('apresenta vazio sem tabela', async () => {
    const { fixture, controller } = configurar();
    await atualizar(fixture);
    controller.expectOne((r) => r.url === ROTA).flush([]);
    await atualizar(fixture);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Nenhuma inscrição sem linha nesta edição',
    );
    expect((fixture.nativeElement as HTMLElement).querySelector('table')).toBeNull();
    controller.verify();
  });
  it('oferece nova tentativa quando a leitura falha', async () => {
    const { fixture, controller } = configurar();
    await atualizar(fixture);
    controller.expectOne((r) => r.url === ROTA).flush(null, { status: 500, statusText: 'Erro' });
    await atualizar(fixture);
    const botao = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('button'),
    ).find((item) => item.textContent?.includes('Tentar novamente'));
    expect(botao).toBeDefined();
    botao?.click();
    await atualizar(fixture);
    controller.expectOne((r) => r.url === ROTA).flush([]);
    await atualizar(fixture);
    controller.verify();
  });
});
