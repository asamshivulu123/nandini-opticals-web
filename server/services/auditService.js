import { getSupabaseAdmin } from '../config/supabase.js';

export async function logAdminAction({ adminId, action, entityType, entityId = '', details = {} }) {
  try {
    const supabase = getSupabaseAdmin();
    await supabase.from('admin_audit_logs').insert({
      admin_id: adminId,
      action,
      entity_type: entityType,
      entity_id: String(entityId || ''),
      details,
    });
  } catch (err) {
    console.error('[AuditLog Error]', err.message);
  }
}
