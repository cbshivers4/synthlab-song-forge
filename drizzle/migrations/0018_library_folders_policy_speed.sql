ALTER POLICY "Own library folders select" ON public.library_folders USING ((select auth.uid()) = user_id);
ALTER POLICY "Own library folders insert" ON public.library_folders WITH CHECK ((select auth.uid()) = user_id);
ALTER POLICY "Own library folders delete" ON public.library_folders USING ((select auth.uid()) = user_id);