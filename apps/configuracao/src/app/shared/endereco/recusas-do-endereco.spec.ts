import { describe, expect, it } from 'vitest';
import { nomeDoCampoDoEndereco, textoDasRecusasDoEndereco } from './recusas-do-endereco';

describe('recusas do endereço', () => {
  it('nomeia cada campo pelo último trecho do caminho endereco.<campo>', () => {
    expect(nomeDoCampoDoEndereco('endereco.cep')).toBe('CEP');
    expect(nomeDoCampoDoEndereco('Endereco.Logradouro')).toBe('Logradouro');
    expect(nomeDoCampoDoEndereco('endereco.cidade.codigoIbge')).toBe('Cidade');
    expect(nomeDoCampoDoEndereco('endereco.desconhecido')).toBeNull();
  });

  it('sem recusa não há texto, e uma recusa só também leva o nome do campo', () => {
    expect(textoDasRecusasDoEndereco([])).toBeNull();
    expect(
      textoDasRecusasDoEndereco([{ field: 'endereco.numero', message: 'Número muito longo.' }]),
    ).toBe('Número: Número muito longo.');
  });

  it('uma recusa a caminho que não nomeia campo segue como a API a escreveu', () => {
    expect(
      textoDasRecusasDoEndereco([{ field: 'endereco.outro', message: 'Valor recusado.' }]),
    ).toBe('Valor recusado.');
  });

  it('soma todas as recusas, cada uma com o nome do seu campo', () => {
    expect(
      textoDasRecusasDoEndereco([
        { field: 'endereco.cep', message: 'CEP inválido.' },
        { field: 'endereco.numero', message: 'Número muito longo.' },
        { field: 'endereco.outro', message: 'Valor recusado.' },
      ]),
    ).toBe('CEP: CEP inválido. Número: Número muito longo. Valor recusado.');
  });
});
