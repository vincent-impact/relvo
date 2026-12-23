import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LigneAjouter } from "@/components/shared/ligne-ajouter";
import { ListPanel } from "@/components/shared/list-panel";
import { ListeVide } from "@/components/shared/liste-vide";
import { Trash } from "@/components/shared/picto";
import {
  BarreRecherche,
  BoutonFiltres,
  PastilleFiltre,
} from "@/components/shared/recherche";
import { SegTabs } from "@/components/shared/seg-tabs";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CaseTemoin, Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";

// Les composants communs du rendu « Verre » (conception/design-system/
// 02-composants.md). Chacun existe UNE fois ; ce test tient ce qui ne se voit
// pas à la relecture d'un écran : la matière (les bons tokens), ce qu'un
// lecteur d'écran en reçoit, la zone de toucher, et le fait que personne ne
// redessine la pièce à la main à côté.

const ROOT = resolve(import.meta.dirname, "..");
const lire = (chemin: string) => readFileSync(join(ROOT, chemin), "utf8");
const rendre = (element: ReactElement) => renderToStaticMarkup(element);
const rien = () => {};

function* sources(dir: string): Generator<string> {
  for (const nom of readdirSync(dir)) {
    const p = join(dir, nom);
    if (statSync(p).isDirectory()) yield* sources(p);
    else if (/\.tsx$/.test(nom)) yield p;
  }
}

/** Les fichiers de `src/` qui portent `motif`, hors de ceux qui en sont le domicile. */
function porteurs(motif: RegExp, domiciles: string[]): string[] {
  return [...sources(join(ROOT, "src"))]
    .filter((p) => !domiciles.some((d) => p.endsWith(d)))
    .filter((p) => motif.test(readFileSync(p, "utf8")))
    .map((p) => p.slice(ROOT.length + 1));
}

describe("le bouton", () => {
  it("n'a qu'un style principal : l'aplat violet, texte blanc, pilule de 52 px", () => {
    const html = rendre(createElement(Button, null, "Créer le sujet"));
    for (const classe of ["bg-relvo", "text-white", "rounded-full", "h-13"]) {
      expect(html, classe).toContain(classe);
    }
    // aucune autre variante n'est un aplat violet
    const variantes = [
      "outline",
      "secondary",
      "verre",
      "ghost",
      "destructive",
      "link",
    ] as const;
    for (const variant of variantes) {
      expect(buttonVariants({ variant }), variant).not.toMatch(/\bbg-relvo\b/);
    }
  });

  it("ne dépend d'aucun survol : le produit est tactile", () => {
    for (const variant of [
      "default",
      "outline",
      "secondary",
      "verre",
      "ghost",
      "destructive",
      "link",
    ] as const) {
      expect(buttonVariants({ variant }), variant).not.toContain("hover:");
    }
  });

  it("écrit un geste qui efface en rouge, sans fond", () => {
    const classes = buttonVariants({ variant: "destructive" });
    expect(classes).toContain("text-urgent");
    expect(classes).not.toMatch(/\bbg-(urgent|destructive)/);
  });

  it("garde 44 px de zone de toucher à un bouton plus petit", () => {
    for (const size of ["xs", "icon-sm", "icon-xs"] as const) {
      expect(buttonVariants({ size }), size).toMatch(/after:absolute/);
    }
    for (const size of ["sm", "icon", "icon-lg"] as const) {
      expect(buttonVariants({ size }), size).toMatch(/\b(h-11|size-11)\b/);
    }
  });
});

describe("la case à cocher", () => {
  it("est carrée à coins arrondis, et se dit case à cocher", () => {
    const html = rendre(
      createElement(Checkbox, { "aria-label": "Marquer comme faite" }),
    );
    expect(html).toContain('role="checkbox"');
    expect(html).toContain('aria-checked="false"');
    expect(html).toContain("size-6");
    expect(html).toContain("rounded-(--rayon-case)");
    expect(html).toContain("border-contour");
    expect(html).not.toContain("rounded-full");
    // 24 px de dessin, 44 px de zone de toucher
    expect(html).toContain("after:-inset-3");
  });

  it("cochée, elle est violette pleine", () => {
    const html = rendre(
      createElement(Checkbox, { checked: true, "aria-label": "Faite" }),
    );
    expect(html).toContain('aria-checked="true"');
    expect(html).toContain("data-checked:bg-relvo");
  });

  it("personne d'autre ne dessine une case à la main", () => {
    // Une ligne est ELLE-MÊME la case — un message à ranger : toute la ligne
    // se touche. Elle n'en dessine pas le carré, elle pose le témoin de la
    // case commune.
    const lignes = porteurs(/role="checkbox"/, ["components/ui/checkbox.tsx"]);
    expect(lignes.sort()).toEqual([
      "src/components/conversations/conversation-thread.tsx",
    ]);
    for (const ligne of lignes) {
      const source = lire(ligne);
      expect(source, ligne).toContain("<CaseTemoin");
      expect(source, ligne).not.toMatch(/size-6[^"]*border-2/);
    }
    // le témoin a le dessin de la case : même carré, même violet une fois coché
    const vide = rendre(createElement(CaseTemoin, { coche: false }));
    const pleine = rendre(createElement(CaseTemoin, { coche: true }));
    for (const classe of ["size-6", "rounded-(--rayon-case)", "border-2"]) {
      expect(vide, classe).toContain(classe);
    }
    expect(vide).toContain("border-contour");
    expect(vide).toContain('aria-hidden="true"');
    expect(pleine).toContain("bg-relvo");
  });
});

describe("l'interrupteur", () => {
  it("se dit interrupteur, violet allumé, gris éteint, sans dégradé", () => {
    const html = rendre(createElement(Switch, { "aria-label": "WhatsApp" }));
    expect(html).toContain('role="switch"');
    expect(html).toContain("data-checked:bg-relvo");
    expect(html).toContain("data-unchecked:bg-eteint");
    expect(html).not.toMatch(/degrade|gradient/);
    expect(html).toContain("after:absolute");
  });

  it("personne d'autre ne dessine un interrupteur à la main", () => {
    // « Urgent », sur la fiche d'un sujet, est un bouton qui s'enfonce
    // (`aria-pressed`), pas un interrupteur.
    expect(porteurs(/role="switch"/, ["components/ui/switch.tsx"])).toEqual([]);
  });
});

describe("la carte en verre", () => {
  it("est en verre et ne porte pas d'ombre", () => {
    const carte = rendre(createElement(Card, null, "…"));
    expect(carte).toContain("verre");
    expect(carte).toContain('data-forme="carte"');
    expect(carte).not.toMatch(/\bshadow-/);
    expect(carte).not.toMatch(/\bbg-(white|card)\b/);
    expect(rendre(createElement(Card, { forme: "ligne" }, "…"))).toContain(
      'data-forme="ligne"',
    );
  });

  it("porte les listes : le panneau de liste est une carte", () => {
    const html = rendre(createElement(ListPanel, null, "…"));
    expect(html).toContain('data-slot="card"');
    expect(html).not.toMatch(/\bshadow-carte\b/);
  });
});

describe("la feuille du bas", () => {
  const feuille = lire("src/components/ui/sheet.tsx");

  it("est blanche, à coins hauts de 28 px, sur le voile, sa poignée en tête", () => {
    expect(feuille).toContain("data-[side=bottom]:rounded-t-(--rayon-feuille)");
    expect(feuille).toMatch(/"fixed z-50 flex flex-col bg-white /);
    expect(feuille).toContain("text-encre-feuille");
    expect(feuille).toContain("bg-voile");
    expect(feuille).toMatch(/side === "bottom" \? <SheetPoignee \/> : null/);
    expect(feuille).toContain("bg-contour-clair");
    // la zone sûre du bas de l'écran
    expect(feuille).toContain("env(safe-area-inset-bottom)");
  });

  it("se ferme en français", () => {
    expect(feuille).toContain('<span className="sr-only">Fermer</span>');
    expect(feuille).not.toContain(">Close<");
  });

  it("une confirmation est une feuille : une alerte, le regard sur la question, un seul bouton plein", () => {
    const confirmation = lire(
      "src/components/shared/feuille-de-confirmation.tsx",
    );
    expect(confirmation).toContain('side="bottom"');
    expect(confirmation).toContain('role="alertdialog"');
    // le bouton principal ne prend pas le focus d'office : un geste qui coûte
    // ne se confirme pas d'une touche partie trop vite
    expect(confirmation).toContain("initialFocus={titre}");
    // renoncer est un lien, jamais un second bouton plein
    expect(confirmation).toContain('variant="link"');
    // un geste qui efface : le bouton est rouge
    expect(confirmation).toContain('ton === "efface" && "bg-urgent"');
  });

  it("un sujet qui se balaie confirme par la feuille, et son bandeau annule", () => {
    const geste = lire("src/components/feed/swipeable-subject.tsx");
    expect(geste).toContain("<FeuilleDeConfirmation");
    expect(geste).not.toContain("ConfirmDialog");
    // le geste et son bandeau sont écrits une fois, pour la liste et la fiche
    expect(geste).toContain("useFinDeSujet(subjectId, titre)");
    expect(geste).not.toContain("validateSubjectAction");
    const fin = lire("src/hooks/use-fin-de-sujet.ts");
    expect(fin).toContain('toast("Sujet terminé", {');
    expect(fin).toContain("description: titre, action: annuler");
    expect(fin).toContain("reopenSubjectAction(subjectId)");
  });

  it("le menu de la fiche : une feuille au nom du sujet, les gestes de la liste", () => {
    const menu = lire("src/components/subject/fiche-menu.tsx");
    expect(menu).toContain('aria-label="Autres actions"');
    expect(menu).toContain('side="bottom"');
    for (const mot of [
      '"Renommer"',
      '"Fusionner avec un autre sujet"',
      '"Terminer le sujet"',
      '"Mettre à la corbeille"',
    ])
      expect(menu).toContain(mot);
    // la corbeille est le seul geste en rouge
    expect(menu).toContain('danger: geste === "corbeille"');
    // la feuille est celle de la page d'une conversation, écrite une fois
    expect(menu).toContain("<LignesDeMenu");
    expect(lire("src/components/shared/feuille-de-menu.tsx")).toContain(
      'danger ? "text-urgent" : "text-encre-feuille"',
    );
    // terminer et jeter sont les gestes du balayage, pas une seconde écriture
    expect(menu).toContain("useFinDeSujet(subjectId, titre)");
    expect(menu).not.toContain("validateSubjectAction");
    expect(menu).not.toContain("closeSubjectAction");
    // la même confirmation, seulement s'il reste des tâches, et elle dit combien
    expect(menu).toContain("else if (tachesOuvertes > 0) setConfirme(geste);");
    expect(menu).toContain("phrase={resteAFaire(tachesOuvertes)}");
    // rien ne supprime pour de bon depuis la fiche
    expect(menu).not.toContain("deleteSubjectAction");
    // pas de mise au point d'office dans une feuille du bas
    expect(menu).not.toContain("autoFocus");
    // l'intitulé ne se modifie plus sur place : il passe par le menu
    const page = lire("src/app/(shell)/(app)/sujets/[id]/page.tsx");
    expect(page).toContain("<FicheMenu");
    expect(page).toContain(
      "<h1 className={TITRE_DE_FICHE}>{subject.title}</h1>",
    );
  });

  it("supprimer un sujet pour de bon se confirme toujours, en rouge, la ligne retenue ouverte", () => {
    const geste = lire("src/components/feed/swipeable-done-subject.tsx");
    expect(geste).toContain("<FeuilleDeConfirmation");
    expect(geste).not.toContain("ConfirmDialog");
    expect(geste).toContain('ton="efface"');
    expect(geste).toContain("Ce geste ne s'annule pas.");
    expect(geste).toContain('retenue={confirmDelete ? "left" : null}');
    // supprimer n'a pas de chemin sans confirmation
    expect(geste.match(/deleteSubjectAction\(/g)).toHaveLength(1);
    expect(geste).toContain("onConfirmer={del}");
    // remettre en cours s'annule par le bandeau
    expect(geste).toContain('toast("Sujet remis en cours", {');
    expect(geste).toContain('label: "Annuler"');
  });

  it("une ligne en verre montre son geste en colonne : violet, rouge, ou gris pour ce qui retire sans effacer", () => {
    const balayage = lire("src/components/shared/swipe-row.tsx");
    expect(balayage).toContain("const COLONNE = 104;");
    expect(balayage).toMatch(/danger: "bg-urgent"/);
    expect(balayage).toMatch(/brand: "bg-relvo"/);
    expect(balayage).toMatch(/neutre: "bg-secondaire"/);
  });

  it("une feuille « Filtrer » : des groupes titrés de puces, les mêmes pour les sujets et les conversations", () => {
    const commun = lire("src/components/shared/recherche.tsx");
    expect(commun).toContain("export function TitreDeFiltre(");
    expect(commun).toContain("export function ChoixDeFiltre(");
    expect(commun).toContain('role="radio"');
    for (const feuille of [
      "src/components/feed/filtres-de-sujets.tsx",
      "src/components/conversations/filtres-de-conversations.tsx",
    ]) {
      const source = lire(feuille);
      expect(source, feuille).toContain('from "@/components/shared/recherche"');
      expect(source, feuille).toContain("<ChoixDeFiltre");
      expect(source, feuille).toContain('side="bottom"');
      expect(source, feuille).toContain("Tout effacer");
      // aucune puce redessinée sur place
      expect(source, feuille).not.toContain("shadow-[inset_0_0_0_1.5px");
    }
    // Conversations : la boîte, la nature, la présence d'un sujet ; la boîte
    // ne se propose qu'à partir de deux.
    const conversations = lire(
      "src/components/conversations/filtres-de-conversations.tsx",
    );
    for (const groupe of ["Boîte", "Nature", "Sujet"]) {
      expect(conversations).toContain(`aria-label="${groupe}"`);
    }
    expect(conversations).toContain("boites.length > 1 ?");
    // ce qui est posé se lit en pastilles, et se pose sans remonter la page
    const regard = lire(
      "src/components/conversations/conversation-filters.tsx",
    );
    expect(regard).toContain("<PastilleFiltre");
    expect(regard).toContain("poses={poses.length}");
    expect(regard).toContain("{ scroll: false }");
    // la page, la liste et le défilement lisent les mêmes critères
    for (const lecteur of [
      "src/app/(shell)/(app)/conversations/page.tsx",
      "src/server/actions/conversations.ts",
    ]) {
      expect(lire(lecteur), lecteur).toContain("criteresDe(regard)");
    }
  });

  it("la page Conversations n'a qu'une liste : ni ciel ni cases, et sa recherche se colle", () => {
    const page = lire("src/app/(shell)/(app)/conversations/page.tsx");
    expect(page).not.toContain("RelvoHeader");
    expect(page).toContain("Vos échanges, par e-mail et par WhatsApp");
    // le compte est celui de la liste : les mêmes critères
    expect(page).toContain("countConversationItems(db, criteresDe(regard))");
    const regard = lire(
      "src/components/conversations/conversation-filters.tsx",
    );
    expect(regard).not.toContain("IndicatorTabs");
    // la même rangée, collée — pas une copie du champ
    expect(regard).toContain("usePasseLeHaut(repere)");
    expect(regard).toMatch(/"sticky top-0 z-20[^"]*"/);
    expect(regard.match(/<BarreRecherche/g)).toHaveLength(1);
    // « Afficher » est le premier groupe de la feuille
    const feuille = lire(
      "src/components/conversations/filtres-de-conversations.tsx",
    );
    expect(feuille.indexOf('aria-label="Afficher"')).toBeGreaterThan(-1);
    expect(feuille.indexOf('aria-label="Afficher"')).toBeLessThan(
      feuille.indexOf('aria-label="Nature"'),
    );
    // la liste dit combien elle en montre
    expect(
      lire("src/components/conversations/conversation-list.tsx"),
    ).toContain("phraseDuCompte(total, afficher)");
  });

  it("une conversation s'ignore, se réactive et se classe d'un balayage — et le bandeau annule", () => {
    const liste = lire("src/components/conversations/conversation-list.tsx");
    // la ligne commune, en verre : gris pour ignorer, violet pour le reste
    expect(liste).toContain("<SwipeRow");
    for (const [mot, ton] of [
      ["Ignorer", "neutre"],
      ["Réactiver", "brand"],
      ["Classer", "brand"],
    ]) {
      expect(liste, mot).toMatch(
        new RegExp(`label: "${mot}",\\s+icon: \\w+,\\s+tone: "${ton}"`),
      );
    }
    // la confirmation est la feuille du bas commune, et seulement quand ça coûte
    expect(liste).toContain("<FeuilleDeConfirmation");
    expect(liste).not.toContain("AlertDialog");
    expect(liste).toContain("coutDIgnorer(data.sujets)");
    expect(liste).toContain('question="Ignorer cette conversation ?"');
    expect(liste).toContain('garder="Garder la conversation"');
    // chaque geste s'annonce, et s'annule par le geste inverse — écrit une
    // fois, pour la liste et pour la page d'une conversation
    expect(liste).toContain("useSourdine(data.id, data.title, {");
    const geste = lire("src/hooks/use-sourdine.ts");
    expect(geste).toContain('label: "Annuler"');
    expect(geste).toMatch(
      /annoncer\("Conversation ignorée", titre, \(\) =>\s+reactivateConversationAction\(conversationId\),/,
    );
    expect(geste).toMatch(
      /\(\) => ignoreConversationAction\(conversationId\),/,
    );
    // une relecture incomplète se dit, et ne s'annule pas
    expect(geste).toMatch(
      /if \(retour && !retour\.complet\) \{\s+toast\.error\(/,
    );
  });

  it("une liste de conversations vide dit son état dans la carte commune", () => {
    const liste = lire("src/components/conversations/conversation-list.tsx");
    expect(liste).toContain("<ListeVide");
    expect(liste).toContain("listeVide(regard, { boiteReliee })");
    expect(liste).toContain("picto={PICTO_DU_VIDE[vide.genre]}");
    // plus de bloc de Relvo ni de phrases à elle
    expect(liste).not.toContain("RelvoBlock");
  });

  it("la recherche est la même sur la page Sujets et sur la page Conversations", () => {
    const sujets = lire("src/components/feed/feed-view.tsx");
    const conversations = lire(
      "src/components/conversations/conversation-filters.tsx",
    );
    for (const page of [sujets, conversations]) {
      // le même champ, les mêmes mots, la même carte de ce qu'elle reconnaît
      expect(page).toContain("<BarreRecherche");
      expect(page).toContain('placeholder="Contact, sujet ou dossier"');
      expect(page).toContain("<SuggestionsDeRecherche");
    }
    // ce que la page Conversations reconnaît vient de la même règle
    const page = lire("src/app/(shell)/(app)/conversations/page.tsx");
    expect(page).toContain("suggestions(");
    expect(page).toContain("matiereDeRecherche(db)");
    // la base cherche : le texte part vers l'adresse après un délai
    expect(conversations).toContain("DELAI_DE_RECHERCHE_MS");
  });

  it("une conversation se retire du sujet d'un balayage, et le bandeau la remet", () => {
    const liste = lire("src/components/subject/subject-conversations-list.tsx");
    // la ligne commune, en verre, un seul sens : vers la gauche, sur le gris
    expect(liste).toContain("<SwipeRow");
    expect(liste).toContain('label: "Retirer"');
    expect(liste).toContain('tone: "neutre"');
    expect(liste).not.toMatch(/<SwipeRow[^>]*\bright=/);
    // c'est le geste « délier » de la page d'une conversation, écrit une fois
    expect(liste).toContain("useDeliaison()");
    expect(liste).toContain('mot: "Conversation retirée du sujet"');
    expect(liste).not.toMatch(
      /delierConversationAction|annulerDeliaisonAction/,
    );
    const geste = lire("src/hooks/use-deliaison.ts");
    expect(geste).toContain("delierConversationAction({");
    expect(geste).toContain("annulerDeliaisonAction({");
    expect(geste).toContain('label: "Annuler"');
    // l'autre bout : la page d'une conversation se délie d'un sujet
    const onglets = lire(
      "src/components/conversations/onglets-conversation.tsx",
    );
    expect(onglets).toContain("useDeliaison()");
    expect(onglets).toContain('mot: "Conversation déliée du sujet"');
    expect(onglets).not.toMatch(
      /delierConversationAction|annulerDeliaisonAction/,
    );
    // un sujet fini ne se défait pas
    expect(lire("src/app/(shell)/(app)/sujets/[id]/page.tsx")).toContain(
      'retirable={subject.status === "open"}',
    );
  });

  it("le corps de la fiche ne rend qu'un volet, celui de l'onglet ouvert", () => {
    const corps = lire("src/components/subject/subject-body.tsx");
    expect(corps).toContain("{volets[tab]}");
  });

  it("la fiche défilée : une bande en verre, l'en-tête réduit et les onglets", () => {
    // le mécanisme est écrit une fois, pour la fiche et la page d'une conversation
    const ecran = lire("src/components/layout/fiche-defilante.tsx");
    // collée sans hauteur, elle ne déplace rien ; elle ne paraît que défilée
    expect(ecran).toContain('<div className="sticky top-0 z-20 h-0">');
    expect(ecran).toMatch(/\{colle \? \(\s*<div className="verre /);
    // les mêmes onglets, écrits une fois
    expect(ecran.match(/\{rangee\(/g)).toHaveLength(2);
    // sous la bande, l'en-tête ne se touche ni ne se voit
    expect(ecran).toContain(
      '<div className={cn(colle && "invisible")} inert={colle}>',
    );
    // le repère porte son seuil : la hauteur de l'en-tête réduit
    expect(ecran).toContain("style={{ top: `calc(-1 * ${HAUT_REDUIT})` }}");

    const corps = lire("src/components/subject/subject-body.tsx");
    expect(corps).toContain("<FicheDefilante");
    // le retour, l'intitulé sur une ligne, les autres actions
    expect(corps).toContain("<RetourDeFiche href={retour} />");
    expect(corps).toMatch(/<h1 className="[^"]*truncate[^"]*text-\[17px\]/);
    expect(corps).toContain("{menu}");
    expect(corps.match(/<SegTabs/g)).toHaveLength(1);
    // ouvrir un onglet depuis la bande pose son volet juste sous elle
    expect(corps).toContain("sousLaBandeRef.current?.();");
    // un onglet court ouvert depuis la bande tient sous elle
    expect(ecran).toContain("aDefile ? { minHeight: VOLET_TENU }");
    // la flèche de la fiche est écrite une fois, pour l'en-tête et sa réduction
    const entete = lire("src/components/subject/fiche-entete.tsx");
    expect(entete).toContain("export function RetourDeFiche(");
    expect(entete.match(/transitionTypes=\{\[ECRAN_RETOUR\]\}/g)).toHaveLength(
      1,
    );
    // le volet des tâches dispose côté serveur ce que la page lui passe
    expect(lire("src/components/subject/informations-pane.tsx")).not.toContain(
      '"use client"',
    );
  });

  it("« Nouveau sujet » est une feuille : un intitulé, des puces, aucun clavier d'office", () => {
    const feuille = lire("src/components/feed/nouveau-sujet.tsx");
    expect(feuille).toContain('side="bottom"');
    expect(feuille).not.toContain("autoFocus");
    // la puce vide est la puce « + … » commune
    expect(feuille).toContain("puceAjouterClasses");
    // chaque choix est un groupe de boutons radio nommé
    expect(feuille).toContain('aria-label="Activité du sujet"');
    expect(feuille).toContain('aria-label="Dossier du sujet"');
    expect(feuille).toContain('aria-label="Interlocuteur du sujet"');
    expect(feuille).toContain("aria-pressed={urgent}");
    // les règles ne vivent pas dans le composant
    expect(feuille).toContain("nouveauSujet({");
    // la page Sujets l'ouvre, elle ne mène plus à une page de création
    const page = lire("src/components/feed/feed-view.tsx");
    expect(page).toContain("<NouveauSujet");
    expect(page).not.toContain("/sujets/nouveau");
  });

  it("la fiche d'un sujet fini le dit, et ne propose que de le remettre en cours", () => {
    const fin = lire("src/components/subject/fiche-fin.tsx");
    expect(fin).toContain("reopenSubjectAction(subjectId)");
    expect(fin).toContain('toast("Sujet remis en cours", {');
    expect(fin).toContain('label: "Annuler"');
    // « Annuler » le renvoie d'où il vient : terminé, ou à la corbeille.
    expect(fin).toContain("closeSubjectAction(subjectId)");
    expect(fin).toContain("validateSubjectAction(subjectId)");
    // aucune suppression depuis la fiche
    expect(fin).not.toContain("deleteSubjectAction");
  });

  it("la fiche d'un sujet n'a qu'un texte, et sa feuille dit ce qu'écrire y fait", () => {
    const texte = lire("src/components/subject/fiche-texte.tsx");
    // une carte en verre signée, un crayon, une feuille du bas
    expect(texte).toContain('"Relvo"');
    expect(texte).toContain('"Votre texte"');
    expect(texte).toContain('aria-label="Modifier ce texte"');
    expect(texte).toContain('side="bottom"');
    expect(texte).toContain(
      "Votre texte remplace celui de Relvo sur ce sujet.",
    );
    // on écrit SON texte : celui de Relvo n'est jamais touché d'ici
    expect(texte).toContain("description: saisi || null");
    expect(texte).not.toContain("summary:");
    // pas de mise au point d'office dans une feuille du bas
    expect(texte).not.toContain("autoFocus");
    // le premier onglet ne résume plus le sujet par lui-même
    const onglet = lire("src/components/subject/informations-pane.tsx");
    for (const mort of ["Où on en est", "Prochaine étape", "Dialog"])
      expect(onglet).not.toContain(mort);
    // et la page lit la règle du domaine, pas la sienne
    const page = lire("src/app/(shell)/(app)/sujets/[id]/page.tsx");
    expect(page).toContain("texteDuSujet(subject)");
    expect(page).not.toContain("situationWhere");
  });

  it("ce que Relvo propose sur la fiche : une phrase, un bouton plein, un lien", () => {
    const propose = lire("src/components/subject/fiche-propose.tsx");
    // les deux gestes viennent du bouton du registre
    expect(propose).toContain('from "@/components/ui/button"');
    expect(propose).toContain('variant="link"');
    // terminer : la phrase, les deux mots, et le bandeau qui annule
    expect(propose).toContain(
      '"Tout est fait : vous pouvez terminer ce sujet."',
    );
    expect(propose).toContain('mot: "Terminer le sujet"');
    expect(propose).toContain('mot: "Pas encore"');
    expect(propose).toContain("validateSubjectAction(subjectId)");
    expect(propose).toContain("dismissResolutionAction(subjectId)");
    expect(propose).toContain('toast("Sujet terminé", {');
    expect(propose).toContain("reopenSubjectAction(subjectId)");
    // Relvo ne poursuit que SON texte ; sinon il prend sa propre carte
    const texte = lire("src/components/subject/fiche-texte.tsx");
    expect(texte).toContain('proposeDeTerminer && de === "relvo"');
    expect(texte).toContain('aria-label="Ce que Relvo propose"');
    // un sujet proche : la même forme, et son intitulé l'ouvre
    const proches = lire("src/components/subject/sujets-proches.tsx");
    expect(proches).toContain('aria-label="Sujet proche"');
    expect(proches).toContain("Ce sujet ressemble à «");
    expect(proches).toContain('mot: "Fusionner"');
    expect(proches).toContain('mot: "Ce n’est pas lié"');
    expect(proches).toContain("<GestesProposes");
    expect(proches).toContain("href={`/sujets/${proche.id}");
    // l'étiquette en tête et la proposition lisent la même règle
    const page = lire("src/app/(shell)/(app)/sujets/[id]/page.tsx");
    expect(page).toContain("proposeDeTerminer={aTerminer}");
    expect(page).toContain("resolutionSuggested: aTerminer,");
  });

  it("ranger un sujet : les dossiers de son activité, et une autre activité si l'on veut", () => {
    const feuille = lire("src/components/subject/ranger-le-sujet.tsx");
    expect(feuille).toContain('side="bottom"');
    expect(feuille).toContain('aria-label="Dossier du sujet"');
    expect(feuille).toContain("Sans dossier");
    // elle ne liste que les dossiers de l'activité regardée
    expect(feuille).toContain("regardee.dossiers.map(");
    // le lien n'existe qu'avec plusieurs activités, et ne range rien lui-même
    expect(feuille).toContain("activites.length > 1 ?");
    expect(feuille).toContain("Passer dans une autre activité");
    expect(feuille.match(/onRanger\(/g)).toHaveLength(1);
    // les lignes sont la carte de choix commune, celle de « Nouveau sujet »
    expect(feuille).toContain('from "@/components/shared/choix"');
    expect(lire("src/components/feed/nouveau-sujet.tsx")).toContain(
      'from "@/components/shared/choix"',
    );
    // la pastille de tête ouvre cette feuille, et le bandeau annule ; sans
    // activité il n'y a nulle part où ranger : elle ne s'ouvre pas, et rien
    // n'invite à ranger — l'arbre des dossiers n'a plus de feuille (M37.8)
    const pastille = lire("src/components/subject/fiche-rangement.tsx");
    expect(pastille).toContain("<RangerLeSujet");
    expect(pastille).not.toContain("RangerDansSheet");
    expect(pastille).toMatch(/if \(!activite\) \{\s+return pastille \?/);
    expect(pastille).toContain('label: "Annuler"');
  });

  it("l'arbre des dossiers n'a plus d'écran, et ses adresses mènent ailleurs (M37.8)", () => {
    // ni fiche d'un dossier, ni composants à elle, ni actions de l'arbre : ce
    // qui reste de lui vit dans le domaine, pour le passage (M37.10)
    for (const parti of [
      "src/app/(shell)/(app)/memoire",
      "src/app/(shell)/(app)/sujets/nouveau",
      "src/components/memoire",
      "src/server/actions/folders.ts",
    ]) {
      expect(() => statSync(join(ROOT, parti)), parti).toThrow();
    }
    const config = lire("next.config.ts");
    expect(config).toMatch(
      /source: "\/:page\(memoire\|dossiers\)\/:reste\+",\s+destination: "\/activites"/,
    );
    expect(config).toMatch(/source: "\/sujets\/nouveau", destination: "\/fil"/);
    // un geste de l'échange ne mène plus à la fiche d'un dossier
    expect(lire("src/lib/echange-resultats.ts")).not.toContain("/memoire");
    expect(lire("src/components/relvo-chat/relvo-fil.tsx")).not.toContain(
      "/memoire",
    );
  });

  it("dans la fiche d'un sujet, une conversation et un document sont des lignes en verre", () => {
    const conversations = lire(
      "src/components/subject/subject-conversations-list.tsx",
    );
    const document = lire("src/components/subject/document-row.tsx");
    for (const source of [conversations, document]) {
      expect(source).toContain("verre flex");
      expect(source).toContain("rounded-(--rayon-ligne)");
      expect(source).not.toContain("ListPanel");
    }
    // la conversation dit sa boîte, du même mot que la ligne du sujet
    expect(conversations).toContain("{row.boite}");
    // on ajoute en première ligne, avant la liste
    expect(conversations.indexOf("Ajouter une conversation")).toBeLessThan(
      conversations.indexOf("rows.map("),
    );
    // sans rien, la liste le dit sous son pictogramme
    expect(conversations).toContain('titre="Aucune conversation."');
    const page = lire("src/app/(shell)/(app)/sujets/[id]/page.tsx");
    expect(page).toContain('titre="Aucun document."');
    expect(page).toContain(
      'detail="Les pièces jointes de ce sujet arrivent ici."',
    );
  });

  it("aucune feuille ne redessine sa poignée ni sa matière", () => {
    for (const chemin of porteurs(/side="bottom"/, [
      "components/ui/sheet.tsx",
    ])) {
      const source = lire(chemin);
      expect(source, chemin).not.toMatch(/La poignée/);
      expect(source, chemin).not.toMatch(/shadow-feuille/);
    }
  });
});

describe("le bandeau qui suit un geste", () => {
  const bandeau = lire("src/components/ui/sonner.tsx");
  const css = lire("src/app/globals.css");

  it("se pose en haut de l'écran, en aplat d'encre", () => {
    expect(bandeau).toContain('position="top-center"');
    expect(bandeau).toContain('"--normal-bg": "var(--encre)"');
    expect(bandeau).toContain('"--border-radius": "var(--rayon-ligne)"');
    expect(bandeau).toContain('actionButton: "bandeau-action"');
  });

  it("se pose sous la barre d'état du téléphone, jamais derrière l'heure", () => {
    expect(bandeau).toContain('"calc(env(safe-area-inset-top, 0px) + 16px)"');
    // Côté par côté : une seule valeur décalerait aussi la gauche et la droite.
    expect(bandeau).toContain(
      "{ top: SOUS_LA_BARRE_D_ETAT, right: 16, bottom: 16, left: 16 }",
    );
    expect(bandeau).toContain("offset={DECALAGE}");
    expect(bandeau).toContain("mobileOffset={DECALAGE}");
    expect(bandeau).not.toMatch(/[oO]ffset=\{16\}/);
  });

  it("donne 56 px au bandeau et 44 px à « Annuler », dans ses couleurs", () => {
    const regle = (fin: string) =>
      css.split(`.bandeau[data-sonner-toast]${fin} {`)[1]?.split("}")[0] ?? "";
    expect(regle('[data-styled="true"]')).toMatch(/min-height:\s*56px/);
    const action = regle(" [data-button].bandeau-action");
    expect(action).toMatch(/height:\s*44px/);
    expect(action).toMatch(/color:\s*var\(--bandeau-action\)/);
    expect(regle(" [data-description].bandeau-detail")).toMatch(
      /color:\s*var\(--bandeau-texte\)/,
    );
    expect(regle(" [data-title].bandeau-titre")).toMatch(/font-weight:\s*800/);
  });

  it("n'est monté qu'une fois", () => {
    expect(porteurs(/<Toaster\b/, ["components/ui/sonner.tsx"])).toEqual([
      "src/app/(shell)/layout.tsx",
    ]);
  });
});

describe("les onglets soulignés", () => {
  const onglets = (overlap = false) =>
    rendre(
      createElement(SegTabs, {
        value: "taches",
        onValueChange: rien,
        overlap,
        options: [
          { value: "fil", label: "Fil", count: 0 },
          { value: "taches", label: "Tâches", count: 3 },
          { value: "sujets", label: "Sujets", count: 12 },
        ],
      }),
    );

  it("souligne l'onglet ouvert, et ne le remplit jamais", () => {
    const html = onglets();
    expect(html).toContain('role="tablist"');
    expect(html.match(/aria-selected="true"/g)).toHaveLength(1);
    expect(
      html.match(/shadow-\[inset_0_-3px_0_var\(--relvo\)\]/g),
    ).toHaveLength(1);
    expect(html).toContain("border-filet-fort");
    // aucun onglet en aplat violet : le violet plein est une action
    expect(html).not.toMatch(/<button[^>]*\bbg-relvo\b/);
  });

  it("n'affiche pas un compteur à zéro", () => {
    const html = onglets();
    expect(html).toContain(">3<");
    expect(html).toContain(">12<");
    expect(html).not.toContain(">0<");
  });

  it("étalés, les mots gardent leur largeur et leur compte se dit toujours, zéro compris", () => {
    const html = rendre(
      createElement(SegTabs, {
        value: "documents",
        onValueChange: rien,
        etale: true,
        libelle: "Contenu du sujet",
        options: [
          { value: "informations", label: "Tâche", count: 0 },
          {
            value: "conversations",
            label: "Conversation",
            count: 1,
            dot: true,
          },
          { value: "documents", label: "Documents", count: 4 },
        ],
      }),
    );
    expect(html).toMatch(/role="tablist" aria-label="Contenu du sujet"/);
    expect(html).toMatch(/role="tablist"[^>]*class="[^"]*\bjustify-between\b/);
    expect(html).not.toContain("grid-template-columns");
    expect(html).toContain(">0<");
    // le compte de l'onglet ouvert est violet pâle, les autres neutres
    expect(html).toMatch(/bg-relvo-pale text-relvo-texte[^>]*>4</);
    // du nouveau : un point rouge après le compte, et il se lit
    expect(html.match(/bg-urgent/g)).toHaveLength(1);
    expect(html).toContain("Du nouveau");
    // toujours souligné, jamais rempli
    expect(
      html.match(/shadow-\[inset_0_-3px_0_var\(--relvo\)\]/g),
    ).toHaveLength(1);
  });

  it("comptés, les onglets gardent des colonnes égales et disent leur compte, zéro compris", () => {
    const html = rendre(
      createElement(SegTabs, {
        value: "fil",
        onValueChange: rien,
        comptes: true,
        libelle: "Contenu de la conversation",
        options: [
          { value: "fil", label: "Fil" },
          { value: "taches", label: "Tâche", count: 0 },
          { value: "sujets", label: "Sujets", count: 2 },
        ],
      }),
    );
    // trois colonnes égales : les mots sont centrés
    expect(html).toContain("grid-template-columns:repeat(3, minmax(0, 1fr))");
    expect(html).not.toMatch(/\bjustify-between\b/);
    // le fil ne se compte pas ; les deux autres toujours
    expect(html).toContain(">0<");
    expect(html).toContain(">2<");
    expect(html.match(/chiffre inline-flex/g)).toHaveLength(2);
    expect(html).toContain("text-[15px]");
  });

  it("la page d'une conversation prend ses onglets à la règle", () => {
    const page = lire("src/components/conversations/conversation-detail.tsx");
    expect(page.match(/<SegTabs/g)).toHaveLength(1);
    expect(page).toContain("comptes");
    expect(page).toContain("ongletsDeConversation({");
    // toutes les tâches, faites comprises : l'onglet dit ensuite combien le sont
    expect(page).toContain("taches: taches.length,");
  });

  it("la fiche d'un sujet n'a pas d'autres onglets", () => {
    const corps = lire("src/components/subject/subject-body.tsx");
    expect(corps).toContain("<SegTabs");
    expect(corps).toContain("etale");
    expect(corps).not.toContain("iconOnly");
    // les mots et leurs comptes viennent de la règle (`lib/sujet-fiche`)
    expect(corps).toContain("ongletsDeFiche(");
  });

  it("garde une carte sous lui quand il est posé sur un ciel", () => {
    expect(onglets(true)).toMatch(/role="tablist" class="[^"]*\bverre\b/);
    expect(onglets(false)).not.toMatch(/role="tablist" class="[^"]*\bverre\b/);
  });
});

describe("la ligne « Ajouter »", () => {
  it("est un bouton en pointillé, son mot en violet, le « + » dans 44 px", () => {
    const html = rendre(createElement(LigneAjouter, null, "Ajouter une tâche"));
    expect(html).toMatch(/^<button type="button"/);
    expect(html).toContain("border-dashed");
    expect(html).toContain("border-contour-doux");
    expect(html).toContain("text-relvo-texte");
    expect(html).toContain("size-11");
    expect(html).toContain("Ajouter une tâche");
  });

  it("personne ne redessine une ligne en pointillé à la main", () => {
    // Les derniers écrans qui en portaient sont partis avec l'arbre (M37.8).
    expect(
      porteurs(/border-dashed/, ["components/shared/ligne-ajouter.tsx"]),
    ).toHaveLength(0);
  });
});

describe("une liste vide", () => {
  it("dit l'état, puis quoi en attendre, dans une carte en verre", () => {
    const html = rendre(
      createElement(ListeVide, {
        titre: "Aucune tâche en retard.",
        detail: "Tout est à jour.",
      }),
    );
    expect(html).toContain("verre");
    expect(html).toContain("Aucune tâche en retard.");
    expect(html).toContain("Tout est à jour.");
    expect(html).not.toContain("text-center");
    expect(html).not.toContain("<svg");
  });

  it("sur la page Sujets, se centre sous le pictogramme de sa case", () => {
    const html = rendre(
      createElement(ListeVide, {
        picto: Trash,
        titre: "La corbeille est vide.",
        detail: "Glissez un sujet vers la gauche pour l'y mettre.",
      }),
    );
    expect(html).toContain("text-center");
    expect(html).toContain("size-14");
    expect(html).toContain("bg-relvo-pale");
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain("<svg");
  });

  it("sur l'accueil, sans carte : le pictogramme de la case en grand, gris clair, et des phrases grises", () => {
    const html = rendre(
      createElement(ListeVide, {
        ample: true,
        picto: Trash,
        titre: "Aucune tâche en retard.",
        detail: "Tout est à jour.",
      }),
    );
    expect(html).toContain('data-slot="liste-vide-ample"');
    expect(html).not.toContain("verre");
    expect(html).not.toContain("bg-relvo-pale");
    expect(html).toContain("size-24");
    expect(html).toContain("text-contour-doux/45");
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain("Aucune tâche en retard.");
    expect(html).not.toContain("sr-only");
    // Un titre que le pictogramme dit déjà se tait : il reste au lecteur d'écran.
    const muet = rendre(
      createElement(ListeVide, {
        ample: true,
        muet: true,
        picto: Trash,
        titre: "Rien de prévu aujourd'hui.",
        detail: null,
      }),
    );
    expect(muet).toMatch(
      /<p class="sr-only">Rien de prévu aujourd&#x27;hui\.<\/p>/,
    );
  });

  it("les trois listes de l'accueil prennent cette forme, sous le pictogramme de leur case", () => {
    const jour = lire("src/components/home/calendrier-du-jour.tsx");
    const listes = lire("src/components/home/listes-de-taches.tsx");
    expect(jour).toContain("picto={PICTOS_DES_CASES.aujourdhui}");
    expect(listes).toContain("picto={PICTOS_DES_CASES.afaire}");
    expect(listes).toContain("picto={PICTOS_DES_CASES.retard}");
    for (const source of [jour, listes]) {
      const vides = source.match(/<ListeVide[^>]*>/g) ?? [];
      expect(vides.length).toBeGreaterThan(0);
      for (const v of vides) expect(v).toMatch(/\bample\b/);
    }
  });

  it("la page Sujets n'a qu'une forme d'état vide, pour ses trois listes", () => {
    const page = lire("src/components/feed/feed-view.tsx");
    expect(page.match(/<ListeVide/g)).toHaveLength(1);
    expect(page).toContain("picto={PICTO_DE_CASE[ouverte]}");
    expect(page).not.toContain("RelvoBlock");
  });
});

describe("la recherche et les filtres", () => {
  it("la barre est un champ de recherche nommé, en verre", () => {
    const html = rendre(
      createElement(BarreRecherche, {
        value: "",
        onValueChange: rien,
        placeholder: "Contact, sujet ou dossier",
        label: "Rechercher une conversation",
      }),
    );
    expect(html).toContain('role="search"');
    expect(html).toContain('type="search"');
    expect(
      html.match(/aria-label="Rechercher une conversation"/g),
    ).toHaveLength(2);
    expect(html).toContain("verre");
    expect(html).toContain("h-11");
    // 16 px : en dessous, Safari zoome sur le champ
    expect(html).toContain("text-base");
    // rien à effacer tant que rien n'est saisi
    expect(html).not.toContain("Effacer la recherche");
  });

  it("propose d'effacer ce qui est saisi", () => {
    const html = rendre(
      createElement(BarreRecherche, {
        value: "Lumen",
        onValueChange: rien,
        label: "Rechercher une conversation",
      }),
    );
    expect(html).toContain('aria-label="Effacer la recherche"');
  });

  it("le bouton de filtres dit combien de filtres sont posés", () => {
    const sans = rendre(createElement(BoutonFiltres));
    expect(sans).toContain('aria-label="Filtrer"');
    expect(sans).not.toContain("bg-relvo");
    expect(rendre(createElement(BoutonFiltres, { poses: 1 }))).toContain(
      'aria-label="Filtrer : 1 filtre posé"',
    );
    const deux = rendre(createElement(BoutonFiltres, { poses: 2 }));
    expect(deux).toContain('aria-label="Filtrer : 2 filtres posés"');
    expect(deux).toContain(">2<");
    expect(deux).toContain("size-11");
  });

  it("un filtre posé se retire d'un toucher, et le dit", () => {
    const html = rendre(
      createElement(PastilleFiltre, { onRetirer: rien }, "Avec sujet"),
    );
    expect(html).toContain('aria-label="Avec sujet. Retirer ce filtre"');
    expect(html).toContain('aria-pressed="true"');
    expect(html).toContain("bg-relvo-pale");
    expect(html).toContain("text-relvo-texte");
    expect(html).toContain("after:absolute");
  });
});
