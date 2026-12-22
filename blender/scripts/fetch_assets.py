"""Baixa os assets CC0 usados na cena (Poly Haven) para assets/polyhaven. Depois: python sky.py assets/polyhaven/sun8k.hdr"""
import json,subprocess,sys,os,re
from concurrent.futures import ThreadPoolExecutor
UA='cc0-asset-fetch/1.0'; jobs=[]
D=os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))),'assets','polyhaven'); os.makedirs(D,exist_ok=True); os.chdir(D)
def get(u): return json.loads(subprocess.run(['curl','-sf','-m','40','-A',UA,u],capture_output=True,check=True).stdout)
safe=lambda p: re.fullmatch(r'[\w./-]+',p) and '..' not in p and not p.startswith('/')
def add(u,o):
    if safe(o) and u.startswith('https://dl.polyhaven.org/'): jobs.append((u,o))
    else: print('skip',u,o)
for k,r in dict(worn_mossy_plasterwall='4k',concrete_floor_damaged_01='2k',bark_brown_02='2k',brown_mud_leaves_01='2k',leaves_forest_ground='2k',sparse_grass='2k',damaged_plaster='2k',cracked_concrete_wall='2k').items():
    f=get(f'https://api.polyhaven.com/files/{k}')
    for m in ('Diffuse','nor_gl','Rough','Displacement'):
        if m in f and r in f[m]: add(f[m][r]['jpg']['url'],f'pbr/{k}_{m}.jpg')
        else: print(k,'sem',m)
for k in ['fern_02','grass_medium_01','grass_medium_02','weed_plant_02','nettle_plant','dandelion_01','celandine_01','rock_moss_set_01','rock_moss_set_02','moss_01','shrub_02','shrub_04','dry_branches_medium_01','periwinkle_plant','shrub_sorrel_01']:
    g=get(f'https://api.polyhaven.com/files/{k}')['gltf']; g=g.get('1k') or next(iter(g.values())); g=g['gltf']
    add(g['url'],f'mdl/{k}/{k}.gltf')
    for p,x in g.get('include',{}).items(): add(x['url'],f'mdl/{k}/{p}')
h=get('https://api.polyhaven.com/files/sunflowers_puresky')['hdri']
add(h['8k']['hdr']['url'],'sun8k.hdr'); add(h['1k']['hdr']['url'],'sun1k.hdr')
def dl(j):
    os.makedirs(os.path.dirname(j[1]) or '.',exist_ok=True); r=subprocess.run(['curl','-sf','-m','110','-A',UA,j[0],'-o',j[1]]); return j[1] if r.returncode else None
with ThreadPoolExecutor(8) as ex: print('falhas',[x for x in ex.map(dl,jobs) if x], len(jobs))
