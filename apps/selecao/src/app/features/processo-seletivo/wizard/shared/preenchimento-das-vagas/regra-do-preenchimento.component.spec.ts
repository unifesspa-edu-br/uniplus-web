import { TestBed } from '@angular/core/testing';
import { ɵresolveComponentResources as resolverRecursos } from '@angular/core';
import { TipoRegraCodigo, type RegraCatalogoDto } from '@uniplus/shared-data/selecao';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RegraDoPreenchimentoComponent } from './regra-do-preenchimento.component';
import template from './regra-do-preenchimento.component.html?raw';

const regra: RegraCatalogoDto = {
  codigo: 'A',
  versao: '1',
  rotulo: 'Regra A',
  baseLegal: 'Lei A',
  hash: '',
  tipo: { codigo: TipoRegraCodigo.REGRA_OCUPACAO_VAGAS, rotulo: '' },
  declaracaoDaRegra: {},
  invariantes: {},
  modalidadesAdmitidas: null,
  ramoDaDistribuicao: null,
};
const outra = { ...regra, versao: '2', rotulo: '' };

function montar(opcoes: readonly RegraCatalogoDto[] = []) {
  const f = TestBed.createComponent(RegraDoPreenchimentoComponent);
  f.componentRef.setInput('legenda', 'Regra de ocupação');
  f.componentRef.setInput('opcoes', opcoes);
  f.detectChanges();
  return f;
}

describe('RegraDoPreenchimentoComponent', () => {
  beforeEach(async () => {
    await resolverRecursos(() => Promise.resolve(template));
    await TestBed.configureTestingModule({
      imports: [RegraDoPreenchimentoComponent],
    }).compileComponents();
  });
  it('permite escolher ou retirar a única regra opcional', () => {
    const f = montar([regra]);
    f.componentRef.setInput('aceitaSemRegra', true);
    f.detectChanges();
    const receber = vi.fn();
    f.componentInstance.escolher.subscribe(receber);
    const campos: NodeListOf<HTMLInputElement> = f.nativeElement.querySelectorAll('input');
    expect(campos).toHaveLength(2);
    expect(campos[1].checked).toBe(true);
    expect(f.nativeElement.textContent).toContain('Sem regra de momento');
    campos[0].click();
    expect(receber).toHaveBeenCalledWith({ codigo: 'A', versao: '1' });
    f.componentRef.setInput('escolhida', { codigo: 'A', versao: '1' });
    f.detectChanges();
    campos[1].click();
    expect(receber).toHaveBeenCalledWith(null);
  });
  it('avisa quando não há regra', () => {
    const f = montar();
    expect(f.nativeElement.textContent).toContain('Nenhuma regra do catálogo serve');
  });
  it('permite retirar o momento gravado indisponível sem opções', () => {
    const f = montar();
    f.componentRef.setInput('mostraOpcaoUnica', false);
    f.componentRef.setInput('aceitaSemRegra', true);
    f.componentRef.setInput('escolhida', { codigo: 'M', versao: '1' });
    f.detectChanges();
    const receber = vi.fn();
    f.componentInstance.escolher.subscribe(receber);
    const campos: NodeListOf<HTMLInputElement> = f.nativeElement.querySelectorAll('input');
    expect(campos).toHaveLength(1);
    expect(campos[0].checked).toBe(false);
    expect(f.nativeElement.textContent).toContain('Sem regra de momento');
    campos[0].click();
    expect(receber).toHaveBeenCalledWith(null);
  });
  it.each([false, true])('mantém aviso sem opções com exibição única %s', (mostra) => {
    const f = montar();
    f.componentRef.setInput('mostraOpcaoUnica', mostra);
    f.componentRef.setInput('aceitaSemRegra', true);
    f.componentRef.setInput('escolhida', mostra ? { codigo: 'M', versao: '1' } : null);
    f.detectChanges();
    expect(f.nativeElement.querySelector('input')).toBeNull();
    expect(f.nativeElement.textContent).toContain('Nenhuma regra do catálogo serve');
  });
  it('mostra a opção única sem emitir escolha', () => {
    const f = montar([regra]);
    const receber = vi.fn();
    f.componentInstance.escolher.subscribe(receber);
    f.detectChanges();
    expect(f.nativeElement.textContent).toContain('Regra A — versão 1');
    expect(f.nativeElement.textContent).toContain('Lei A');
    expect(f.nativeElement.querySelector('input')).toBeNull();
    expect(receber).not.toHaveBeenCalled();
  });
  it('não apresenta a opção única como escolhida quando essa exibição está desativada', () => {
    const f = montar([regra]);
    f.componentRef.setInput('mostraOpcaoUnica', false);
    f.detectChanges();
    expect(f.nativeElement.textContent).toContain('Não informada');
    expect(f.nativeElement.textContent).not.toContain('Regra A — versão 1');
    f.componentRef.setInput('escolhida', { codigo: 'A', versao: '1' });
    f.detectChanges();
    expect(f.nativeElement.textContent).toContain('Regra A — versão 1');
  });
  it('mostra versões distintas e emite a escolha', () => {
    const f = montar([regra, outra]);
    const receber = vi.fn();
    f.componentInstance.escolher.subscribe(receber);
    const campos: NodeListOf<HTMLInputElement> = f.nativeElement.querySelectorAll('input');
    expect(campos.length).toBe(2);
    expect(f.nativeElement.textContent).toContain('A · versão 2');
    campos[1].click();
    expect(receber).toHaveBeenCalledWith({ codigo: 'A', versao: '2' });
  });
  it('permite substituir regra indisponível pela única opção', () => {
    const f = montar([regra]);
    f.componentRef.setInput('mostraOpcaoUnica', false);
    f.componentRef.setInput('escolhida', { codigo: 'A', versao: '0' });
    f.detectChanges();
    const receber = vi.fn();
    f.componentInstance.escolher.subscribe(receber);
    const campos: NodeListOf<HTMLInputElement> = f.nativeElement.querySelectorAll('input');
    expect(campos).toHaveLength(1);
    expect(campos[0].checked).toBe(false);
    campos[0].click();
    expect(receber).toHaveBeenCalledWith({ codigo: 'A', versao: '1' });
  });
  it.each([null, { codigo: 'A', versao: '1' }])(
    'mantém texto para opção única com escolha %s',
    (escolhida) => {
      const f = montar([regra]);
      f.componentRef.setInput('mostraOpcaoUnica', false);
      f.componentRef.setInput('escolhida', escolhida);
      f.detectChanges();
      expect(f.nativeElement.querySelector('input')).toBeNull();
    },
  );
  it('mantém texto quando a exibição da opção única está ativa e a escolha é indisponível', () => {
    const f = montar([regra]);
    f.componentRef.setInput('escolhida', { codigo: 'A', versao: '0' });
    f.detectChanges();
    expect(f.nativeElement.querySelector('input')).toBeNull();
    expect(f.nativeElement.textContent).toContain('Regra A — versão 1');
  });
  it('oferece e emite ausência de regra para o momento', () => {
    const f = montar([regra, outra]);
    f.componentRef.setInput('aceitaSemRegra', true);
    f.componentRef.setInput('escolhida', { codigo: 'A', versao: '1' });
    f.detectChanges();
    const receber = vi.fn();
    f.componentInstance.escolher.subscribe(receber);
    expect(f.nativeElement.textContent).toContain('Sem regra de momento');
    f.nativeElement.querySelectorAll('input')[2].click();
    expect(receber).toHaveBeenCalledWith(null);
  });
  it('mostra a escolha em texto na leitura', () => {
    const f = montar([regra, outra]);
    f.componentRef.setInput('somenteLeitura', true);
    f.componentRef.setInput('escolhida', { codigo: 'A', versao: '2' });
    f.detectChanges();
    expect(f.nativeElement.textContent).toContain('A — versão 2');
    expect(f.nativeElement.querySelector('input')).toBeNull();
  });
  it('mostra a recusa junto ao grupo', () => {
    const f = montar([regra, outra]);
    f.componentRef.setInput('recusas', [
      { codigo: 'erro', mensagem: 'Regra recusada.', pagina: null },
    ]);
    f.detectChanges();
    expect(f.nativeElement.textContent).toContain('Regra recusada.');
  });
});
