"""Read-only matching of exact official TC/EN game client names by RowId.
Usage: python scripts/i18n/official-terms.py Action '太陽射線' ...
Use --id syntax for known IDs. Ambiguous matches are surfaced, never silently guessed.
Paths can be set by FF14_TC_DIR and FF14_EN_DIR; files intentionally not checked in."""
import csv, os, pathlib, sys, collections
tc_dir = pathlib.Path(os.environ.get("FF14_TC_DIR", "/tmp/fru-hino"))
en_dir = pathlib.Path(os.environ.get("FF14_EN_DIR", str(pathlib.Path(__file__).resolve().parents[3] / "top-translation-reference")))
sheet, *queries = sys.argv[1:]
if sheet not in {"Action", "Status", "BNpcName", "ContentFinderCondition"} or not queries:
    raise SystemExit("Specify sheet and names or #RowId")
tc = tc_dir / (sheet+".csv")
if sheet=="Status" and not tc.exists(): tc=pathlib.Path("/tmp/raid-locale-a/tc-Status.csv")
def read(file):
    with file.open(encoding="utf-8-sig",newline="") as f:
        reader=csv.reader(f)
        header=next(reader)
        if header[0]=="key": header=next(reader); next(reader)
        idx=header.index("Name" if "Name" in header else "Singular")
        return {r[0]:r[idx] for r in reader if len(r)>idx and r[0].isdigit() and r[idx]}
a,b=read(tc),read(en_dir/(sheet+"-en.csv"))
for q in queries:
    hits=[(i,n,b.get(i,"<missing EN>")) for i,n in a.items() if (q.startswith("#") and i==q[1:]) or (not q.startswith("#") and n==q)]
    print(q,":",sep="")
    groups=collections.defaultdict(list)
    for i,n,en in hits: groups[(n,en)].append(i)
    for (n,en),ids in groups.items(): print(" ",n,"→",en,"[",",".join(ids),"]")
    if not hits: print("  unmatched")
