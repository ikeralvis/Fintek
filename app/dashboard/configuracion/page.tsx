import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
import ConfiguracionPageClient from '@/components/dashboard/ConfiguracionPageClient';

export default async function ConfiguracionPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const [banksRes, catsRes, notifRes] = await Promise.all([
    supabase.from('banks').select('*').eq('user_id', user.id).order('name'),
    supabase.from('categories').select('*').eq('user_id', user.id).order('name'),
    supabase.from('notification_settings').select('*').eq('user_id', user.id).maybeSingle(),
  ]);

  const banks = banksRes.data || [];
  const categories = catsRes.data || [];
  const notificationSettings = notifRes.data || {
    push_enabled: false,
    budget_alerts: true,
    budget_threshold_percent: 90,
    subscription_reminders: true,
    ai_estimate_alerts: true,
    investment_reminders: false,
  };

  return (
    <div className="min-h-screen bg-background pb-32 md:pb-8">
      <ConfiguracionPageClient
        user={user}
        userId={user.id}
        banks={banks}
        categories={categories}
        notificationSettings={notificationSettings}
      />
    </div>
  );
}
