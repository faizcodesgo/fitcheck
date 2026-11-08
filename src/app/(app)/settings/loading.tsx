import { CardSkeleton, HeadSkeleton, LoadingRegion } from "@/components/ui/skeletons";

export default function Loading() {
  return (
    <LoadingRegion label="Loading settings">
      <HeadSkeleton actions={false} />
      <div className="settings-grid">
        <CardSkeleton lines={1} />
        <CardSkeleton lines={3} />
        <CardSkeleton lines={1} />
      </div>
    </LoadingRegion>
  );
}
