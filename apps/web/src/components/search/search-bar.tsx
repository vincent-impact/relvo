"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { BarreRecherche } from "@/components/shared/recherche";

// La recherche transverse, en tête de /recherche. Elle soumet vers
// /recherche?q=… : la page rend les résultats côté serveur. La barre est celle
// de toutes les listes (`shared/recherche`).

export function SearchBar({ initial = "" }: { initial?: string }) {
  const router = useRouter();
  const [value, setValue] = useState(initial);

  function submit(q: string) {
    const trimmed = q.trim();
    router.push(
      trimmed ? `/recherche?q=${encodeURIComponent(trimmed)}` : "/recherche",
    );
  }

  return (
    <div className="mx-4 mt-4 flex">
      <BarreRecherche
        autoFocus
        value={value}
        onValueChange={setValue}
        onSubmit={submit}
        placeholder="Un sujet, une référence, un contact"
        label="Rechercher un sujet"
      />
    </div>
  );
}
