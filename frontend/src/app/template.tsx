// A template re-mounts on every navigation, so the fade replays per route.
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="page-enter">{children}</div>;
}
