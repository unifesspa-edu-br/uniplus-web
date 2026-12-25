import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { PendenciasDaInscricaoComponent } from './pendencias-da-inscricao.component';

const seletorControle = '#inscricao-pendencias-titulo .recolhivel__alternar';
const seletorCorpo = '#inscricao-pendencias-titulo .recolhivel__corpo';

const pendenciasDeTeste = ['Nome', 'Data', 'Endereço'].map((rotulo) => ({
  chave: rotulo,
  titulo: 'Dados',
  campo: rotulo,
  rotulo,
  naConfirmacao: false,
  semResposta: true,
  formularioCodigo: 'A',
  formularioTitulo: 'Cadastro',
}));

const RECUSA_GERAL = {
  chave: 'geral',
  campo: '',
  mensagem: 'Envie o laudo médico.',
  destino: { tipo: 'sem-localizacao' as const },
  formularioCodigo: 'A',
  formularioTitulo: 'Cadastro',
  rotulo: null,
};

function conferirListaFechada(tela: HTMLElement, botao: HTMLButtonElement): void {
  expect(botao.getAttribute('aria-expanded')).toBe('false');
  expect(tela.querySelector(seletorCorpo)?.hasAttribute('hidden')).toBe(true);
}

function conferirListaAberta(fixture: ComponentFixture<PendenciasDaInscricaoComponent>): void {
  const navegar = vi.fn();
  fixture.componentInstance.irAPendencia.subscribe(navegar);
  const tela = fixture.nativeElement as HTMLElement;
  const botao = tela.querySelector(seletorControle) as HTMLButtonElement;
  botao.click();
  fixture.detectChanges();
  expect(botao.getAttribute('aria-expanded')).toBe('true');
  expect(tela.querySelector(seletorCorpo)?.hasAttribute('hidden')).toBe(false);
  const itens = tela.querySelectorAll<HTMLButtonElement>('#inscricao-pendencias-lista button');
  expect(itens).toHaveLength(3);
  itens[1].click();
  expect(navegar).toHaveBeenCalledWith(pendenciasDeTeste[1]);
  expect(tela.querySelector('[aria-live], [role=alert], [role=status]')).toBeNull();
}

describe('pendências da inscrição', () => {
  it('mostra o motivo, o curso e cada recusa uma vez, sem região de anúncio', () => {
    const fixture = TestBed.createComponent(PendenciasDaInscricaoComponent);
    const recusas = ['Nome', 'Data'].map((rotulo) => ({
      chave: rotulo,
      campo: rotulo,
      mensagem: `Corrija ${rotulo}.`,
      destino: { tipo: 'campo' as const },
      formularioCodigo: 'INSCRICAO',
      formularioTitulo: 'Inscrição',
      rotulo,
    }));
    fixture.componentRef.setInput('motivo', 'Escolha o curso.');
    fixture.componentRef.setInput('semCurso', true);
    fixture.componentRef.setInput('recusas', recusas);
    fixture.componentRef.setInput('comVariosFormularios', true);
    const curso = vi.fn();
    const recusa = vi.fn();
    fixture.componentInstance.irAoCurso.subscribe(curso);
    fixture.componentInstance.irARecusa.subscribe(recusa);
    fixture.detectChanges();
    const tela = fixture.nativeElement as HTMLElement;
    expect(tela.querySelectorAll('#inscricao-motivo-envio')).toHaveLength(1);
    expect(tela.textContent?.match(/Escolha o curso\./g)).toHaveLength(1);
    expect(tela.querySelector('#inscricao-recusas-titulo')?.tagName).toBe('H2');
    expect(tela.textContent).toContain('O servidor recusou 2 respostas');
    for (const item of recusas)
      expect(tela.textContent?.match(new RegExp(item.mensagem, 'g'))).toHaveLength(1);
    expect(tela.querySelector('[role="alert"], [aria-live]')).toBeNull();
    tela.querySelector<HTMLButtonElement>('#inscricao-motivo-envio button')?.click();
    tela.querySelectorAll<HTMLButtonElement>('#inscricao-recusas-titulo + ul button')[1].click();
    expect(curso).toHaveBeenCalledOnce();
    expect(recusa).toHaveBeenCalledWith(recusas[1]);
    fixture.destroy();
  });
  it('mostra o motivo como orientação até o candidato tentar enviar', () => {
    const fixture = TestBed.createComponent(PendenciasDaInscricaoComponent);
    fixture.componentRef.setInput('motivo', 'Escolha o curso.');
    fixture.detectChanges();
    const motivo = (fixture.nativeElement as HTMLElement).querySelector('#inscricao-motivo-envio');
    expect(motivo?.classList).toContain('inscricao-motivo--orientacao');
    expect(motivo?.textContent).toContain('Escolha o curso.');
    fixture.componentRef.setInput('comoErro', true);
    fixture.detectChanges();
    expect(motivo?.classList).not.toContain('inscricao-motivo--orientacao');
    fixture.destroy();
  });
  it('apresenta recusas intercaladas na ordem e navega às seções pendentes', () => {
    const fixture = TestBed.createComponent(PendenciasDaInscricaoComponent);
    const localizada = (campo: string) => ({
      chave: campo,
      campo,
      mensagem: campo,
      destino: { tipo: 'campo' as const },
      formularioCodigo: 'A',
      formularioTitulo: 'Cadastro',
      rotulo: campo,
    });
    const geral = {
      ...localizada('geral'),
      campo: '',
      destino: { tipo: 'sem-localizacao' as const },
    };
    const pendencia = {
      chave: 'dados',
      titulo: 'Dados',
      campo: 'nome',
      rotulo: 'Nome',
      naConfirmacao: false,
      semResposta: true,
      formularioCodigo: 'A',
      formularioTitulo: 'Cadastro',
    };
    fixture.componentRef.setInput('recusas', [localizada('Primeira'), geral, localizada('Última')]);
    const outra = { ...pendencia, campo: 'data', rotulo: 'Data' };
    fixture.componentRef.setInput('pendencias', [pendencia, outra]);
    fixture.componentRef.setInput('comVariosFormularios', true);
    const navegar = vi.fn();
    fixture.componentInstance.irAPendencia.subscribe(navegar);
    fixture.detectChanges();
    const tela = fixture.nativeElement as HTMLElement;
    const itens = [...tela.querySelectorAll('#inscricao-recusas-titulo + ul li')];
    expect(itens.map((item) => item.textContent?.replace(/\s+/g, ' ').trim())).toEqual([
      'Cadastro: — Primeira: Primeira',
      'Resposta recusada: geral',
      'Cadastro: — Última: Última',
    ]);
    expect(itens[1].querySelector('[role="alert"]')).not.toBeNull();
    tela.querySelector<HTMLButtonElement>(seletorControle)?.click();
    fixture.detectChanges();
    const botao = tela.querySelector<HTMLButtonElement>('#inscricao-pendencias-lista button');
    expect(botao?.textContent).toContain('Dados: Nome');
    expect(botao?.classList.contains('btn--quebrar-linha')).toBe(true);
    botao?.click();
    const botoes = tela.querySelectorAll<HTMLButtonElement>('#inscricao-pendencias-lista button');
    expect(botoes).toHaveLength(2);
    expect(botoes[1].textContent).toContain('Dados: Data');
    botoes[1].click();
    expect(navegar).toHaveBeenNthCalledWith(1, pendencia);
    expect(navegar).toHaveBeenNthCalledWith(2, outra);
    fixture.destroy();
  });

  it('recolhe e expande as pendências sem anunciar e navega ao item escolhido', () => {
    const fixture = TestBed.createComponent(PendenciasDaInscricaoComponent);
    fixture.componentRef.setInput('pendencias', pendenciasDeTeste);
    fixture.detectChanges();
    const tela = fixture.nativeElement as HTMLElement;
    const botao = tela.querySelector(seletorControle) as HTMLButtonElement;
    expect(botao.textContent).toContain('Faltam 3 respostas');
    conferirListaFechada(tela, botao);
    conferirListaAberta(fixture);
    botao.click();
    fixture.detectChanges();
    conferirListaFechada(tela, botao);
    fixture.componentRef.setInput('pendencias', [pendenciasDeTeste[0]]);
    fixture.detectChanges();
    expect(botao.textContent).toContain('Falta 1 resposta');
    fixture.destroy();
  });

  it('leva o foco ao resumo uma vez por resposta da API, não a cada vez que ele reaparece', async () => {
    const fixture = TestBed.createComponent(PendenciasDaInscricaoComponent);
    const fora = document.body.appendChild(document.createElement('input'));
    const resumo = (): HTMLElement | null =>
      (fixture.nativeElement as HTMLElement).querySelector('section');
    const mostrar = async (recusas: readonly unknown[], entrega: unknown): Promise<void> => {
      fixture.componentRef.setInput('recusas', recusas);
      fixture.componentRef.setInput('entregaSemFormulario', entrega);
      await fixture.whenStable();
    };
    const resposta = {};
    await mostrar([RECUSA_GERAL], resposta);
    expect(document.activeElement).toBe(resumo());

    fora.focus();
    await mostrar([], resposta);
    await mostrar([RECUSA_GERAL], resposta);
    expect(document.activeElement).toBe(fora);

    await mostrar([RECUSA_GERAL], {});
    expect(document.activeElement).toBe(resumo());
    fora.remove();
    fixture.destroy();
  });

  it('mantém o host vazio sem pendências ou recusas', () => {
    const fixture = TestBed.createComponent(PendenciasDaInscricaoComponent);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).matches(':empty')).toBe(true);
    fixture.destroy();
  });
});
