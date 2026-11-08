import { CardSkeleton, HeadSkeleton, LoadingRegion } from "@/components/ui/skeletons";

export default function Loading() {
  return (
    <LoadingRegion label="Loading the resume builder">
      <HeadSkeleton actions={false} />
      <div className="tracks" aria-hidden="true">
        {Array.from({ length: 5 }, (_, i) => (
          <div key={i} className="sk" style={{ height: 96 }} />
        ))}
      </div>
      <div className="build-grid">
        <CardSkeleton lines={10} />
        <CardSkeleton lines={5} />
      </div>
    </LoadingRegion>
  );
}
