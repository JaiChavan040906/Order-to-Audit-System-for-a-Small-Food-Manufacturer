import { PageSkeleton } from "@/components/ui";

// Shown instantly while the page's data loads.
export default function Loading() {
  return (
    <div className="mx-auto max-w-md">
      <PageSkeleton tiles={0} rows={4} />
    </div>
  );
}
