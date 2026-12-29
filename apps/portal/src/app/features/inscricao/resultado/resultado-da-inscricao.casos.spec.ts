import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { describe, expect, it } from 'vitest';
import {
  PapelDaPublicacaoPrevistaCodigo,
  RecursosDaInscricaoApi,
  SituacaoDaAnaliseDaPessoaCodigo,
  TipoDeBancaCodigo,
} from '@uniplus/shared-data/selecao';
import type { ResultadoDaInscricaoDto, RecursoDaInscricaoDto } from '@uniplus/shared-data/selecao';
import { okResult } from '@uniplus/shared-testing';
import { ResultadoDaInscricaoComponent } from './resultado-da-inscricao.component';
import { provedoresDePublicacoes, resultado, recurso } from './resultado-da-inscricao.testing';

const habilitacao: NonNullable<ResultadoDaInscricaoDto['habilitacao']> = {
  chamadaNumero: 1,
  analises: [
    {
      assunto: { codigo: TipoDeBancaCodigo.BANCA_ANALISE_DOCUMENTAL, rotulo: 'Documentos' },
      situacao: { codigo: SituacaoDaAnaliseDaPessoaCodigo.INDEFERIDA, rotulo: 'Indeferida' },
      banca: null,
      motivos: [
        {
          codigo: 'A',
          descricao: 'Motivo reservado',
          itensDoEdital: [],
          texto: null,
          documento: null,
        },
      ],
    },
  ],
};

async function mostrar(
  resultados: ResultadoDaInscricaoDto[],
  recursos: RecursoDaInscricaoDto[],
): Promise<HTMLElement> {
  TestBed.configureTestingModule({
    imports: [ResultadoDaInscricaoComponent],
    providers: [
      ...provedoresDePublicacoes,
      provideRouter([]),
      {
        provide: RecursosDaInscricaoApi,
        useValue: {
          listarResultados: () => of(okResult(resultados)),
          listar: () => of(okResult(recursos)),
        },
      },
    ],
  });
  const tela = TestBed.createComponent(ResultadoDaInscricaoComponent);
  tela.componentRef.setInput('processoId', 'processo');
  tela.componentRef.setInput('nomeDoProcesso', 'Processo');
  tela.detectChanges();
  await tela.whenStable();
  tela.detectChanges();
  return tela.nativeElement as HTMLElement;
}

describe('resultado da inscrição', () => {
  it('não mostra seção sem resultados nem recursos', async () => {
    const elemento = await mostrar([], []);
    expect(elemento.querySelector('section')).toBeNull();
  });

  it('mostra título de resultados quando há resultado sem recurso', async () => {
    const elemento = await mostrar([resultado], []);
    expect(elemento.querySelector('h3')?.textContent?.trim()).toBe('Resultados e recursos');
  });

  it.each([
    [PapelDaPublicacaoPrevistaCodigo.PRELIMINAR, 'Preliminar'],
    [PapelDaPublicacaoPrevistaCodigo.DEFINITIVO, 'Definitivo'],
  ])('mostra o rótulo da API no título e na ação: %s', async (codigo, rotulo) => {
    const publicacao = { ...resultado.publicacao, papel: { codigo, rotulo } };
    const prazoDeRecurso = { prazoDeRecursoId: 'prazo', prazo: recurso.prazo };
    const elemento = await mostrar([{ ...resultado, publicacao, prazoDeRecurso }], [recurso]);
    expect(elemento.querySelector('h4')?.textContent).toMatch(
      new RegExp(`Resultado\\s*— ${rotulo}\\s*— Publicado em.*2027`),
    );
    expect(elemento.querySelector('article a')?.textContent).toMatch(
      new RegExp(`Resultado\\s*— ${rotulo}`),
    );
  });

  it('mantém o definitivo antes do preliminar na ordem recebida', async () => {
    const definitivo = {
      ...resultado,
      publicacao: {
        ...resultado.publicacao,
        atoId: 'definitivo',
        papel: { codigo: PapelDaPublicacaoPrevistaCodigo.DEFINITIVO, rotulo: 'Definitivo' },
      },
    };
    const elemento = await mostrar([definitivo, resultado], []);
    const titulos = elemento.querySelectorAll('article h4');
    expect(titulos[0].textContent).toContain('Definitivo');
    expect(titulos[1].textContent).toContain('Preliminar');
  });

  it('mantém o papel informado para o resultado corrigido', async () => {
    const publicacao = { ...resultado.publicacao, atoId: 'ato-corrigido' };
    const elemento = await mostrar([{ ...resultado, publicacao }], []);
    expect(elemento.querySelector('h4')?.textContent).toContain('Preliminar');
    expect(elemento.querySelector('h4')?.textContent).toContain('26/01/2027');
  });

  it.each(['Habilitação', 'Convocação'])('mostra o papel informado para %s', async (tipoNome) => {
    const publicacao = { ...resultado.publicacao, tipoNome };
    const elemento = await mostrar([{ ...resultado, publicacao }], []);
    expect(elemento.querySelector('h4')?.textContent).toContain(tipoNome);
    expect(elemento.querySelector('h4')?.textContent).toContain('Preliminar');
    expect(elemento.querySelector('h4')?.textContent).not.toContain('Definitivo');
  });

  it('associa o prazo à habilitação sem atribuir participação', async () => {
    const prazoDeRecurso = { prazoDeRecursoId: 'prazo', prazo: recurso.prazo };
    const elemento = await mostrar(
      [{ ...resultado, participou: null, cursos: [], habilitacao, prazoDeRecurso }],
      [recurso],
    );
    expect(elemento.textContent?.match(/Prazo do recurso:/g)).toHaveLength(1);
    expect(elemento.textContent).not.toMatch(/Não participou|situação não está disponível/);
    expect(elemento.querySelectorAll('article a')).toHaveLength(1);
    expect(elemento.querySelector('article a')?.outerHTML).not.toContain('Motivo reservado');
  });

  it('não anuncia o motivo da habilitação', async () => {
    const elemento = await mostrar([{ ...resultado, habilitacao }], []);
    const seletor = '[aria-live], [role="status"], [role="alert"]';
    const conteudo = elemento.querySelector('ptl-habilitacao-no-resultado');
    expect(conteudo?.textContent).toContain('Motivo reservado');
    expect(conteudo?.closest(seletor)).toBeNull();
    for (const regiao of elemento.querySelectorAll(seletor)) {
      expect(regiao.textContent).not.toContain('Motivo reservado');
    }
  });
  it('não mostra situação nem motivo vazios quando só há prazo de recurso', async () => {
    const elemento = await mostrar([], [recurso]);
    expect(elemento.textContent).toContain('Prazo do recurso:');
    expect(elemento.textContent).not.toMatch(/situação|motivo/i);
    expect(elemento.querySelector('article ul')).toBeNull();
  });

  it('mostra a inscrição que não participou uma única vez', async () => {
    const elemento = await mostrar([{ ...resultado, participou: false, cursos: [] }], []);
    expect(elemento.textContent?.match(/Não participou do cálculo\./g)).toHaveLength(1);
  });

  it('mostra somente um item quando há um curso', async () => {
    const elemento = await mostrar([resultado], []);
    expect(elemento.querySelectorAll('article ul li')).toHaveLength(1);
    expect(elemento.textContent).toContain('1ª opção: Curso');
    expect(elemento.textContent).not.toContain('2ª opção');
  });
});
