import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { telaAberta } from './tela-aberta';

@Component({ selector: 'cfg-tela-aberta-de-teste', template: '' })
class TelaDeTeste {
  readonly aberta = telaAberta();
}

describe('telaAberta', () => {
  it('responde que a tela está aberta e deixa de responder assim depois de destruída', () => {
    const fixture = TestBed.createComponent(TelaDeTeste);
    const tela = fixture.componentInstance;
    expect(tela.aberta()).toBe(true);

    fixture.destroy();

    expect(tela.aberta()).toBe(false);
  });
});
