"""Build the river graph behind the home-page map.

Source: Natural Earth 1:10m rivers (public domain), layers
ne_10m_rivers_lake_centerlines + ne_10m_rivers_europe.
Projection: ETRS89-extended / LAEA Europe (EPSG:3035).

Usage: python tools/build-rivers.py <folder with the .geojson files> public/data/rivers.json
Tested with shapely 2, pyproj 3, scipy 1, networkx 3.
"""
import json, sys
import numpy as np, networkx as nx
from pyproj import Transformer
from scipy.spatial import cKDTree
from shapely.geometry import LineString, box
src, out = sys.argv[1], sys.argv[2]
T = Transformer.from_crs(4326, 3035, always_xy=True)
# Analysis window in EPSG:3035 (km): Iberia to the Danube delta and the Dnieper
X0, X1, Y0, Y1 = 2550, 6050, 1400, 4250
STEP, SNAP = 14.0, 9.0   # node spacing and junction tolerance, km
win = box(X0, Y0, X1, Y1)

lines = []
for f in ("ne_10m_rivers_lake_centerlines", "ne_10m_rivers_europe"):
    for ft in json.load(open(f"{src}/{f}.geojson"))["features"]:
        g = ft["geometry"]
        if not g: continue
        parts = [g["coordinates"]] if g["type"] == "LineString" else g["coordinates"]
        for c in parts:
            c = np.array(c)[:, :2]
            if c[:, 0].max() < -11 or c[:, 0].min() > 62 or c[:, 1].max() < 35 or c[:, 1].min() > 66: continue
            x, y = T.transform(c[:, 0], c[:, 1])
            p = np.c_[np.array(x) / 1000, np.array(y) / 1000]
            p = p[np.isfinite(p).all(1)]
            if len(p) < 2: continue
            s = LineString(p).intersection(win)
            for q in getattr(s, "geoms", [s]):
                if q.geom_type == "LineString" and q.length > 4:
                    lines.append((q, float(ft["properties"].get("scalerank") or 8)))

# The inland corridors (Danube-Rhine, Dnieper-Oder) that joined Ponto-Caspian waters to western Europe,
# plus the canals that connect the western basins. Schematic straight links.
canals = [
    ("Main-Danube", [(11.87, 48.92), (11.43, 49.10), (11.05, 49.45), (10.90, 49.90)]),
    ("Dnieper-Bug", [(26.10, 52.12), (25.0, 52.2), (24.0, 52.18), (23.65, 52.08)]),
    ("Bydgoszcz", [(18.0, 53.12), (17.4, 53.12)]),
    ("Oder-Havel", [(14.1, 52.86), (13.25, 52.75)]),
    ("Mittelland", [(7.6, 52.28), (8.9, 52.30), (9.7, 52.40), (11.6, 52.23)]),
    ("Rhine-Marne", [(7.8, 48.6), (6.3, 48.7), (4.6, 48.72)]),
    ("Rhone-Rhine", [(7.45, 47.75), (6.2, 47.3), (5.35, 47.08)]),
]
pts, tag = [], []
def add_line(q, w, canal):
    n = max(1, int(round(q.length / STEP)))
    ids = []
    for k in range(n + 1):
        p = q.interpolate(k / n, normalized=True); pts.append((p.x, p.y)); ids.append(len(pts) - 1)
    return [(a, b, w, canal) for a, b in zip(ids, ids[1:])]
edges = []; ends = []
for q, w in lines:
    e = add_line(q, w, 0); edges += e; ends += [e[0][0], e[-1][1]]
canal_ends = []
for name, c in canals:
    x, y = T.transform(*zip(*c)); e = add_line(LineString(np.c_[np.array(x) / 1000, np.array(y) / 1000]), 5, 1)
    edges += e; canal_ends += [e[0][0], e[-1][1]]
P = np.array(pts); tree = cKDTree(P)
uf = nx.utils.UnionFind(range(len(P)))
line_of = {}
for i, (a, b, *_ ) in enumerate(edges): line_of.setdefault(a, set()).add(i); line_of.setdefault(b, set()).add(i)
for i, r in [(i, SNAP) for i in ends] + [(i, 45) for i in canal_ends]:
    d, j = tree.query(P[i], k=12, distance_upper_bound=r)
    own = {n for e in line_of[i] for n in edges[e][:2]}
    c = [k for dd, k in zip(d, j) if np.isfinite(dd) and k != i and k not in own]
    if r > SNAP: c = c[:1]
    for k in c[:2]: uf.union(i, int(k))
G = nx.Graph()
for a, b, w, c in edges:
    a, b = uf[a], uf[b]
    if a == b: continue
    if G.has_edge(a, b): G[a][b]["w"] = min(w, G[a][b]["w"]); continue
    G.add_edge(a, b, w=w, c=c)
for comp in list(nx.connected_components(G)):
    if len(comp) < 4: G.remove_nodes_from(comp)
idx = {n: i for i, n in enumerate(G.nodes)}
nodes = [v for n in G.nodes for v in (int(round(P[n][0] - X0)), int(round(Y1 - P[n][1])))]
ed = [v for a, b, d in G.edges(data=True) for v in (idx[a], idx[b], 9 if d["c"] else (0 if d["w"] <= 4 else 1 if d["w"] <= 7 else 2))]
def near(lon, lat):
    x, y = T.transform(lon, lat); N = np.array(nodes).reshape(-1, 2)
    return int(np.argmin(np.hypot(N[:, 0] - (x / 1000 - X0), N[:, 1] - (Y1 - y / 1000))))
places = [("Danube delta", 28.7, 45.2), ("Guadiana at Mérida", -6.35, 38.91),
          ("Guadalquivir at Seville", -5.98, 37.38), ("Rhine at Rotterdam", 4.5, 51.9), ("Lower Ebro", 0.5, 40.8)]
json.dump({"w": X1 - X0, "h": Y1 - Y0, "nodes": nodes, "edges": ed,
           "places": [{"name": n, "node": near(a, b)} for n, a, b in places]},
          open(out, "w"), separators=(",", ":"), ensure_ascii=False)
cc = sorted((len(c) for c in nx.connected_components(G)), reverse=True)
H = G.edge_subgraph([(a, b) for a, b, d in G.edges(data=True) if not d["c"]])
print(len(G), "nodes", G.number_of_edges(), "edges; comps", cc[:8], "| no canals", sorted((len(c) for c in nx.connected_components(H)), reverse=True)[:12])
