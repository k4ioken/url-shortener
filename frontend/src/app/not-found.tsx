import { Compass } from "lucide-react";
import StatusPage from "../components/StatusPage";

export default function NotFound() {
  return (
    <StatusPage icon={<Compass size={28} />} eyebrow="Error 404" title="This page doesn't exist">
      The page you were looking for has moved or never existed.
    </StatusPage>
  );
}
