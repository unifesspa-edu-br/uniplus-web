import { TestBed } from '@angular/core/testing';
import type {
  ExibicaoDoValorDoItemCodigo,
  FormaDoValorDoItemCodigo,
  ItemDoComprovanteDto,
  SecaoDoComprovanteDto,
} from '@uniplus/shared-data/selecao';
import { SecoesDoComprovanteComponent } from './secoes-do-comprovante.component';

function item(rotulo: string, ordem: number): ItemDoComprovanteDto {
  return {
    rotulo,
    descricao: '',
    ordem,
    tipo: { codigo: 'TEXTO' as FormaDoValorDoItemCodigo, rotulo: 'Texto' },
    componente: { codigo: 'PADRAO' as ExibicaoDoValorDoItemCodigo, rotulo: 'Padrão' },
    valor: rotulo,
  };
}

const SECAO_INTERCALADA: SecaoDoComprovanteDto = {
  codigo: 'DADOS',
  titulo: 'Dados do candidato',
  itens: [item('Pergunta 0', 0), item('Pergunta 2', 2)],
  grupos: [
    {
      codigo: 'FAMILIA',
      rotulo: 'Composição familiar',
      ordem: 1,
      ocorrencias: [{ id: 'o1', titulo: 'Pessoa 1', itens: [item('Renda', 0)] }],
    },
  ],
};

/** Os rótulos de `dt`, `h4` e `h5` na ordem em que aparecem no HTML. */
function sequenciaDaSecao(tela: HTMLElement): (string | undefined)[] {
  return [...tela.querySelectorAll('dt, h4, h5')].map((elemento) => elemento.textContent?.trim());
}

describe('SecoesDoComprovanteComponent', () => {
  it('apresenta respostas ausentes e preserva as linhas quando solicitado', () => {
    const fixture = TestBed.createComponent(SecoesDoComprovanteComponent);
    fixture.componentRef.setInput('seVazio', 'Sem resposta');
    fixture.componentRef.setInput('preservarLinhas', true);
    fixture.componentRef.setInput('secoes', [
      {
        codigo: 'RECURSO',
        titulo: 'Recurso',
        grupos: [],
        itens: [
          {
            rotulo: 'Motivo',
            tipo: { codigo: 'TEXTO', rotulo: 'Texto' },
            componente: { codigo: 'PADRAO', rotulo: 'Padrão' },
            valor: 'Primeiro parágrafo\n\nSegundo parágrafo',
          },
          {
            rotulo: 'Complemento',
            tipo: { codigo: 'TEXTO', rotulo: 'Texto' },
            componente: { codigo: 'PADRAO', rotulo: 'Padrão' },
            valor: null,
          },
        ],
      },
    ]);
    fixture.detectChanges();
    const tela = fixture.nativeElement as HTMLElement;
    expect(tela.textContent).toContain('Primeiro parágrafo\n\nSegundo parágrafo');
    expect(tela.textContent).toContain('Sem resposta');
    expect(tela.querySelector<HTMLElement>('insc-resposta-exibida')?.style.whiteSpace).toBe(
      'pre-wrap',
    );
  });
  it('mostra seções e grupos na hierarquia do comprovante', () => {
    const fixture = TestBed.createComponent(SecoesDoComprovanteComponent);
    fixture.componentRef.setInput('secoes', [
      {
        codigo: 'DADOS',
        titulo: null,
        itens: [],
        grupos: [
          {
            codigo: 'GRUPO',
            rotulo: 'Grupo',
            ordem: 0,
            ocorrencias: [{ id: '1', titulo: 'Pessoa 1', itens: [] }],
          },
        ],
      },
    ]);
    fixture.detectChanges();
    const tela = fixture.nativeElement as HTMLElement;
    expect(tela.querySelector('h3')?.textContent).toContain('Outras informações');
    expect(tela.querySelector('h4')?.textContent).toContain('Grupo');
    expect(tela.querySelector('h5')?.textContent).toContain('Pessoa 1');
  });

  it('mostra pergunta, grupo e pergunta na ordem configurada, sem título nem grupo dentro de dl', () => {
    const fixture = TestBed.createComponent(SecoesDoComprovanteComponent);
    fixture.componentRef.setInput('secoes', [SECAO_INTERCALADA]);
    fixture.detectChanges();
    const tela = fixture.nativeElement as HTMLElement;

    expect(sequenciaDaSecao(tela)).toEqual([
      'Pergunta 0',
      'Composição familiar',
      'Pessoa 1',
      'Renda',
      'Pergunta 2',
    ]);
    const grupo = tela.querySelector('[role="group"]');
    expect(grupo?.getAttribute('aria-label')).toBe('Composição familiar');
    for (const lista of tela.querySelectorAll('dl')) {
      expect(lista.querySelector('h1, h2, h3, h4, h5, section, [role="group"]')).toBeNull();
    }
  });

  it('mantém uma única lista quando a seção só tem perguntas', () => {
    const fixture = TestBed.createComponent(SecoesDoComprovanteComponent);
    fixture.componentRef.setInput('secoes', [{ ...SECAO_INTERCALADA, grupos: [] }]);
    fixture.detectChanges();
    const tela = fixture.nativeElement as HTMLElement;

    expect(tela.querySelectorAll('dl')).toHaveLength(1);
    expect(sequenciaDaSecao(tela)).toEqual(['Pergunta 0', 'Pergunta 2']);
  });
});
