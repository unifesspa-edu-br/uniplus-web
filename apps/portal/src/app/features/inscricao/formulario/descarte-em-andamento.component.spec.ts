import { computed, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { expect, it, vi } from 'vitest';
import { AnuncioDaInscricao } from './anuncio-da-inscricao';
import { DescarteDasAlteracoesDeArquivos } from './descarte-das-alteracoes-de-arquivos';
import { DescarteDasAlteracoesDeArquivosComponent } from './descarte-das-alteracoes-de-arquivos.component';
import { GravacaoDaInscricao } from './gravacao-da-inscricao';

function criarEnvioPendente() {
  const ocupado = signal(false);
  let concluir!: () => void;
  const envio = {
    ocupado,
    descartarAlteracoes: vi.fn(async () => {
      ocupado.set(true);
      await new Promise<void>((resolve) => {
        concluir = resolve;
      });
      ocupado.set(false);
      return { ok: true as const };
    }),
  };
  return { envio, concluir: () => concluir() };
}

function montarDescarteEmAndamento() {
  const { envio, concluir } = criarEnvioPendente();
  TestBed.configureTestingModule({
    providers: [
      {
        provide: GravacaoDaInscricao,
        useValue: { bloqueada: computed(() => envio.ocupado()), envioDeDocumentos: () => envio },
      },
      AnuncioDaInscricao,
    ],
  });
  const fixture = TestBed.createComponent(DescarteDasAlteracoesDeArquivosComponent);
  fixture.detectChanges();
  const servico = fixture.debugElement.injector.get(DescarteDasAlteracoesDeArquivos);
  const chamada = servico.descartar();
  fixture.detectChanges();
  const tela = fixture.nativeElement as HTMLElement;
  const botao = tela.querySelector('button') as HTMLButtonElement;
  return { servico, tela, botao, concluir, chamada };
}

it('não anuncia espera pelo envio enquanto descarta os arquivos', async () => {
  const { servico, tela, botao, concluir, chamada } = montarDescarteEmAndamento();
  expect(servico.indisponivel()).toBe(false);
  expect(tela.textContent).not.toContain('Aguarde o fim do envio em andamento.');
  expect(botao.getAttribute('aria-disabled')).toBe('true');
  expect(botao.hasAttribute('aria-describedby')).toBe(false);
  expect(botao.getAttribute('aria-busy')).toBe('true');
  expect(botao.textContent).toContain('Descartando…');
  concluir();
  await chamada;
});
