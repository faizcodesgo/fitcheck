import { CardSkeleton, HeadSkeleton, LoadingRegion } from "@/components/ui/skeletons";

export default function Loading() {
  return (
    <LoadingRegion label="Loading the match report">
      <HeadSkeleton />
      <div className="report-top">
        <CardSkeleton lines={3} tall />
        <CardSkeleton lines={8} />
      </div>
      <CardSkeleton lines={2} chips />
    </LoadingRegion>
  );
}
