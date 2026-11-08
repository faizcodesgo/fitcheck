import { CardSkeleton, HeadSkeleton, LoadingRegion } from "@/components/ui/skeletons";

export default function Loading() {
  return (
    <LoadingRegion label="Loading your resumes">
      <HeadSkeleton />
      <div className="next">
        <CardSkeleton lines={2} />
        <CardSkeleton lines={2} />
        <CardSkeleton lines={2} />
      </div>
      <div className="dash-grid">
        <div style={{ display: "grid", gap: 12 }}>
          <CardSkeleton lines={2} />
          <CardSkeleton lines={2} />
        </div>
        <CardSkeleton lines={5} />
      </div>
    </LoadingRegion>
  );
}
