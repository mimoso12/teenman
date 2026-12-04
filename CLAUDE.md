# Apollux — regras do projeto

@AGENTS.md

## Idioma

- Sempre responder ao usuário em português.

## Design

- Fundo sempre preto puro `#000000`.
- Estética jovem / Gen Z, autoral. Não pode parecer clone do X (Twitter) nem template genérico de IA (gradientes roxos, cards idênticos, emojis decorativos, glassmorphism por padrão).
- Antes de criar ou redesenhar UI, use as skills em `.claude/skills/`: `frontend-design` e `ui-ux-pro-max`.
- Mantenha a hierarquia visual limpa e sem elementos redundantes.

## Validação (obrigatória)

- Ao final de toda tarefa, rode `npm run build` e corrija qualquer erro antes de seguir.
- Só considere a tarefa concluída se o build passar.

## Git (automático ao final de cada tarefa)

Depois do build passar:

1. `git add .`
2. `git commit -m "<mensagem curta em português descrevendo a mudança>"`
3. `git push`

- **Nunca** commitar arquivos `.env*` (exceto `.env.example`). Antes do commit, confira com `git status` que nenhum `.env*` está na staging; se estiver, remova com `git restore --staged`.
- Nunca use `--no-verify` nem force push.
