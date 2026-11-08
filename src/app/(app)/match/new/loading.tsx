import { CardSkeleton, HeadSkeleton, LoadingRegion } from "@/components/ui/skeletons";

export default function Loading() {
  return (
    <LoadingRegion label="Loading the match form">
      <HeadSkeleton actions={false} />
      <div className="new-grid">
        <CardSkeleton lines={4} tall />
        <CardSkeleton lines={3} tall />
      </div>
    </LoadingRegion>
  );
}
