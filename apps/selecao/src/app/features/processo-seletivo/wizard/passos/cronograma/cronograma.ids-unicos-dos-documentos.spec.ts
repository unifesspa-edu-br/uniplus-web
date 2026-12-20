import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { describe, expect, it } from 'vitest';
import { DocumentosDaFaseComponent } from '../fase/documentos/documentos-da-fase.component';
import { ID_RG } from '../fase/fase-passo.testing';
import { ID_CPF, TIPOS_DOCUMENTO } from '../fase/fase.testing';
import { CatalogoDeDocumentos } from './catalogos/catalogo-de-documentos.service';
import { type ContextoDoCronograma, usarCronograma } from './cronograma-passo.testing';
import { ID_AVALIACAO, ID_INSCRICAO } from './cronograma.testing';

describe('Identificadores dos documentos em duas fases', () => {
  let tela: ContextoDoCronograma;
  usarCronograma((contexto) => {
    tela = contexto;
  });

  function montar(): void {
    TestBed.inject(CatalogoDeDocumentos).tiposDocumento.set(TIPOS_DOCUMENTO);
    tela.comFases(ID_INSCRICAO, ID_AVALIACAO);
    tela.expansao.alternarFase(0);
    tela.expansao.alternarFase(1);
    tela.detectar();
    const componentes = tela.elementoDaTela.queryAll(By.directive(DocumentosDaFaseComponent));
    expect(componentes).toHaveLength(2);
    for (const elemento of componentes) {
      const documentos = elemento.componentInstance as DocumentosDaFaseComponent;
      for (const id of [ID_CPF, ID_RG]) {
        documentos.escolherDocumento(id);
        documentos.acrescentarDocumento();
        tela.detectar();
      }
    }
    const escolhas = tela.nativo.querySelectorAll<HTMLSelectElement>(
      'select[id*="doc-exigido-de-"]',
    );
    expect(escolhas).toHaveLength(4);
    escolhas.forEach((escolha) => {
      escolha.value = 'quem';
      escolha.dispatchEvent(new Event('change'));
    });
    tela.detectar();
    for (const elemento of componentes) {
      const fase = elemento.nativeElement as HTMLElement;
      const botao = (texto: string) =>
        [...fase.querySelectorAll('button')].find((item) => item.textContent?.includes(texto));
      const combinar = botao('Combinar documentos');
      expect(combinar).toBeTruthy();
      combinar?.click();
      tela.detectar();
      const campos = fase.querySelectorAll<HTMLInputElement>(
        'sel-edicao-de-grupos input[type=checkbox]',
      );
      expect(campos).toHaveLength(2);
      campos.forEach((campo) => campo.click());
      tela.detectar();
      const criar = botao('Criar grupo');
      expect(criar).toBeTruthy();
      criar?.click();
      tela.detectar();
      expect(fase.querySelector('sel-grupo-de-documentos')).toBeTruthy();
    }
  }

  function conferir(): void {
    const ids = [...tela.nativo.querySelectorAll('[id]')].map((elemento) => elemento.id);
    expect(ids.filter((id, indice) => ids.indexOf(id) !== indice)).toEqual([]);
    const conhecidos = new Set(ids);
    const quebradas = [
      ...tela.nativo.querySelectorAll('[aria-describedby], [aria-labelledby]'),
    ].flatMap((elemento) =>
      ['aria-describedby', 'aria-labelledby'].flatMap((atributo) =>
        (elemento.getAttribute(atributo) ?? '')
          .split(/\s+/)
          .filter((id) => id && !conhecidos.has(id)),
      ),
    );
    expect(quebradas).toEqual([]);
  }

  it('mantém ids únicos e referências existentes com edição liberada', () => {
    montar();
    conferir();
  });

  it('mantém ids únicos e referências existentes com edição parada', () => {
    montar();
    const aviso = document.createElement('p');
    aviso.id = 'motivo-da-acao-em-andamento';
    tela.nativo.appendChild(aviso);
    tela.motivoAtual.set(aviso.id);
    tela.store.salvando.set(true);
    tela.detectar();
    conferir();
  });
});
