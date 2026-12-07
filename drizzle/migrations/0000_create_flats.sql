CREATE EXTENSION IF NOT EXISTS vector WITH SCHEMA extensions;
CREATE TABLE public.flats (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project text NOT NULL,
  locality text NOT NULL,
  status text NOT NULL,
  sqft int NOT NULL,
  bhk int NOT NULL,
  floor int NOT NULL,
  facing text NOT NULL,
  price numeric NOT NULL,
  amenities text[] NOT NULL DEFAULT '{}',
  content text NOT NULL,
  embedding extensions.vector(768),
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.flats TO anon, authenticated;
GRANT ALL ON public.flats TO service_role;
ALTER TABLE public.flats ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Flats are public" ON public.flats FOR SELECT TO anon, authenticated USING (true);

CREATE OR REPLACE FUNCTION public.match_flats(query_embedding extensions.vector(768), match_count int DEFAULT 5)
RETURNS TABLE (id uuid, project text, locality text, status text, sqft int, bhk int, floor int, facing text, price numeric, amenities text[], similarity float)
LANGUAGE sql STABLE SET search_path = public, extensions AS $$
  SELECT f.id, f.project, f.locality, f.status, f.sqft, f.bhk, f.floor, f.facing, f.price, f.amenities,
         1 - (f.embedding <=> query_embedding) AS similarity
  FROM public.flats f WHERE f.embedding IS NOT NULL
  ORDER BY f.embedding <=> query_embedding LIMIT match_count;
$$;
GRANT EXECUTE ON FUNCTION public.match_flats TO anon, authenticated, service_role;