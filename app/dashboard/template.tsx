/** Cada pantalla entra con un fundido. Solo opacidad: un desplazamiento movería las barras fijas. */
export default function DashboardTemplate({ children }: { children: React.ReactNode }) {
  return <div className="animate-in fade-in duration-200 motion-reduce:animate-none">{children}</div>;
}
