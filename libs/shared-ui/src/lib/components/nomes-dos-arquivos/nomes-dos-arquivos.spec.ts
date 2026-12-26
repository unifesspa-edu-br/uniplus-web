import { ComponentFixture, TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';

import {
  NomesDosArquivosComponent,
  type NomeDeArquivo,
  type NomeEditado,
} from './nomes-dos-arquivos';

const PLANILHA: NomeDeArquivo = {
  id: 'a1',
  nomeArquivo: 'planilha.docx',
  nome: 'planilha',
  nomeBaixado: 'planilha.docx',
  erro: null,
  recusas: [],
};
const RECUSA = { codigo: 'x', mensagem: 'O servidor recusou este arquivo.', pagina: null };

describe('NomesDosArquivosComponent', () => {
  let fixture: ComponentFixture<NomesDosArquivosComponent>;
  let host: HTMLElement;

  beforeEach(() => {
    fixture = TestBed.createComponent(NomesDosArquivosComponent);
    host = fixture.nativeElement as HTMLElement;
    fixture.componentRef.setInput('prefixoDosIds', 'ato-anexo');
    fixture.componentRef.setInput('nomeDaLista', 'Nomes dos anexos');
    fixture.componentRef.setInput('rotuloDoNome', 'Nome do anexo');
  });

  function mostrar(...arquivos: NomeDeArquivo[]): void {
    fixture.componentRef.setInput('arquivos', arquivos);
    fixture.detectChanges();
  }

  const campo = (): HTMLInputElement => host.querySelector('input') as HTMLInputElement;

  it('nomeia a lista e rotula cada campo com o arquivo escolhido', () => {
    mostrar(PLANILHA);

    expect(host.querySelector('ul')?.getAttribute('aria-label')).toBe('Nomes dos anexos');
    expect(campo().labels?.[0].textContent?.trim()).toBe('Nome do anexo planilha.docx');
    expect(campo().value).toBe('planilha');
    expect(host.textContent).toContain('Baixado como “planilha.docx”.');
  });

  it('monta os ids com o prefixo recebido', () => {
    mostrar(PLANILHA);

    expect(campo().id).toBe('ato-anexo-nome-a1');
    expect(campo().getAttribute('aria-describedby')).toBe('ato-anexo-dica-a1');
    expect(campo().hasAttribute('aria-invalid')).toBe(false);
  });

  it('avisa o arquivo e o nome digitado', () => {
    const edicoes: NomeEditado[] = [];
    fixture.componentInstance.nomeEditado.subscribe((edicao) => edicoes.push(edicao));
    mostrar(PLANILHA);

    campo().value = 'Planilha de vagas';
    campo().dispatchEvent(new Event('input'));

    expect(edicoes).toEqual([{ id: 'a1', nome: 'Planilha de vagas' }]);
  });

  it('marca o campo inválido e o descreve pela dica, pelo erro e pelas recusas', () => {
    mostrar({ ...PLANILHA, erro: 'Informe o nome do anexo.', recusas: [RECUSA] });

    expect(campo().getAttribute('aria-invalid')).toBe('true');
    expect(campo().getAttribute('aria-describedby')).toBe(
      'ato-anexo-dica-a1 ato-anexo-erro-a1 ato-anexo-recusas-a1',
    );
    expect(host.querySelector('#ato-anexo-erro-a1')?.textContent).toContain('Informe o nome');
    expect(host.querySelector('#ato-anexo-recusas-a1')?.textContent).toContain(RECUSA.mensagem);
  });

  it('trava os campos quando desabilitado', () => {
    fixture.componentRef.setInput('desabilitado', true);
    mostrar(PLANILHA);

    expect(campo().disabled).toBe(true);
  });
});
