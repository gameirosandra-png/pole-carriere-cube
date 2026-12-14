-- Compteur d'usage de l'auto-évaluation (projet Supabase helice-saas), appliqué le 14/12/2026.
-- Aucun contenu : empreinte SHA-256 du mail, date, tokens. Sert aux plafonds et au reporting.
-- À purger en fin de contrat Cube (art. 15.3) : delete from public.auto_eval_usages;
create table if not exists public.auto_eval_usages (
  id bigint generated always as identity primary key,
  email_hash text not null,
  created_at timestamptz not null default now(),
  modele text,
  tokens_entree integer,
  tokens_sortie integer,
  statut text not null default 'ok',
  supports text
);
create index if not exists auto_eval_usages_hash_idx on public.auto_eval_usages (email_hash, created_at desc);
create index if not exists auto_eval_usages_date_idx on public.auto_eval_usages (created_at desc);
alter table public.auto_eval_usages enable row level security; -- aucune politique : lecture et écriture réservées à la fonction
