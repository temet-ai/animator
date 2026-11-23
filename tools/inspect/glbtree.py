import sys, json, struct
d = open(sys.argv[1],'rb').read()
cl, ct = struct.unpack('<II', d[12:20]); j = json.loads(d[20:20+cl])
N=j['nodes']; par={}
for i,n in enumerate(N):
    for c in n.get('children',[]): par[c]=i
def show(i,dep=0):
    n=N[i]; extra=[]
    for k in ('mesh','skin'):
        if k in n: extra.append(k)
    if 'scale' in n: extra.append('scale=%s'%n['scale'])
    print('  '*dep+n['name'], ' '.join(extra))
    for c in n.get('children',[]): show(c,dep+1)
if len(sys.argv)>2:
    for r in j['scenes'][0]['nodes']: show(r)
acc=j['accessors']
for a in j['animations']:
    if a['name'].endswith('Walk'):
        t=max(acc[s['input']]['max'][0] for s in a['samplers']); print('Walk', a['name'], 'dur %.3f'%t, 'channels', len(a['channels']), 'paths', sorted({c['target']['path'] for c in a['channels']}))
for p in j['meshes'][0]['primitives'][:1]:
    a=acc[p['attributes']['POSITION']]; print('bbox',a.get('min'),a.get('max'))
print('mat colors', {m['name']: [round(x,2) for x in m['pbrMetallicRoughness'].get('baseColorFactor',[])] for m in j['materials']})
