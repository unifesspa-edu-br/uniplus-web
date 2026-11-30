import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { EnvioDoDocumentoComponent } from './envio-do-documento';

function montar() {
  const fixture = TestBed.createComponent(EnvioDoDocumentoComponent);
  fixture.componentRef.setInput('alvo', {
    chave: 'doc',
    exigenciaId: 'doc',
    ocorrenciaId: null,
    nome: 'Documento',
  });
  fixture.componentRef.setInput('formatos', { qualquer: true, lista: null });
  fixture.componentRef.setInput('tamanhoMaximoBytes', 1000);
  fixture.componentRef.setInput('envio', { arquivos: signal([]) });
  return fixture;
}

it('anuncia no botão quando o documento é obrigatório e retira o anúncio quando facultativo', () => {
  const fixture = montar();
  fixture.componentRef.setInput('obrigatorio', true);
  fixture.detectChanges();
  const botao = (fixture.nativeElement as HTMLElement).querySelector(
    '.uni-uploader__drop',
  ) as HTMLElement;
  expect(botao.textContent).toContain('(obrigatório)');
  fixture.componentRef.setInput('obrigatorio', false);
  fixture.detectChanges();
  expect(botao.textContent).not.toContain('(obrigatório)');
});
