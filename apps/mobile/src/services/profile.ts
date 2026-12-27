import { supabase } from '../lib/supabase';

export async function updateProfile(userId: string, patch: { display_name: string }) {
  const { error } = await supabase.from('profiles').update(patch).eq('id', userId);
  if (error) throw new Error(error.message);
}

/** Permanently deletes the signed-in user (the RPC only ever targets auth.uid()). */
export async function deleteAccount() {
  const { error } = await supabase.rpc('delete_account');
  if (error) throw new Error(error.message);
}
