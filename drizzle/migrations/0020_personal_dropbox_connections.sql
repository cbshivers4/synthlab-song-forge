CREATE TABLE public.dropbox_connections (
 user_id uuid PRIMARY KEY,
 token_ciphertext text NOT NULL,
 reconnect_required boolean NOT NULL DEFAULT false,
 updated_at timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON public.dropbox_connections FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.dropbox_connections TO service_role;
ALTER TABLE public.dropbox_connections ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.dropbox_oauth_requests (
 state_hash text PRIMARY KEY,
 user_id uuid NOT NULL,
 verifier_ciphertext text NOT NULL,
 redirect_uri text NOT NULL,
 expires_at timestamptz NOT NULL
);
CREATE INDEX dropbox_oauth_requests_user_id_idx ON public.dropbox_oauth_requests(user_id);
CREATE INDEX dropbox_oauth_requests_expires_at_idx ON public.dropbox_oauth_requests(expires_at);
REVOKE ALL ON public.dropbox_oauth_requests FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.dropbox_oauth_requests TO service_role;
ALTER TABLE public.dropbox_oauth_requests ENABLE ROW LEVEL SECURITY;