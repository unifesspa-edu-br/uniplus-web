import { Routes } from '@angular/router';

const exemplo = `# Guia de exemplo

## Orientações

Este texto apresenta **ênfase** e *destaques*.

### Itens

- Primeiro item
- Segundo item

1. Primeiro passo
2. Segundo passo

[Saiba mais](https://example.org)

| Item | Descrição |
| --- | --- |
| Exemplo | Conteúdo |

> [!INFORMACAO]
> Informação de exemplo.

> [!ERRO]
> Erro de exemplo.

> [!ATENCAO]
> Atenção de exemplo.

> [!SUCESSO]
> Sucesso de exemplo.`;

export const rotasDeDemonstracao: Routes = [
  {
    path: 'demonstracao/editor-de-texto-formatado',
    title: 'Demonstração do editor de texto formatado',
    loadComponent: () =>
      import('./features/demonstracao/demonstracao-do-editor.page').then(
        (pagina) => pagina.DemonstracaoDoEditorPage,
      ),
  },
  {
    path: 'demonstracao/texto-formatado',
    title: 'Demonstração do texto formatado',
    data: { exemplo },
    loadComponent: () =>
      import('./features/demonstracao/demonstracao-do-texto-formatado.page').then(
        (pagina) => pagina.DemonstracaoDoTextoFormatadoPage,
      ),
  },
];
