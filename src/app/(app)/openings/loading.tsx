import { CardSkeleton, HeadSkeleton, LoadingRegion } from "@/components/ui/skeletons";

export default function Loading() {
  return (
    <LoadingRegion label="Loading openings">
      <HeadSkeleton actions={false} />
      <CardSkeleton lines={1} />
      <div className="mt">
        <CardSkeleton lines={6} />
      </div>
    </LoadingRegion>
  );
}
