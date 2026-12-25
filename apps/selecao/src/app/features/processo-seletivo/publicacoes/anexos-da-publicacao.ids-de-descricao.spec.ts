import { TestBed, type ComponentFixture } from '@angular/core/testing';
import type { RecusaDoProblema } from '@uniplus/shared-core/http';
import { EnviosDeArquivos } from '@uniplus/shared-data/envio-de-documentos';
import { describe, expect, it } from 'vitest';

import { armazenamentoSimulado } from '@uniplus/shared-testing';
import { AnexosDaPublicacaoComponent } from './anexos-da-publicacao.component';
import { recusaDoProblema } from '@uniplus/shared-ui/components';

const DOCUMENTO = '01960000-0000-7000-0000-0000000005d2';

const RECUSA: RecusaDoProblema = {
  campo: 'anexos',
  codigo: 'x',
  mensagem: 'O servidor recusou este anexo.',
  pagina: null,
  ordem: 1,
  identificadores: [],
};

function montar(recusas: ReadonlyMap<string, readonly RecusaDoProblema[]> = new Map()) {
  const envios = TestBed.runInInjectionContext(
    () =>
      new EnviosDeArquivos({
        rotas: () => null,
        upload: armazenamentoSimulado(),
        recusaDaRemocao: recusaDoProblema,
        tipoDeMidiaDe: () => null,
        recusaDoFormato: 'Formato não aceito.',
        explicar: (problema) => problema.title,
        nomeInicial: (nomeArquivo) => nomeArquivo.replace(/\.[^.]+$/u, ''),
        aoEditar: () => undefined,
      }),
  );
  envios.arquivos.set([
    {
      id: 'a1',
      nomeArquivo: 'planilha.docx',
      nome: 'planilha',
      progress: 100,
      fase: 'confirmado',
      documentoAPublicarId: DOCUMENTO,
    },
  ]);
  const tela = TestBed.createComponent(AnexosDaPublicacaoComponent);
  tela.componentRef.setInput('envios', envios);
  tela.componentRef.setInput('recusasPorDocumento', recusas);
  tela.detectChanges();
  return { tela, envios };
}

function descritoPorDoCampoDoNome(
  tela: ComponentFixture<AnexosDaPublicacaoComponent>,
): string | null {
  const campo = (tela.nativeElement as HTMLElement).querySelector('input[id^="pub-anexo-nome-"]');
  expect(campo).not.toBeNull();
  return campo?.getAttribute('aria-describedby') ?? null;
}

describe('AnexosDaPublicacaoComponent: ids que descrevem o nome do anexo', () => {
  it('cita só a dica quando o nome está certo e o servidor não recusou', () => {
    const { tela } = montar();
    expect(descritoPorDoCampoDoNome(tela)).toBe('pub-anexo-dica-a1');
  });

  it('cita a dica e depois o erro quando o nome é recusado na tela', () => {
    const { tela, envios } = montar();
    envios.renomear('a1', 'pasta/planilha');
    tela.detectChanges();
    expect(descritoPorDoCampoDoNome(tela)).toBe('pub-anexo-dica-a1 pub-anexo-erro-a1');
  });

  it('cita a dica e depois as recusas do servidor ao documento', () => {
    const { tela } = montar(new Map([[DOCUMENTO, [RECUSA]]]));
    expect(descritoPorDoCampoDoNome(tela)).toBe('pub-anexo-dica-a1 pub-anexo-recusas-a1');
  });

  it('cita a dica, o erro e as recusas, nessa ordem, quando os dois existem', () => {
    const { tela, envios } = montar(new Map([[DOCUMENTO, [RECUSA]]]));
    envios.renomear('a1', 'pasta/planilha');
    tela.detectChanges();
    expect(descritoPorDoCampoDoNome(tela)).toBe(
      'pub-anexo-dica-a1 pub-anexo-erro-a1 pub-anexo-recusas-a1',
    );
  });
});
