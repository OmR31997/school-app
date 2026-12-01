import { PageLoader } from "@/components/ui/PageLoader";

export default function PublicLoading() {
  return (
    <main className="flex-1 min-h-[50vh] flex items-center justify-center bg-background">
      <PageLoader message="Indian Public School" variant="full" />
    </main>
  );
}
