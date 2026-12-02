# Lit les résultats de la simulation 3 et n'imprime que des agrégats.
import json, collections, statistics, sys
from datetime import datetime, timedelta, timezone

S = "/private/tmp/claude-501/-Users-vinz-Code-Projets-relvo/4177b317-c398-41ca-9661-014a3e347c96/scratchpad/sim/"
nom = sys.argv[1] if len(sys.argv) > 1 else "passe4"
R = [json.loads(l) for l in open(S + nom + ".jsonl") if l.strip()]
D = S + "data/"
messages = json.load(open(D + "messages.json"))
sujets = {s["id"]: s for s in json.load(open(D + "sujets.json"))}
cout = json.load(open(D + "cout.json"))
tprod = json.load(open(D + "taches_prod.json"))
fin = datetime.fromisoformat(open(D + "fin.txt").read().strip().replace(" ", "T").replace("+00", "+00:00"))
debut = fin - timedelta(days=7)
def dt(x):
    d = datetime.fromisoformat(x.replace("Z", "+00:00"))
    return d if d.tzinfo else d.replace(tzinfo=timezone.utc)
C = collections.Counter
pct = lambda a, b: f"{100*a/b:.0f} %" if b else "—"

print("== VOLUME ==")
print("messages:", len(messages), "| événements:", len(R), "| conversations touchées (ancien modèle):", len({m["conv"] for m in messages}), "| (nouveau):", len({r["cle"] for r in R}))
anc = C("whatsapp" if m["type"] == "whatsapp_direct" else "email" for m in {m["conv"]: m for m in messages}.values())
print("  ancien:", dict(anc), "| nouveau par genre:", dict(C(g for _, g in {(r["cle"], r["genre"]) for r in R})))

print("\n== ISSUES ==")
ci = C(r["issue"] for r in R); cm = C()
for r in R: cm[r["issue"]] += len(r["messages"])
for k in ci: print(f"  {k}: {ci[k]} événements ({pct(ci[k], len(R))}), {cm[k]} messages")
print("  échecs:", C(r.get("motif", "")[:60] for r in R if r["issue"] == "echec").most_common(3))

A = [r for r in R if r["issue"] == "appel"]
print("\n== COÛT ==")
tot = sum(r["eur"] for r in A)
print(f"appels: {len(A)} | total: {tot:.3f} € | par appel: {100*tot/len(A):.4f} centime")
J = lambda k: sum(r["jetons"][k] for r in A) / len(A)
entree = J("entree") + J("cacheLecture") + J("cacheEcriture")
print(f"entrée moy: {entree:.0f} jetons (relus en cache {J('cacheLecture'):.0f} = {pct(J('cacheLecture'), entree)}) | sortie moy: {J('sortie'):.0f} (dont raisonnement {J('raisonnement'):.0f}) | durée moy: {sum(r['ms'] for r in A)/len(A)/1000:.1f} s")
par = collections.defaultdict(float)
for r in A: par[r["compte"]] += r["eur"]
v = sorted(par.values(), reverse=True)
print("par compte sur 7 j (€):", [round(x, 3) for x in v])
print(f"projeté sur 30 j : max {v[0]*30/7:.2f} €, médiane {statistics.median(v)*30/7:.2f} €, total {tot*30/7:.2f} €")
prod = [c for c in cout if c["type"] in ("email_subject", "whatsapp_direct")]
pa = sum(c["appels"] for c in prod); pe = sum(float(c["eur"]) for c in prod)
print(f"PRODUCTION même fenêtre, hors groupes : {pa} appels, {pe:.3f} € ({100*pe/pa:.4f} c/appel)")

print("\n== QUESTION 1 · CONTINUITÉ ==")
print("C0, tous:", dict(C(r["c0"] for r in A)))
nat = [r for r in A if r.get("actualiteNative")]
print(f"C0, actualité écrite par la simulation ({len(nat)}):", dict(C(r["c0"] for r in nat)))
print("forte avec lien cité:", sum(1 for r in A if r["c0"] == "forte" and r["lien"]), "/", sum(1 for r in A if r["c0"] == "forte"))
print("actualité sans sujet au moment de l'appel:", sum(1 for r in A if r["actuSansSujet"]), "| dont continuité forte:", sum(1 for r in A if r["actuSansSujet"] and r["c0"] == "forte"))
print("appels avec sujets précédents montrés:", sum(1 for r in A if r["precedents"]), "| précédent désigné:", sum(1 for r in A if r["precedentDit"]))
print("\n== QUESTION 2 · LIAISON ==")
L = [r for r in A if r["candidats"]]
print("appels avec candidats montrés:", len(L), "| par genre:", dict(C(r["genre"] for r in L)), "| candidats en moyenne:", round(sum(r["candidats"] for r in L) / max(1, len(L)), 1))
print("force du lien (appels avec candidats):", dict(C(r["liaisonForce"] for r in L)))
E = [r for r in A if r["decision"] == "entre-liaison"]
print("entrées par liaison:", len(E), "| par genre:", dict(C(r["genre"] for r in E)), "| vers un sujet né dans la simulation:", sum(1 for r in E if r["liaisonSimule"]), "| vers un sujet d'avant:", sum(1 for r in E if not r["liaisonSimule"]))
print("indices des sujets rejoints:", C(i if not i.startswith("actif") else ("actif ≤ 7 j" if (i in ("actif aujourd'hui", "actif hier") or int(i.split()[-2]) <= 7) else "actif > 7 j") for r in E for i in r["indicesLiaison"]).most_common())
print("liaison forte dite mais non retenue (entre ailleurs, nature, creux):", sum(1 for r in A if r["liaisonForce"] == "fort" and r["decision"] != "entre-liaison"), "| par décision:", dict(C(r["decision"] for r in A if r["liaisonForce"] == "fort" and r["decision"] != "entre-liaison")))
print("lien faible:", sum(1 for r in A if r["liaisonForce"] == "faible"), "| décisions:", dict(C(r["decision"] for r in A if r["liaisonForce"] == "faible")))
print("messages en tête-à-tête gardés dans un fil à plusieurs:", sum(r.get("aPart", 0) for r in A))

print("\n== DÉCISIONS ==")
dc = C(r["decision"] for r in A)
for k, n in dc.most_common(): print(f"  {k}: {n} ({pct(n, len(A))})")
print("par genre:")
for g in ("whatsapp", "email-personne", "email-fil"):
    print("  ", g, dict(C(r["decision"] for r in A if r["genre"] == g)))
print("rouvertures d'un sujet validé:", sum(1 for r in A if r["rouvre"]))

print("\n== QUESTION 4 · OUVERTURE ==")
N = [r for r in A if r["decision"].startswith("nouveau")]
print("nouveaux sujets:", len(N), "| par genre:", dict(C(r["genre"] for r in N)), "| par critère:", dict(C(r["critere"] for r in N)))
print("nature:", dict(C(r["nature"] for r in N)))
print("état de l'actualité × C0:", C(("native" if r.get("actualiteNative") else "héritée" if r["actualiteAvant"] else "sans actualité", r["c0"]) for r in N).most_common())
print("messages emportés par les sujets nés d'une actualité sans sujet:", sum(r["emportes"] for r in N), "| tâches emportées:", sum(r["tachesEmportees"] for r in N))
print("mérite dit par le modèle mais non retenu (rejoint un sujet, nature, creux):", sum(1 for r in A if r["meriteBrut"] and not r["decision"].startswith("nouveau")))
SJ = json.load(open(S + nom + "-sujets.json"))
print("sujets ouverts:", len(SJ), "| « proche de »:", sum(1 for s in SJ if s["procheDe"]), "| à une seule conversation:", sum(1 for s in SJ if s["conversations"] == 1), "| à un seul événement (jamais rejoints):", sum(1 for s in SJ if s["evenements"] <= 1))
neufs_prod = {m["sujet_prod"] for m in messages if m["sujet_prod"] and m["sujet_prod"] in sujets and dt(sujets[m["sujet_prod"]]["cree"]) >= debut}
print("PRODUCTION : sujets créés dans la fenêtre et portant ces messages:", len(neufs_prod))
pc = C(s["compte"] for s in SJ); pp = C(sujets[x]["compte"] for x in neufs_prod)
print("par compte, simulation / production :", sorted(((pc[c], pp.get(c, 0)) for c in set(pc) | set(pp)), reverse=True))
existants_prod = {m["sujet_prod"] for m in messages if m["sujet_prod"]} - neufs_prod
sim_exist = {r["sujet"] for r in R if r.get("sujet") and not r.get("simule")}
print("sujets antérieurs qui ont reçu des messages — production:", len(existants_prod), "| simulation:", len(sim_exist))

print("\n== QUESTIONS 2 ET 3 · TÂCHES ==")
print("tâches créées:", sum(r["taches"] for r in A), "| événements qui en créent:", sum(1 for r in A if r["taches"]), "| dans un sujet:", sum(r["tachesAvecSujet"] for r in A) + sum(r["tachesEmportees"] for r in A), "| sans sujet à la création:", sum(r["taches"] - r["tachesAvecSujet"] for r in A))
print("tâches créées par décision:", dict(C({k: sum(r["taches"] for r in A if r["decision"] == k) for k in dc})))
print("appels où des tâches ouvertes étaient données:", sum(1 for r in A if r["tachesDonnees"]), "| tâches réglées:", sum(r["reglees"] for r in A), "| sans objet:", sum(r["sansObjet"] for r in A), "| événements qui en règlent:", sum(1 for r in A if r["reglees"] or r["sansObjet"]))
print("sujet proposé à la validation:", sum(1 for r in A if r["sujetRegle"]))
print("PRODUCTION même fenêtre : créées", sum(x["creees"] for x in tprod), "| avec sujet", sum(x["creees"] for x in tprod if x["avec_sujet"]), "| terminées", sum(x["terminees"] for x in tprod), "| dont par Relvo", sum(x["terminees_par_relvo"] for x in tprod))
F = json.load(open(S + nom + "-fils.json"))
print("fin de fenêtre : tâches ouvertes", sum(f["tachesOuvertes"] for f in F), "| dont sans sujet", sum(f["tachesSansSujet"] for f in F), "| dont nées dans la simulation", sum(f["tachesSimulees"] for f in F), "| conversations avec tâche ouverte (« à traiter »)", sum(1 for f in F if f["tachesOuvertes"]), "/", len(F))
print("conversations ignorées en fin de fenêtre:", sum(1 for f in F if f["ignoree"]), "sur", len(F))

print("\n== MESSAGE PAR MESSAGE : production × simulation ==")
T = C()
for r in R:
    for m in r["messages"]:
        p = m["prod"]
        P = "aucun" if not p else ("neuf" if p in neufs_prod else "existant")
        s = r.get("sujet")
        if r["issue"] in ("non-importe", "filtre"): Sx = "écarté sans appel"
        elif not s: Sx = "aucun"
        elif r.get("simule"): Sx = "neuf"
        elif s == p: Sx = "même sujet existant"
        else: Sx = "autre sujet existant"
        T[(P, Sx)] += 1
for P in ("existant", "neuf", "aucun"):
    ligne = {k[1]: n for k, n in T.items() if k[0] == P}
    print(f"  prod {P} ({sum(ligne.values())}):", dict(sorted(ligne.items(), key=lambda x: -x[1])))

print("\n== Là où la production rattachait à un sujet existant (événements lus) ==")
X = C()
for r in A:
    if any(m["prod"] and m["prod"] not in neufs_prod for m in r["messages"]):
        X[r["decision"]] += 1
tx = sum(X.values())
for k, n in X.most_common(): print(f"   {k}: {n} ({pct(n, tx)})")

print("\n== CREUX SELON LE MODÈLE ==")
print(sum(1 for r in A if r["creuxModele"]), C((r["genre"], r["decision"]) for r in A if r["creuxModele"]).most_common(8))
print("actualité récrite:", pct(sum(1 for r in A if r["actualiteRecrite"]), len(A)), "| résumé de sujet récrit:", pct(sum(1 for r in A if r["resumeRecrit"]), len(A)))
