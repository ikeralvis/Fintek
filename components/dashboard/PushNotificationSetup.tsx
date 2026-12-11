'use client';

import { useEffect, useState } from 'react';
import { Bell, BellOff, Loader2, Send } from 'lucide-react';
import { toast } from 'sonner';
import { subscribeToPush, unsubscribeFromPush, sendTestPush, isPushRegistered } from '@/lib/actions/push';

function urlBase64ToUint8Array(base64String: string) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = atob(base64);
  return Uint8Array.from([...rawData].map((c) => c.charCodeAt(0)));
}

export default function PushNotificationSetup() {
  const [supported, setSupported] = useState(true);
  const [enabled, setEnabled] = useState(false);
  const [loading, setLoading] = useState(true);

  // El estado es el de ESTE dispositivo: hay permiso, suscripción y el servidor la conoce.
  useEffect(() => {
    const check = async () => {
      if (!('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window)) {
        setSupported(false);
        return;
      }
      if (Notification.permission !== 'granted') return;
      const registration = await navigator.serviceWorker.getRegistration('/sw.js');
      const subscription = await registration?.pushManager.getSubscription();
      if (subscription) setEnabled(await isPushRegistered(subscription.endpoint));
    };
    check().catch(console.error).finally(() => setLoading(false));
  }, []);

  const handleEnable = async () => {
    setLoading(true);
    try {
      if (Notification.permission === 'denied') {
        toast.error('Bloqueaste las notificaciones para esta web. Actívalas desde los ajustes del navegador.');
        return;
      }
      const permission = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
      if (permission !== 'granted') {
        toast.error('No se concedió permiso para notificaciones');
        return;
      }

      const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
      if (!publicKey) {
        toast.error('Notificaciones no configuradas en el servidor');
        return;
      }

      const registration = await navigator.serviceWorker.register('/sw.js');
      await navigator.serviceWorker.ready;

      // Siempre una suscripción nueva: la anterior puede haber caducado o ser de otras claves.
      await (await registration.pushManager.getSubscription())?.unsubscribe();

      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey),
      });

      const result = await subscribeToPush(subscription.toJSON() as any);
      if (result.error) throw new Error(result.error);

      setEnabled(true);
      toast.success('Notificaciones activadas');
    } catch (err: any) {
      console.error(err);
      toast.error('No se pudieron activar las notificaciones');
    } finally {
      setLoading(false);
    }
  };

  const handleDisable = async () => {
    setLoading(true);
    try {
      const registration = await navigator.serviceWorker.getRegistration('/sw.js');
      const subscription = await registration?.pushManager.getSubscription();
      if (subscription) {
        await unsubscribeFromPush(subscription.endpoint);
        await subscription.unsubscribe();
      }
      setEnabled(false);
      toast.success('Notificaciones desactivadas');
    } catch (err) {
      console.error(err);
      toast.error('Error al desactivar las notificaciones');
    } finally {
      setLoading(false);
    }
  };

  const handleTest = async () => {
    setLoading(true);
    try {
      const result = await sendTestPush();
      if (result.error) throw new Error(result.error);
      toast.success('Notificación de prueba enviada');
    } catch (err: any) {
      toast.error(err.message || 'Error al enviar la prueba');
    } finally {
      setLoading(false);
    }
  };

  if (!supported) {
    return (
      <div className="bg-muted/60 border border-border rounded-xl p-4 text-sm text-muted-foreground">
        Tu navegador no soporta notificaciones push. Prueba desde Chrome, Edge o instalando la app en el móvil.
      </div>
    );
  }

  return (
    <div className="flex items-center gap-3 bg-card border border-border rounded-xl p-4">
      <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${enabled ? 'bg-secondary-500/10 text-secondary-600 dark:text-secondary-400' : 'bg-muted text-muted-foreground'}`}>
        {enabled ? <Bell className="w-5 h-5" /> : <BellOff className="w-5 h-5" />}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-foreground">Notificaciones push</p>
        <p className="text-xs text-muted-foreground">{enabled ? 'Activadas en este dispositivo' : 'Desactivadas en este dispositivo'}</p>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        {enabled && (
          <button onClick={handleTest} disabled={loading} className="p-2 rounded-lg text-muted-foreground hover:bg-muted transition-colors" title="Enviar prueba">
            <Send className="w-4 h-4" />
          </button>
        )}
        <button
          onClick={enabled ? handleDisable : handleEnable}
          disabled={loading}
          className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors ${enabled ? 'bg-muted text-muted-foreground hover:bg-muted' : 'bg-primary text-primary-foreground hover:bg-primary/90'}`}
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : enabled ? 'Desactivar' : 'Activar'}
        </button>
      </div>
    </div>
  );
}
