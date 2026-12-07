import AnalyticsView from "../../../components/analytics/AnalyticsView";

export const metadata = { title: "Analytics | Linkly" };

export default async function AnalyticsPage({ params }: { params: Promise<{ shortCode: string }> }) {
  const { shortCode } = await params;
  return <AnalyticsView shortCode={decodeURIComponent(shortCode)} />;
}
