'use client';

import { useEffect, useState } from 'react';
import { Download, Share2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/modal';
import { renderInfographic, type Infographic } from '@/lib/infographic';

/** Vista previa de la infografía, con compartir (móvil) o guardar. `data` a null la cierra. */
export function ShareImageModal({ data, filename, onClose }: { data: Infographic | null; filename: string; onClose: () => void }) {
  const [image, setImage] = useState<{ url: string; file: File } | null>(null);

  useEffect(() => {
    if (!data) return;
    let url = '';
    let cancelled = false;
    renderInfographic(data)
      .then(blob => {
        if (cancelled) return;
        url = URL.createObjectURL(blob);
        setImage({ url, file: new File([blob], `${filename}.png`, { type: 'image/png' }) });
      })
      .catch(() => toast.error('No se pudo crear la imagen'));
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
      setImage(null);
    };
    // Se dibuja al abrir: `data` es un objeto nuevo en cada render de quien lo pasa.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data !== null, filename]);

  const canShare = !!image && typeof navigator !== 'undefined' && !!navigator.canShare?.({ files: [image.file] });
  const save = () => {
    if (!image) return;
    const a = document.createElement('a');
    a.href = image.url;
    a.download = image.file.name;
    a.click();
  };
  const share = async () => {
    if (!image) return;
    // Cerrar la hoja de compartir rechaza la promesa: no es un error.
    await navigator.share({ files: [image.file] }).catch(() => {});
  };

  return (
    <Modal
      open={data !== null}
      onClose={onClose}
      title="Compartir imagen"
      className="sm:max-w-md"
      footer={
        <div className="flex gap-2">
          <Button type="button" variant="outline" size="lg" className="flex-1" onClick={save} disabled={!image}>
            <Download className="mr-2 h-4 w-4" /> Guardar
          </Button>
          {canShare && (
            <Button type="button" size="lg" className="flex-1" onClick={share}>
              <Share2 className="mr-2 h-4 w-4" /> Compartir
            </Button>
          )}
        </div>
      }
    >
      {image
        ? <img src={image.url} alt="Resumen en imagen" className="mx-auto w-full max-w-xs rounded-2xl border border-border" />
        : <div className="mx-auto aspect-[4/5] w-full max-w-xs animate-pulse rounded-2xl bg-muted" aria-busy="true" />}
    </Modal>
  );
}
