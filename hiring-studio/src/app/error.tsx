"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <Card className="max-w-2xl">
      <CardHeader>
        <CardTitle>Er ging iets mis</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-muted-foreground">{error.message}</p>
        <p className="text-xs text-muted-foreground">
          Is de database nog niet ingericht? Voer dan <code>npm run setup</code>{" "}
          uit in de projectmap.
        </p>
        <Button onClick={reset} variant="secondary">
          Opnieuw proberen
        </Button>
      </CardContent>
    </Card>
  );
}
