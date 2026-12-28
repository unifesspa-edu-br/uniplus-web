import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { SignedUploadClient } from '@uniplus/shared-core/http';
import {
  FormatoPermitidoCodigo,
  RecursosDaInscricaoApi,
  SituacaoDoArquivoDoCandidatoCodigo,
} from '@uniplus/shared-data/selecao';
import { DocumentosDoRecursoComponent } from './documentos-do-recurso.component';
import { EnvioDeDocumentosDoRecurso } from './envio-de-documentos-do-recurso';
import { decisao, DOCUMENTO_NAO_ACEITO } from './recurso.testing';

function preparar() {
  TestBed.configureTestingModule({
    providers: [
      EnvioDeDocumentosDoRecurso,
      { provide: RecursosDaInscricaoApi, useValue: {} },
      { provide: SignedUploadClient, useValue: {} },
    ],
  });
  const envio = TestBed.inject(EnvioDeDocumentosDoRecurso).paraORecurso({
    processoSeletivoId: 'p',
    prazoDeRecursoId: 'r',
  });
  const tela = TestBed.createComponent(DocumentosDoRecursoComponent);
  tela.componentRef.setInput('envio', envio);
  tela.componentRef.setInput('documentos', []);
  tela.componentRef.setInput('documentosAceitos', []);
  return tela;
}

describe('documentos disponíveis no recurso', () => {
  it('oferece envio somente para os documentos informados na resposta mista', () => {
    const tela = preparar();
    tela.componentRef.setInput('documentosAceitos', [
      {
        exigenciaId: 'opcional',
        nome: 'Declaração',
        obrigatorio: false,
        formatosAceitos: [{ codigo: FormatoPermitidoCodigo.PDF, rotulo: 'PDF' }],
        tamanhoMaximoBytes: 1000,
      },
    ]);
    tela.componentRef.setInput('documentosNaoAceitos', [DOCUMENTO_NAO_ACEITO]);
    tela.detectChanges();
    const elemento = tela.nativeElement as HTMLElement;
    expect(elemento.querySelectorAll('input[type="file"]')).toHaveLength(2);
    expect(elemento.textContent).toContain('Declaração');
    expect(elemento.textContent).toContain('Comprovante');
    expect(elemento.textContent).not.toContain('Documento não informado');
  });

  it('pede os documentos da mesma exigência para cada pessoa da decisão contestada', () => {
    const tela = preparar();
    tela.componentRef.setInput('documentosNaoAceitos', [
      DOCUMENTO_NAO_ACEITO,
      { ...DOCUMENTO_NAO_ACEITO, ocorrenciaId: 'pessoa-2', pessoaDaFamilia: 'Pessoa dois' },
    ]);
    tela.componentRef.setInput('decisoes', [decisao(DOCUMENTO_NAO_ACEITO.decisao.codigo)]);
    tela.detectChanges();
    const cartoes = (tela.nativeElement as HTMLElement).querySelectorAll('section section');
    expect(cartoes).toHaveLength(2);
    expect(cartoes[0].textContent).toContain('Pessoa um');
    expect(cartoes[1].textContent).toContain('Pessoa dois');
    for (const cartao of cartoes) {
      expect(cartao.querySelector('input[type="file"]')?.getAttribute('aria-required')).toBe(
        'true',
      );
    }
  });
  it('não oferece envio quando não há documentos declarados nem não aceitos', () => {
    const tela = preparar();
    tela.detectChanges();
    const elemento = tela.nativeElement as HTMLElement;
    expect(elemento.querySelector('input[type="file"]')).toBeNull();
    expect(elemento.textContent).not.toContain('Anexos');
    expect(elemento.textContent).not.toContain('Documentos não aceitos');
  });

  it('mostra somente os documentos opcionais quando não há documentos não aceitos', () => {
    const tela = preparar();
    tela.componentRef.setInput('documentosAceitos', [
      {
        exigenciaId: 'e',
        nome: 'Declaração',
        obrigatorio: false,
        formatosAceitos: [{ codigo: FormatoPermitidoCodigo.PDF, rotulo: 'PDF' }],
        tamanhoMaximoBytes: 1000,
      },
    ]);
    tela.detectChanges();
    const elemento = tela.nativeElement as HTMLElement;
    expect(elemento.textContent).toContain('Documentos opcionais');
    expect(elemento.textContent).not.toContain('Documentos não aceitos');
    expect(elemento.querySelectorAll('input[type="file"]')).toHaveLength(1);
  });

  it('descreve o envio de cada documento não aceito com a orientação completa e o parecer', () => {
    const tela = preparar();
    tela.componentRef.setInput('documentosNaoAceitos', [
      DOCUMENTO_NAO_ACEITO,
      { ...DOCUMENTO_NAO_ACEITO, ocorrenciaId: 'pessoa-2', pessoaDaFamilia: 'Pessoa dois' },
    ]);
    tela.detectChanges();
    const elemento = tela.nativeElement as HTMLElement;
    const cartoes = elemento.querySelectorAll('section section');
    const orientacao =
      'Para contestar a análise deste documento, anexe-o de novo, completo. ' +
      'Se ele tem mais de um arquivo, como frente e verso, envie todos, inclusive os que não mudaram. ' +
      'Pode ser o mesmo arquivo. Se o recurso for aceito, valerão só os arquivos enviados aqui.';
    expect(cartoes).toHaveLength(2);
    for (const cartao of cartoes) {
      const campo = cartao.querySelector('input[type="file"]');
      const ids = campo?.getAttribute('aria-describedby')?.split(/\s+/) ?? [];
      const descricoes = ids.map((id) => elemento.querySelector(`[id="${id}"]`));
      expect(
        descricoes.some(
          (descricao) => descricao?.textContent?.replace(/\s+/g, ' ').trim() === orientacao,
        ),
      ).toBe(true);
      expect(descricoes.some((descricao) => descricao?.textContent?.includes('Ilegível'))).toBe(
        true,
      );
    }
    expect(elemento.textContent).not.toMatch(/avaliador|votos/i);
  });

  it('avisa que o anexo e a exclusão só valem após enviar o recurso ou a alteração', () => {
    const tela = preparar();
    tela.componentRef.setInput('documentosNaoAceitos', [DOCUMENTO_NAO_ACEITO]);
    tela.detectChanges();
    expect((tela.nativeElement as HTMLElement).textContent).toContain(
      'O anexo ou a exclusão só vale quando você enviar o recurso ou a alteração.',
    );
  });

  it('identifica os documentos opcionais e os dois não aceitos da decisão contestada', () => {
    const tela = preparar();
    tela.componentRef.setInput('documentosAceitos', [
      {
        exigenciaId: 'opcional',
        nome: 'Declaração',
        obrigatorio: false,
        formatosAceitos: [{ codigo: FormatoPermitidoCodigo.PDF, rotulo: 'PDF' }],
        tamanhoMaximoBytes: 1000,
      },
    ]);
    tela.componentRef.setInput('documentosNaoAceitos', [
      DOCUMENTO_NAO_ACEITO,
      { ...DOCUMENTO_NAO_ACEITO, exigenciaId: 'outra', nomeDoDocumento: 'Certidão' },
    ]);
    tela.componentRef.setInput('decisoes', [decisao(DOCUMENTO_NAO_ACEITO.decisao.codigo)]);
    tela.detectChanges();
    const elemento = tela.nativeElement as HTMLElement;
    expect(elemento.textContent).toContain('Documentos opcionais');
    expect(elemento.textContent).toContain('Documentos não aceitos');
    const secoes = elemento.querySelectorAll('section section');
    expect(secoes).toHaveLength(3);
    expect(secoes[0].textContent).toContain('Declaração');
    expect(secoes[0].querySelector('input')?.getAttribute('aria-required')).toBeNull();
    expect(secoes[1].textContent).toContain('Comprovante');
    expect(secoes[2].textContent).toContain('Certidão');
    expect(secoes[1].querySelector('input')?.getAttribute('aria-required')).toBe('true');
    expect(secoes[2].querySelector('input')?.getAttribute('aria-required')).toBe('true');
  });

  it('impede alterações e permite baixar arquivo quando o prazo está encerrado', async () => {
    const tela = preparar();
    const envio = tela.componentInstance.envio();
    const enviar = vi.spyOn(envio, 'enviar');
    const remover = vi.spyOn(envio, 'remover');
    const baixar = vi.spyOn(envio, 'baixar').mockResolvedValue({ ok: true });
    tela.componentRef.setInput('podeEnviar', false);
    tela.componentRef.setInput('documentosNaoAceitos', [
      {
        ...DOCUMENTO_NAO_ACEITO,
        arquivos: [
          {
            arquivoId: 'a',
            exigenciaId: 'exigencia',
            nome: 'Comprovante',
            rotulo: 'Arquivo 1',
            tipoDeMidia: 'application/pdf',
            tamanhoBytes: 10,
            confirmadoEm: '2026-12-20T12:00:00Z',
            situacao: {
              codigo: SituacaoDoArquivoDoCandidatoCodigo.VERIFICADO,
              rotulo: 'Verificado',
            },
            mensagem: null,
            naVersaoAtual: true,
            retirado: false,
            podeAbrir: true,
            podeRetirar: true,
          },
        ],
      },
    ]);
    tela.detectChanges();
    const elemento = tela.nativeElement as HTMLElement;
    expect(elemento.textContent).toContain('Arquivo 1');
    const campo = elemento.querySelector<HTMLInputElement>('input[type="file"]');
    expect(campo?.classList.contains('hidden')).toBe(true);
    expect(campo?.disabled).toBe(true);
    Object.defineProperty(campo, 'files', {
      value: [new File(['arquivo'], 'arquivo.pdf', { type: 'application/pdf' })],
    });
    campo?.dispatchEvent(new Event('change'));
    expect(enviar).not.toHaveBeenCalled();
    expect(elemento.querySelector('[data-remover]')).toBeNull();
    expect(remover).not.toHaveBeenCalled();
    const botoes = [...elemento.querySelectorAll('button')];
    expect(
      botoes.filter(
        (botao) =>
          /trocar|substituir|excluir|remover/i.test(botao.textContent ?? '') && !botao.disabled,
      ),
    ).toHaveLength(0);
    const botaoBaixar = elemento.querySelector<HTMLButtonElement>('button[aria-label^="Baixar"]');
    expect(botaoBaixar?.disabled).toBe(false);
    botaoBaixar?.click();
    await tela.whenStable();
    expect(baixar).toHaveBeenCalledWith('a');
  });
});
