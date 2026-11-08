import { CardSkeleton, HeadSkeleton, LoadingRegion } from "@/components/ui/skeletons";

export default function Loading() {
  return (
    <LoadingRegion label="Loading this resume">
      <HeadSkeleton />
      <div className="resume-grid">
        <CardSkeleton lines={9} chips />
        <CardSkeleton lines={6} />
      </div>
    </LoadingRegion>
  );
}
