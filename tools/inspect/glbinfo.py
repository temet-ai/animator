import sys, json, struct
p = sys.argv[1]
d = open(p,'rb').read()
magic, ver, ln = struct.unpack('<4sII', d[:12])
cl, ct = struct.unpack('<II', d[12:20])
j = json.loads(d[20:20+cl])
print(p.split('/')[-1], magic, ver, ln, 'generator:', j['asset'].get('generator'), j['asset'].get('extras'))
nodes = j['nodes']
print('nodes', len(nodes), 'skins', len(j.get('skins',[])), 'meshes', [m['name'] for m in j['meshes']], 'materials', [m['name'] for m in j.get('materials',[])])
for s in j.get('skins',[]):
    print('joints', len(s['joints']), [nodes[i]['name'] for i in s['joints']])
print('animations', len(j.get('animations',[])), [a['name'] for a in j.get('animations',[])])
acc = j['accessors']; tri=0
for m in j['meshes']:
    for pr in m['primitives']:
        if 'indices' in pr: tri += acc[pr['indices']]['count']//3
        print(' prim', m['name'], 'verts', acc[pr['attributes']['POSITION']]['count'], 'attrs', list(pr['attributes']))
print('triangles', tri, 'images', len(j.get('images',[])), 'textures', len(j.get('textures',[])), 'extensions', j.get('extensionsUsed'))
