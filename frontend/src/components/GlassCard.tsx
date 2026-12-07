export default function GlassCard({ children, className = "" }: { children: React.ReactNode, className?: string }) {
  return (
    <div className={`glass-panel ${className}`} style={{ padding: '32px' }}>
      {children}
    </div>
  );
}
