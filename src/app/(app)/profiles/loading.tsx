import { CardSkeleton, HeadSkeleton, LoadingRegion } from "@/components/ui/skeletons";

export default function Loading() {
  return (
    <LoadingRegion label="Loading your profiles">
      <HeadSkeleton actions={false} />
      <div className="prof-grid">
        <div className="sources">
          <CardSkeleton lines={2} />
          <CardSkeleton lines={2} />
          <CardSkeleton lines={2} />
        </div>
        <CardSkeleton lines={7} />
      </div>
    </LoadingRegion>
  );
}
