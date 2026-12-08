import { TestBed } from '@angular/core/testing';
import {
  carregarEsquemasDoDocumento,
  type EsquemaDoDocumento,
  type EsquemasDoDocumento,
} from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';
import { escaparSegmento } from '../../wizard/documento/ponteiro/segmentos-do-ponteiro';
import { exemploDoContrato } from '../../wizard/documento/exemplos.testing';
import { apresentarDocumento, idDoPonteiro } from './apresentacao-do-documento';
import { resolverEsquema, rotuloDoContrato } from './rotulos-do-contrato';
import { VisualizacaoDoDocumentoComponent } from './visualizacao-do-documento.component';

function conferirPropriedades(
  identificadores: readonly string[],
  valor: unknown,
  esquema: EsquemaDoDocumento,
  contexto: { esquemas: EsquemasDoDocumento; ponteiro: string },
): void {
  if (valor === null || typeof valor !== 'object') return;
  const resolvido = resolverEsquema(esquema, contexto.esquemas);
  for (const [nome, filho] of Object.entries(valor)) {
    const declaracao = Array.isArray(valor)
      ? (resolvido.items ?? {})
      : (resolvido.properties?.[nome] ?? {});
    if (nome === 'id' && resolverEsquema(declaracao, contexto.esquemas).readOnly) continue;
    const ponteiro = `${contexto.ponteiro}/${escaparSegmento(nome)}`;
    expect(
      identificadores.some((identificador) => identificador.endsWith(idDoPonteiro(ponteiro))),
    ).toBe(true);
    conferirPropriedades(identificadores, filho, declaracao, { ...contexto, ponteiro });
  }
}

describe('Visualização do documento', () => {
  it('apresenta as propriedades do exemplo e trata marcação como texto', async () => {
    const esquemas = await carregarEsquemasDoDocumento();
    const documento = exemploDoContrato('inscricao-pelo-sistema');
    const tela = TestBed.createComponent(VisualizacaoDoDocumentoComponent);
    tela.componentRef.setInput('documento', { ...documento, texto: '<b>Conteúdo</b>' });
    tela.componentRef.setInput('esquemas', esquemas);
    tela.detectChanges();
    const elemento = tela.nativeElement as HTMLElement;
    const itens = apresentarDocumento(documento, esquemas);
    expect(elemento.querySelectorAll('details')).toHaveLength(itens.length + 1);
    const texto = elemento.textContent;
    expect(texto).toContain('<b>Conteúdo</b>');
    expect(elemento.querySelector('b')).toBeNull();
    for (const item of itens) expect(texto).toContain(item.rotulo);
    const identificadores = Array.from(elemento.querySelectorAll('[id]'), (item) => item.id);
    conferirPropriedades(identificadores, documento, esquemas['DocumentoDaConfiguracao'], {
      esquemas,
      ponteiro: '',
    });
  });

  it('abre a seção e foca o ponto indicado', async () => {
    const esquemas = await carregarEsquemasDoDocumento();
    const tela = TestBed.createComponent(VisualizacaoDoDocumentoComponent);
    tela.componentRef.setInput('documento', exemploDoContrato('inscricao-pelo-sistema'));
    tela.componentRef.setInput('esquemas', esquemas);
    tela.detectChanges();
    document.body.append(tela.nativeElement);
    tela.componentInstance.focarPonto('/identificacao/nome');
    const alvo = document.activeElement as HTMLElement;
    expect(alvo.id).toContain('identificacao%2Fnome');
    expect(alvo.closest('details')?.open).toBe(true);
    tela.destroy();
  });

  it('oferece tabela com nome e região rolável pelo teclado', async () => {
    const tela = TestBed.createComponent(VisualizacaoDoDocumentoComponent);
    tela.componentRef.setInput('documento', {
      formato: 'uniplus.selecao.configuracao',
      versaoFormato: 1,
      categorias: ['Uma', 'Outra'],
    });
    tela.componentRef.setInput('esquemas', {
      DocumentoDaConfiguracao: { properties: { categorias: { title: 'Categorias' } } },
    });
    tela.detectChanges();
    const elemento = tela.nativeElement as HTMLElement;
    const regiao = elemento.querySelector('.table-responsive') as HTMLElement;
    const legenda = regiao.querySelector('caption');
    await tela.whenStable();
    Object.defineProperty(regiao, 'scrollWidth', { configurable: true, value: 600 });
    Object.defineProperty(regiao, 'clientWidth', { configurable: true, value: 400 });
    window.dispatchEvent(new Event('resize'));
    tela.detectChanges();
    expect(elemento.classList.contains('visualizacao-do-documento')).toBe(true);
    expect(regiao.getAttribute('tabindex')).toBe('0');
    expect(regiao.getAttribute('role')).toBe('region');
    expect(regiao.getAttribute('aria-labelledby')).toBe(legenda?.id);
    expect(legenda?.textContent).toContain('Categorias');
    expect(regiao.querySelector('td')?.getAttribute('data-label')).toBe('Valor');
    expect(regiao.querySelector('th[scope="row"]')?.getAttribute('data-label')).toBe('Item');
    expect(regiao?.querySelector('th[scope="col"]')).not.toBeNull();
    expect(regiao?.querySelector('th[scope="row"]')).not.toBeNull();
  });

  it('usa os títulos presentes no contrato', async () => {
    const esquemas = await carregarEsquemasDoDocumento();
    const esquema = esquemas['DocumentoDaConfiguracao'];
    const propriedade = esquema.properties?.['identificacao'] ?? {};
    expect(rotuloDoContrato('identificacao', propriedade, esquemas)).toBe(
      resolverEsquema(propriedade, esquemas).title ?? 'identificacao',
    );
  });

  it('reúne as propriedades de todas as alternativas e da referência', () => {
    const esquemas = { Campo: { properties: { referido: { title: 'Referido' } } } };
    const resultado = resolverEsquema(
      {
        $ref: '#/components/schemas/Campo',
        oneOf: [{ properties: { primeiro: {} } }],
        anyOf: [{ properties: { segundo: {} } }],
        allOf: [{ properties: { terceiro: {} } }],
        properties: { proprio: {} },
      },
      esquemas,
    );
    expect(Object.keys(resultado.properties ?? {})).toEqual([
      'referido',
      'primeiro',
      'segundo',
      'terceiro',
      'proprio',
    ]);
  });

  it('resolve alternativas e usa o nome quando não há título', () => {
    const esquemas = { Campo: { title: 'Nome do campo' } };
    expect(
      rotuloDoContrato('campo', { oneOf: [{ $ref: '#/components/schemas/Campo' }, {}] }, esquemas),
    ).toBe('Nome do campo');
    expect(rotuloDoContrato('semTitulo', {}, esquemas)).toBe('semTitulo');
  });
});
