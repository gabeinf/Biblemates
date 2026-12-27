import { supabase } from '../lib/supabase'
import type { AppConfig } from '../types/db'

const NONE: AppConfig = { install_url: null, help_email: null }

export async function getAppConfig(): Promise<AppConfig> {
  const { data, error } = await supabase
    .from('app_config')
    .select('install_url, help_email')
    .maybeSingle()
  if (error) throw new Error(error.message)
  return data ?? NONE
}
