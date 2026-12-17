# Apollux — DESIGN.md

Estúdio de música, filme e cultura jovem. A tela é um palco escuro; o lime é o holofote. Referências: Spotify Dark (profundidade em superfícies sólidas), Discord (navegação em grupos), Reddit (comunidade por assunto), Framer (movimento com propósito), Cosmos (curadoria calma).

## Cor
| Token | Hex | Uso |
|---|---|---|
| `--ax-black` | `#000000` | Fundo de página. Sempre preto puro. |
| `--ax-surface` | `#0C0C0E` | Sidebar, cards, composer. |
| `--ax-surface-2` | `#141417` | Itens elevados, pílulas, tiles. |
| `--ax-edge` | `#27272A` | Bordas de 1px. |
| `--ax-lime` | `#D4FF00` | Único destaque: Postar, play, ao vivo, foco. |
| `--ax-text` / `--ax-muted` | `#FAFAFA` / `#A3A3AD` | Texto principal / secundário. |

Proibido: roxo, neon genérico, gradientes decorativos, glassmorphism por padrão. Vidro fosco só na Dock móvel.

## Forma
- Raio: `rounded-[28px]` em painéis (sidebar, cards grandes), `rounded-3xl` em tiles, `rounded-full` em pílulas, botões e Dock.
- Sem sombras suaves cinza; hierarquia vem de superfície + borda.

## Tipografia
Títulos em peso 800 com tracking negativo; corpo em sans do sistema. Sem rótulos em caixa-alta. Sem título redundante no feed: o conteúdo abre a tela.

## Navegação
- Sidebar com 7 botões: Início, Explorar, Cultura pop, Salas, Notificações, Apollux AI, Perfil. A Apollux é 100% cultura pop (sem Cidadania; /civic e /news redirecionam para o feed).
- Cultura pop abre: Música, Séries e filmes, Livros, Games, Esportes.
- As categorias vivem só na sidebar; o feed não repete filtros.
- Postar e o card do usuário nunca são cortados: a lista de navegação rola, os dois ficam fixos no rodapé.
- Mobile: Dock flutuante `rounded-full` com vidro fosco; "Mais" abre os grupos.

## Feed
Ordem fixa, de cima para baixo: abas (Para você / Seguindo / Mais recentes) → Vibes e ao vivo → composer → publicações. Sem seletor Algoritmo/Recentes.

## Disco Voador
Capa da música (`cover_url`) borrada e escurecida como fundo; disco girando (mais lento em pausa), ondas sonoras e play/pause de um toque.

## Movimento (motion)
- `layoutId` desliza a pílula ativa nas abas do feed e na sidebar.
- `whileTap={{ scale: 0.96 }}` em botões e reações.
- Disco gira com rotação contínua suave; respeita `prefers-reduced-motion`.
- `'use client'` isolado nos componentes animados.

## Coluna direita
Busca arredondada + "Em alta no cinema" com pôsteres grandes (grade de 3, proporção 2:3).

## Salas ao Vivo
- Lobby: título grande, filtros por tema (Música, Cinema & Séries, Games, Papo livre) com pílula lime deslizante; salas com palco aberto sobem e a primeira vira destaque (2 colunas). Card mostra tema, selo "Ao vivo" pulsante, pauta e rostos empilhados de quem está no palco.
- Dentro da sala: palco `rounded-[28px]` com tiles; quem fala ganha anel lime, ondas e barras de volume reais. Host com selo lime. Plateia separada, com "Pedir palco" (mão levantada via presença do Supabase).
- Chat lateral recolhível no desktop; gaveta deslizante abaixo de 1080px. Reações (🔥 ⚡ 💀 💚 👏) sobem pelo palco via broadcast.
- Dock de controles em cápsula sólida (`rounded-full`), `whileTap={{ scale: 0.94 }}`; no celular fica acima da Dock de navegação, só ícones.
- Tema e pauta ficam em `rooms.topic` / `rooms.agenda` (supabase/rooms-topics.sql); sem as colunas, o tema é deduzido do nome.

## Estúdio de controle (/admin)
- Só equipe: `profiles.is_admin` (ou `ADMIN_USER_IDS` / `APOLLUX_ADMIN_EMAILS`), conferido no servidor em toda página e rota `/api/admin/*`; quem não é equipe vai para `/feed`.
- Trilho lateral `rounded-[28px]` em `#0C0C0E` com grupos (Visão geral, Pessoas, Moderação, Jurídico, Auditoria); pílula ativa desliza com `layoutId`, contagem pendente em lime.
- O destaque da tela é a régua de prazos legais (contestação 15 dias, LGPD 15/30 dias, ANPD 3 dias úteis): cada pedido é uma barra que enche até vencer; lime no prazo, âmbar `#FFC24B` no último quarto, `#FF6B4A` em atraso.
- Raio-X da conta em gaveta lateral (mola do motion; sem blur no fundo). Ações destrutivas pedem motivo e confirmação explícita.
- SQL: `supabase/admin-moderation.sql`.
