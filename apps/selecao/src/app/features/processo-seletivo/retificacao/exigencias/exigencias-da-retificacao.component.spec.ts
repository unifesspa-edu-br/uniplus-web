import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { CatalogoDeDocumentos } from '../../wizard/passos/cronograma/catalogos/catalogo-de-documentos.service';
import { LeituraDaVersaoVigente } from '../leitura-da-versao-vigente.service';
import { PermissaoDeEnviarARetificacao } from '../permissao-de-enviar-a-retificacao';
import { RetificacaoEmEdicao } from '../retificacao-em-edicao';
import { baseDaRetificacao } from '../retificacao.testing';
import { ExigenciasDaRetificacaoComponent } from './exigencias-da-retificacao.component';
import { VersoesAnteriores } from './versoes-anteriores.service';

function preparar() {
  const estado = signal<import('./versoes-anteriores.service').EstadoDasVersoesAnteriores>({
    estado: 'naoLido',
  });
  const ler = vi.fn();
  TestBed.configureTestingModule({
    imports: [ExigenciasDaRetificacaoComponent],
    providers: [
      RetificacaoEmEdicao,
      { provide: LeituraDaVersaoVigente, useValue: { estado: signal({ estado: 'fechada' }) } },
      { provide: VersoesAnteriores, useValue: { estado, ler } },
      { provide: PermissaoDeEnviarARetificacao, useValue: { podeEnviar: signal(true) } },
    ],
  });
  TestBed.overrideComponent(ExigenciasDaRetificacaoComponent, {
    set: {
      providers: [
        {
          provide: CatalogoDeDocumentos,
          useValue: { carregar: vi.fn(), tiposDocumento: signal([]) },
        },
      ],
    },
  });
  const edicao = TestBed.inject(RetificacaoEmEdicao);
  edicao.abrir(baseDaRetificacao());
  const tela = TestBed.createComponent(ExigenciasDaRetificacaoComponent);
  tela.detectChanges();
  return { tela, edicao, estado, ler };
}

describe('Exigências da retificação', () => {
  it('lê somente ao abrir e relê quando a base muda', () => {
    const { tela, edicao, ler } = preparar();
    expect(ler).not.toHaveBeenCalled();
    tela.nativeElement.querySelector('button').click();
    tela.detectChanges();
    expect(ler).toHaveBeenCalledTimes(1);
    edicao.trocarBase(baseDaRetificacao('Nova', 4));
    tela.detectChanges();
    expect(ler).toHaveBeenCalledTimes(2);
    expect(tela.nativeElement.textContent).toContain('deixa de contar, mas não é apagado');
  });
  it('não repete a leitura ao reabrir quando já foi lida ou falhou', () => {
    const { tela, estado, ler } = preparar();
    const botao = tela.nativeElement.querySelector('button');
    botao.click();
    tela.detectChanges();
    estado.set({ estado: 'lido', documentos: [] });
    botao.click();
    tela.detectChanges();
    botao.click();
    tela.detectChanges();
    estado.set({ estado: 'falha', mensagem: 'Falha fictícia' });
    botao.click();
    tela.detectChanges();
    botao.click();
    tela.detectChanges();
    expect(ler).toHaveBeenCalledTimes(1);
  });
  it('mostra falha e oferece nova tentativa', () => {
    const { tela, estado, ler } = preparar();
    tela.nativeElement.querySelector('button').click();
    tela.detectChanges();
    estado.set({ estado: 'falha', mensagem: 'Falha de leitura' });
    tela.detectChanges();
    expect(tela.nativeElement.textContent).toContain('Falha de leitura');
    const botoes = tela.nativeElement.querySelectorAll('button');
    botoes[1].click();
    expect(ler).toHaveBeenCalledTimes(2);
  });
});
