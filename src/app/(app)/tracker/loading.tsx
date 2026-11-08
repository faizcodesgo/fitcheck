import { HeadSkeleton, LoadingRegion } from "@/components/ui/skeletons";

export default function Loading() {
  return (
    <LoadingRegion label="Loading your tracker">
      <HeadSkeleton actions={false} />
      <div className="board" aria-hidden="true">
        {Array.from({ length: 5 }, (_, i) => (
          <div key={i} className="col">
            <div className="sk sk-l w50" />
            <div className="sk mt" style={{ height: 110 }} />
          </div>
        ))}
      </div>
    </LoadingRegion>
  );
}
