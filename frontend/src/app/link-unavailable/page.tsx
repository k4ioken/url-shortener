import { Unlink, Hourglass, CirclePause, CalendarX } from "lucide-react";
import StatusPage from "../../components/StatusPage";

export const metadata = { title: "Link unavailable | Linkly" };

export default async function LinkUnavailable({
  searchParams,
}: {
  searchParams: Promise<{ reason?: string }>;
}) {
  const { reason } = await searchParams;

  if (reason === "expired") {
    return (
      <StatusPage icon={<CalendarX size={28} />} eyebrow="Link expired" title="This link has expired">
        The owner set this short link to stop working after a certain date, and that date has passed.
      </StatusPage>
    );
  }

  if (reason === "disabled") {
    return (
      <StatusPage icon={<CirclePause size={28} />} eyebrow="Link paused" title="This link is turned off">
        The owner has temporarily disabled this short link. It may start working again later.
      </StatusPage>
    );
  }

  if (reason === "gone") {
    return (
      <StatusPage icon={<Hourglass size={28} />} eyebrow="Link removed" title="This link is no longer active">
        The owner has deleted this short link, so it doesn&apos;t lead anywhere anymore.
      </StatusPage>
    );
  }

  return (
    <StatusPage icon={<Unlink size={28} />} eyebrow="Link not found" title="We couldn't find that link">
      Check the address for typos. The short link may have been mistyped or never created.
    </StatusPage>
  );
}
