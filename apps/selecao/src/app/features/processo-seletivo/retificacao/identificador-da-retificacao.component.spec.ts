import { TestBed } from '@angular/core/testing';
import { expect, it } from 'vitest';
import { RetificacaoEmEdicao } from './retificacao-em-edicao';
import { baseDaRetificacao } from './retificacao.testing';
import { IdentificadorDaRetificacaoComponent } from './identificador-da-retificacao.component';

function preparar(identificador?: string) {
  TestBed.configureTestingModule({ providers: [RetificacaoEmEdicao] });
  const edicao = TestBed.inject(RetificacaoEmEdicao);
  const base = baseDaRetificacao();
  edicao.abrir({
    ...base,
    documento: { ...base.documento, identificacao: { identificadorLegivel: identificador } },
  });
  const tela = TestBed.createComponent(IdentificadorDaRetificacaoComponent);
  tela.detectChanges();
  return { edicao, tela };
}

it('permite declarar o identificador no documento', () => {
  const { edicao, tela } = preparar();
  const entrada = tela.nativeElement.querySelector('input') as HTMLInputElement;
  entrada.value = 'medicina-2027';
  entrada.dispatchEvent(new Event('input'));
  expect(edicao.documento()?.identificacao?.identificadorLegivel).toBe('medicina-2027');
});

it('mostra em consulta o identificador publicado', () => {
  const { tela } = preparar('medicina-2027');
  expect(tela.nativeElement.textContent).toContain('medicina-2027');
  expect(tela.nativeElement.querySelector('input')).toBeNull();
});

it('associa a validação ao identificador inválido', () => {
  const { edicao, tela } = preparar();
  const entrada = tela.nativeElement.querySelector('input') as HTMLInputElement;
  entrada.value = 'Nome com espaço';
  entrada.dispatchEvent(new Event('input'));
  tela.detectChanges();
  expect(entrada.getAttribute('aria-invalid')).toBe('true');
  expect(entrada.getAttribute('aria-describedby')).toContain('retificacao-identificador-erro');
  expect(edicao.entradasInvalidas.primeira()?.id).toBe('retificacao-identificador');
});

const recusa = {
  campo: '/identificacao/identificadorLegivel',
  codigo: 'codigo.real',
  mensagem: 'Já existe.',
  pagina: 'https://exemplo.org/recusa',
  ordem: 0,
};

it('associa a recusa da API ao identificador', () => {
  const { tela } = preparar();
  tela.componentRef.setInput('recusas', [recusa]);
  tela.detectChanges();
  const entrada = tela.nativeElement.querySelector('input') as HTMLInputElement;
  expect(entrada.getAttribute('data-ordem-da-recusa')).toBe('0');
  expect(tela.nativeElement.textContent).toContain('Já existe.');
  expect(tela.nativeElement.textContent).toContain('codigo.real');
  expect(tela.nativeElement.querySelector('a')?.href).toBe('https://exemplo.org/recusa');
});

it('retira a recusa anterior quando o identificador muda', () => {
  const { tela } = preparar();
  tela.componentRef.setInput('recusas', [recusa]);
  tela.detectChanges();
  const entrada = tela.nativeElement.querySelector('input') as HTMLInputElement;
  entrada.value = 'novo-2027';
  entrada.dispatchEvent(new Event('input'));
  tela.detectChanges();
  expect(tela.nativeElement.textContent).not.toContain('Já existe.');
});

it('preserva o identificador declarado ao reler uma versão que ainda não o possui', () => {
  const { edicao, tela } = preparar();
  const entrada = tela.nativeElement.querySelector('input') as HTMLInputElement;
  entrada.value = 'medicina-2027';
  entrada.dispatchEvent(new Event('input'));
  const base = edicao.base();
  if (!base) throw new Error('Base ausente');
  edicao.trocarBase({ ...base, versao: base.versao + 1 });
  expect(edicao.documento()?.identificacao?.identificadorLegivel).toBe('medicina-2027');
});

it('avisa quando outra publicação declarou um identificador diferente', () => {
  const { edicao, tela } = preparar();
  const entrada = tela.nativeElement.querySelector('input') as HTMLInputElement;
  entrada.value = 'medicina-2027';
  entrada.dispatchEvent(new Event('input'));
  const base = edicao.base();
  if (!base) throw new Error('Base ausente');
  const documento = { ...base.documento, identificacao: { identificadorLegivel: 'outro-2027' } };
  const resultado = edicao.trocarBase({ ...base, documento });
  expect(resultado.identificadorDescartado).toBe('medicina-2027');
});
