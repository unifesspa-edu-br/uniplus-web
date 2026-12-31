import { TestBed } from '@angular/core/testing';
import {
  FormatoDeDocumentoCodigo,
  StatusArquivoEnviadoCodigo,
  type ArquivoDoDocumentoDoResultadoDto,
} from '@uniplus/shared-data/selecao';
import { AssinadoDaParteComponent } from './assinado-da-parte.component';

const arquivo: ArquivoDoDocumentoDoResultadoDto = {
  id: 'arquivo-1',
  nome: 'resultado.pdf',
  parte: 1,
  totalDePartes: 2,
  tamanhoEmBytes: 10,
  assinado: null,
  assinadoConfirmado: null,
  colunas: [],
  formato: { codigo: FormatoDeDocumentoCodigo.PDF, rotulo: 'PDF' },
  anexo: {
    codigo: 'CLASSIFICACAO' as ArquivoDoDocumentoDoResultadoDto['anexo']['codigo'],
    rotulo: 'Classificação',
  },
};

describe('AssinadoDaParteComponent', () => {
  function montar() {
    const fixture = TestBed.createComponent(AssinadoDaParteComponent);
    fixture.componentRef.setInput('arquivo', arquivo);
    fixture.componentRef.setInput('idDoAndamento', 'andamento-do-download');
    fixture.detectChanges();
    return fixture;
  }

  it('identifica o arquivo e a parte e envia o PDF escolhido', () => {
    const fixture = montar();
    const recebido: File[] = [];
    fixture.componentInstance.enviar.subscribe((item) => recebido.push(item));
    const campo = fixture.nativeElement.querySelector('input') as HTMLInputElement;
    const pdf = new File(['pdf'], 'assinado.pdf', { type: 'application/pdf' });
    Object.defineProperty(campo, 'files', { value: { item: () => pdf }, configurable: true });
    campo.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('button') as HTMLButtonElement).click();
    expect(fixture.nativeElement.textContent).toContain('resultado.pdf, parte 1 de 2');
    expect(recebido).toEqual([pdf]);
  });

  it('informa o motivo quando nenhum arquivo foi escolhido', () => {
    const fixture = montar();
    const botao = fixture.nativeElement.querySelector('button') as HTMLButtonElement;
    expect(botao.disabled).toBe(false);
    expect(botao.getAttribute('aria-disabled')).toBe('true');
    const motivo = fixture.nativeElement.querySelector(
      `#${botao.getAttribute('aria-describedby')}`,
    );
    expect(motivo?.textContent).toContain('Escolha um arquivo PDF.');
  });

  it('anuncia a situação e o motivo recebidos na releitura', () => {
    const fixture = montar();
    fixture.componentRef.setInput('arquivo', {
      ...arquivo,
      assinado: {
        id: 'a',
        situacao: { codigo: StatusArquivoEnviadoCodigo.RECUSADO, rotulo: 'Recusado' },
        motivoDaRecusa: 'Formato inválido',
        mensagem: 'Envie outro arquivo.',
        criadoEm: '',
        confirmadoEm: null,
      },
    });
    fixture.detectChanges();
    const anuncio = fixture.nativeElement.querySelector('[role="status"]');
    expect(anuncio.textContent).toContain('Recusado');
    expect(anuncio.textContent).toContain('Formato inválido');
  });

  it('anuncia novamente a recusa sem mover o foco de outro controle', () => {
    const fixture = montar();
    const outro = document.createElement('button');
    document.body.append(outro);
    outro.focus();
    const recusa = { type: '', title: 'Arquivo recusado', status: 400, code: '', traceId: '' };
    fixture.componentRef.setInput('estado', { fase: 'erro', progress: 0, recusa });
    fixture.detectChanges();
    fixture.componentRef.setInput('estado', { fase: 'iniciando', progress: 0 });
    fixture.detectChanges();
    fixture.componentRef.setInput('estado', { fase: 'erro', progress: 0, recusa });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="status"]').textContent).toContain(
      'Arquivo recusado',
    );
    expect(document.activeElement).toBe(outro);
    outro.remove();
  });

  it('oferece descartar a confirmação indefinida quando há outro envio', () => {
    const fixture = montar();
    fixture.componentRef.setInput('estado', {
      fase: 'erro',
      progress: 100,
      confirmacaoIndefinida: true,
      outroEnvioRegistrado: true,
    });
    let descartes = 0;
    fixture.componentInstance.descartarTentativa.subscribe(() => descartes++);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain(
      'Outro envio foi registrado para esta parte.',
    );
    const botoes = Array.from(
      fixture.nativeElement.querySelectorAll('button'),
    ) as HTMLButtonElement[];
    botoes.find((botao) => botao.textContent?.includes('Enviar outro arquivo'))?.click();
    expect(descartes).toBe(1);
  });

  it('recusa arquivo que não é PDF', () => {
    const fixture = montar();
    const recebido: File[] = [];
    fixture.componentInstance.enviar.subscribe((item) => recebido.push(item));
    const campo = fixture.nativeElement.querySelector('input') as HTMLInputElement;
    Object.defineProperty(campo, 'files', { value: { item: () => new File([''], 'arquivo.txt') } });
    campo.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Escolha um arquivo PDF.');
    expect(campo.getAttribute('aria-invalid')).toBe('true');
    expect(
      fixture.nativeElement.querySelector(`#${campo.getAttribute('aria-describedby')}`).textContent,
    ).toContain('Escolha um arquivo PDF.');
    const botao = fixture.nativeElement.querySelector('button') as HTMLButtonElement;
    expect(botao.disabled).toBe(false);
    expect(botao.getAttribute('aria-disabled')).toBe('true');
    expect(botao.getAttribute('aria-describedby')).toBe('assinado-arquivo-1-erro-escolha');
    expect(
      fixture.nativeElement.querySelector(`#${botao.getAttribute('aria-describedby')}`).textContent,
    ).toContain('Escolha um arquivo PDF.');
    botao.click();
    expect(recebido).toEqual([]);
  });

  it('mostra o último envio recusado e permite abrir o confirmado anterior', () => {
    const fixture = montar();
    fixture.componentRef.setInput('arquivo', {
      ...arquivo,
      assinado: {
        id: 'novo',
        situacao: { codigo: StatusArquivoEnviadoCodigo.RECUSADO, rotulo: 'Recusado' },
        motivoDaRecusa: 'Formato inválido',
        mensagem: 'Envie outro arquivo.',
        criadoEm: '',
        confirmadoEm: null,
      },
      assinadoConfirmado: { id: 'anterior', confirmadoEm: '' },
    });
    let aberturas = 0;
    fixture.componentInstance.abrir.subscribe(() => aberturas++);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Há um assinado anterior confirmado');
    expect(fixture.nativeElement.textContent).toContain('Formato inválido');
    expect(fixture.nativeElement.textContent).toContain('Envie outro arquivo.');
    (Array.from(fixture.nativeElement.querySelectorAll('button')) as HTMLButtonElement[])
      .find((botao) => botao.textContent?.includes('Abrir assinado'))
      ?.click();
    expect(aberturas).toBe(1);
  });

  it('informa o download em curso e impede abrir o assinado até seu término', () => {
    const fixture = montar();
    fixture.componentRef.setInput('arquivo', {
      ...arquivo,
      assinadoConfirmado: { id: 'anterior', confirmadoEm: '' },
    });
    fixture.componentRef.setInput('downloadEmCurso', true);
    let aberturas = 0;
    fixture.componentInstance.abrir.subscribe(() => aberturas++);
    fixture.detectChanges();
    const botao = (fixture.nativeElement as HTMLElement).querySelector(
      'button[aria-label^="Abrir assinado"]',
    ) as HTMLButtonElement;
    expect(botao.disabled).toBe(false);
    expect(botao.getAttribute('aria-disabled')).toBe('true');
    expect(botao.getAttribute('aria-describedby')).toBe('andamento-do-download');
    botao.click();
    expect(aberturas).toBe(0);
    fixture.componentRef.setInput('downloadEmCurso', false);
    fixture.detectChanges();
    expect(botao.hasAttribute('aria-disabled')).toBe(false);
    expect(botao.hasAttribute('aria-describedby')).toBe(false);
    botao.click();
    expect(aberturas).toBe(1);
  });

  it('mostra a recusa da API junto do campo e permite repetir a confirmação', () => {
    const fixture = montar();
    fixture.componentRef.setInput('estado', {
      fase: 'erro',
      progress: 100,
      confirmacaoIndefinida: true,
      mensagem: 'Confirmação indefinida',
      recusa: {
        type: 'https://exemplo.test/erros/falha',
        title: 'Falha',
        status: 422,
        code: 'falha',
        traceId: '',
        errors: [{ field: 'arquivo', code: 'pdf', message: 'PDF recusado' }],
      },
    });
    let repeticoes = 0;
    fixture.componentInstance.repetirConfirmacao.subscribe(() => repeticoes++);
    fixture.detectChanges();
    const campo = fixture.nativeElement.querySelector('input') as HTMLInputElement;
    expect(campo.getAttribute('aria-invalid')).toBe('true');
    expect(campo.getAttribute('aria-describedby')).toBe('assinado-arquivo-1-recusa');
    expect(fixture.nativeElement.textContent).toContain('PDF recusado');
    expect(fixture.nativeElement.textContent).toContain('pdf');
    (Array.from(fixture.nativeElement.querySelectorAll('button')) as HTMLButtonElement[])
      .find((botao) => botao.textContent?.includes('Repetir confirmação'))
      ?.click();
    expect(repeticoes).toBe(1);
  });

  it('leva o foco ao campo quando surge recusa sem interromper outro controle', () => {
    const fixture = montar();
    const host = fixture.nativeElement as HTMLElement;
    document.body.append(host);
    const campo = host.querySelector('input') as HTMLInputElement;
    const outro = document.createElement('button');
    document.body.append(outro);
    const recusa = {
      type: 'about:blank',
      title: 'Arquivo recusado',
      status: 422,
      code: 'recusa',
      traceId: '',
    };
    campo.focus();
    fixture.componentRef.setInput('estado', { fase: 'erro', progress: 0, recusa });
    fixture.detectChanges();
    expect(document.activeElement).toBe(campo);
    fixture.componentRef.setInput('estado', undefined);
    fixture.detectChanges();
    outro.focus();
    fixture.componentRef.setInput('estado', { fase: 'erro', progress: 0, recusa });
    fixture.detectChanges();
    expect(document.activeElement).toBe(outro);
    host.remove();
    outro.remove();
  });

  it('impede a repetição durante outra transferência', () => {
    const fixture = montar();
    fixture.componentRef.setInput('estado', {
      fase: 'erro',
      progress: 100,
      confirmacaoIndefinida: true,
    });
    fixture.componentRef.setInput('outraTransferencia', true);
    let repeticoes = 0;
    fixture.componentInstance.repetirConfirmacao.subscribe(() => repeticoes++);
    fixture.detectChanges();
    const botao = (
      Array.from(fixture.nativeElement.querySelectorAll('button')) as HTMLButtonElement[]
    ).find((item) => item.textContent?.includes('Repetir confirmação'));
    expect(botao?.getAttribute('aria-disabled')).toBe('true');
    botao?.click();
    expect(repeticoes).toBe(0);
  });

  it('não repete a mensagem da recusa da API como mensagem solta', () => {
    const fixture = montar();
    fixture.componentRef.setInput('estado', {
      fase: 'erro',
      progress: 0,
      mensagem: 'Arquivo recusado',
      recusa: {
        type: 'about:blank',
        title: 'Arquivo recusado',
        status: 422,
        code: 'recusa',
        traceId: '',
      },
    });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent.split('Arquivo recusado')).toHaveLength(2);
  });
});
