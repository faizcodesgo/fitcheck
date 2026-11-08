import { CardSkeleton, HeadSkeleton, LoadingRegion } from "@/components/ui/skeletons";

export default function Loading() {
  return (
    <LoadingRegion label="Loading bullet suggestions">
      <HeadSkeleton actions={false} />
      <div className="bullet-list">
        <CardSkeleton lines={4} />
        <CardSkeleton lines={4} />
      </div>
    </LoadingRegion>
  );
}
