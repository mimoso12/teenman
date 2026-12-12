-- Salas ao Vivo: tema de cultura pop e pauta (faixa, filme ou assunto em discussão).
-- Opcional: sem estas colunas o app continua funcionando e deduz o tema pelo nome da sala.
alter table public.rooms add column if not exists topic text;
alter table public.rooms add column if not exists agenda text;
alter table public.rooms drop constraint if exists rooms_topic_check;
alter table public.rooms add constraint rooms_topic_check check (topic is null or topic in ('music','screen','games','talk'));
alter table public.rooms drop constraint if exists rooms_agenda_check;
alter table public.rooms add constraint rooms_agenda_check check (agenda is null or char_length(trim(agenda)) between 1 and 80);
