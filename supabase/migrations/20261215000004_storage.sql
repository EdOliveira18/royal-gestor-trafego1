-- =====================================================================
-- Storage: bucket privado "criativos". Caminho: {cliente_id}/{pedido_id}/{arquivo}
-- O app entrega arquivos por URLs assinadas de curta duração.
-- =====================================================================
insert into storage.buckets (id, name, public, file_size_limit)
values ('criativos', 'criativos', false, 524288000) -- 500 MB (vídeos)
on conflict (id) do nothing;

create policy criativos_storage_select on storage.objects for select to authenticated
  using (
    bucket_id = 'criativos' and (
      public.pode_ver_cliente(((storage.foldername(name))[1])::uuid)
      or public.eh_editor_do_pedido(((storage.foldername(name))[2])::uuid)
    )
  );

create policy criativos_storage_insert on storage.objects for insert to authenticated
  with check (
    bucket_id = 'criativos' and (
      public.pode_gerir_cliente(((storage.foldername(name))[1])::uuid)
      or public.eh_editor_do_pedido(((storage.foldername(name))[2])::uuid)
    )
  );
