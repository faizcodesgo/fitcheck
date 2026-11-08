import { CardSkeleton, HeadSkeleton, LoadingRegion } from "@/components/ui/skeletons";

export default function Loading() {
  return (
    <LoadingRegion label="Loading compare">
      <HeadSkeleton actions={false} />
      <CardSkeleton lines={6} />
    </LoadingRegion>
  );
}
