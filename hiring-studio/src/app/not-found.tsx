import Link from "next/link";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty";

export default function NotFound() {
  return (
    <EmptyState
      className="max-w-xl"
      title="Niet gevonden"
      description="Deze pagina of vacature bestaat niet (meer)."
      action={
        <Button asChild variant="secondary" size="sm">
          <Link href="/vacatures">Naar vacatureoverzicht</Link>
        </Button>
      }
    />
  );
}
