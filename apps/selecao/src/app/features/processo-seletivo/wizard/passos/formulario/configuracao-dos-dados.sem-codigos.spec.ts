import { TestBed } from '@angular/core/testing';
import { ConfiguracaoDosDadosComponent } from './configuracao-dos-dados.component';

const DADO = {
  dadoCodigo: 'EDICOES_DO_ENEM',
  opcoes: [{ codigo: 'x', rotulo: 'Edição 2025' }],
  quantidadeMinimaDeEscolhas: 0,
  quantidadeMaximaDeEscolhas: null,
};

it('apresenta a configuração sem expor a chave do dado', () => {
  const tela = TestBed.createComponent(ConfiguracaoDosDadosComponent);
  tela.componentRef.setInput('dados', [DADO]);
  tela.detectChanges();
  const elemento = tela.nativeElement as HTMLElement;
  expect(elemento.textContent).toContain('Opções de edições do Enem');
  expect(elemento.textContent).toContain('Edição 2025');
  for (const codigo of ['EDICOES_DO_ENEM', 'uniplus.', '/cronograma', '/etapas']) {
    expect(elemento.textContent).not.toContain(codigo);
    expect(elemento.querySelector('section')?.getAttribute('aria-label')).not.toContain(codigo);
  }
});
