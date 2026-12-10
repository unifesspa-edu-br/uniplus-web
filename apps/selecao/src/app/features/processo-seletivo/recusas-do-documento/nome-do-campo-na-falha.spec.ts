import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { FalhaDaApiComponent } from './falha-da-api.component';

describe('nome do campo na falha da API', () => {
  it('traduz campos conhecidos e preserva os demais e suas recusas', () => {
    const tela = TestBed.createComponent(FalhaDaApiComponent);
    tela.componentRef.setInput('problema', {
      type: 'https://exemplo.org/erros/uniplus.selecao.problema',
      title: 'Confira os dados',
      code: 'uniplus.selecao.problema',
      status: 422,
      errors: [
        { field: '/cronograma/fases/1/fim', code: 'primeira', message: 'Data recusada' },
        { field: '/outro', code: 'segunda', message: 'Outra recusa' },
      ],
    });
    tela.componentRef.setInput('nomeDoCampo', (campo: string) =>
      campo === '/cronograma/fases/1/fim' ? 'Fase Homologação, fim' : null,
    );
    tela.detectChanges();
    const conteudo = (tela.nativeElement as HTMLElement).textContent ?? '';
    expect(conteudo).toContain('Ponto do documento: Fase Homologação, fim');
    expect(conteudo).toContain('Ponto do documento: /outro');
    expect(conteudo).toContain('Data recusada');
    expect(conteudo).toContain('Outra recusa');
  });
});
