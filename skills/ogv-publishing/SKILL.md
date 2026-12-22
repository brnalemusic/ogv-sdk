---
name: ogv-publishing
version: "0.1.0-beta"
description: Fluxo completo de publicação na OGV Store, quarentena, revisão administrativa e prazo de 10 dias úteis.
triggers: [publicar, store, submissao, revisao, aprovacao, desenvolvedor, versao]
---

# Skill: `ogv-publishing`

## Objetivo
Orientar o envio seguro de jogos e aplicativos para a OGV Store, incluindo projetos gerados pelo OGV Studio.

## Condições de utilização
Use ao preparar metadados, atualizar versões ou enviar um `.ogv` para análise administrativa.

## Instruções
1. Confira se `manifest.json` possui descrição clara, `version` SemVer incrementada, ícone e capa válidos.
2. Defina `publish.pricingTier: "free"` (na fase beta todos os produtos são gratuitos).
3. Envie o pacote `.ogv` no Developer Center (`/ogv/developer`).
4. O arquivo entra em quarentena e passa por validação automática de ZIP, manifesto, hash e segurança.
5. Confirme o envio para análise ciente do prazo estimado:
   **"Seu jogo ou aplicativo será analisado pela equipe administrativa do Vespera. O prazo estimado de análise é de aproximadamente 10 dias úteis."**
6. Acompanhe o estado (`pending_review` → `in_review` → `changes_requested`/`rejected`/`approved` → `published`).
7. Apenas o hash exatamente aprovado pode ser publicado.

## APIs disponíveis
- Developer Center (`/ogv/developer`, `/ogv/developer/projects`, `/ogv/developer/submissions`).

## Exemplos executáveis
```json
"publish": {
  "license": "MIT",
  "pricingTier": "free",
  "ageRating": "L",
  "tags": ["arcade", "minimalista"],
  "releaseNotes": "Lançamento inicial para o OGV 0.1.0-beta."
}
```

## Restrições
- Nenhuma aprovação é automática (nem após 10 dias úteis, nem para projetos gerados por IA).
- Qualquer atualização exige nova versão e nova análise administrativa.

## Erros comuns
- Reenviar a mesma versão sem alterar `manifest.version`.
- Declarar permissões não usadas gerando rejeição na revisão.

## Critérios de validação
- Pacote validado, submetido em quarentena e vinculado ao SHA-256 imutável.

## Referências
- `docs/ogv/GETTING_STARTED.md`
- `docs/ogv/OGV_FORMAT_SPEC.md`
