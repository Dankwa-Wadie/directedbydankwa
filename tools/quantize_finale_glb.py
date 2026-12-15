#!/usr/bin/env python3
"""Write compact KHR_mesh_quantization sidecars for the finale's custom WebGL loader."""
import gzip
import json
import math
import os
import struct

ROOT = os.path.join(os.path.dirname(__file__), '..', 'finalcut', 'finale')
ASSETS = ('director.glb', 'boss.glb', 'weapons.glb', 'pod.glb')
COMPONENTS = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3}
SIZES = {5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4}


def align4(data):
    return data + b'\0' * (-len(data) % 4)


def read_glb(path):
    with open(path, 'rb') as file:
        data = file.read()
    magic, version, length = struct.unpack_from('<4sII', data)
    if magic != b'glTF' or version != 2 or length != len(data):
        raise ValueError(f'{path}: invalid GLB header')
    offset = 12
    chunks = []
    while offset < len(data):
        size, kind = struct.unpack_from('<II', data, offset)
        offset += 8
        chunks.append((kind, data[offset:offset + size]))
        offset += size
    if len(chunks) != 2 or chunks[0][0] != 0x4E4F534A or chunks[1][0] != 0x004E4942:
        raise ValueError(f'{path}: expected JSON and BIN chunks')
    document = json.loads(chunks[0][1].decode('utf-8'))
    return document, chunks[1][1]


def accessor_data(document, binary, accessor):
    if 'bufferView' not in accessor or accessor.get('sparse'):
        raise ValueError('sparse or bufferless accessors are not supported')
    view = document['bufferViews'][accessor['bufferView']]
    components = COMPONENTS[accessor['type']]
    component_size = SIZES[accessor['componentType']]
    stride = view.get('byteStride', components * component_size)
    start = view.get('byteOffset', 0) + accessor.get('byteOffset', 0)
    return view, components, component_size, stride, start


def accessor_values(document, binary, accessor):
    view, components, size, stride, start = accessor_data(document, binary, accessor)
    if accessor['componentType'] != 5126:
        raise ValueError('source geometry accessors must use FLOAT')
    values = []
    for row in range(accessor['count']):
        values.extend(struct.unpack_from('<' + 'f' * components, binary, start + row * stride))
    return values, components


def encode_accessor(document, binary, accessor, semantic, position_scale, position_offset):
    view, components, size, stride, start = accessor_data(document, binary, accessor)
    packed = bytearray()
    mins = [math.inf] * components
    maxs = [-math.inf] * components

    for row in range(accessor['count']):
        values = struct.unpack_from('<' + 'f' * components, binary, start + row * stride)
        if semantic == 'POSITION':
            encoded = [max(-32767, min(32767, round((v - position_offset[i]) / position_scale)))
                       for i, v in enumerate(values)]
            packed.extend(struct.pack('<hhhxx', *encoded))
            for i, value in enumerate(encoded):
                mins[i] = min(mins[i], value)
                maxs[i] = max(maxs[i], value)
        elif semantic == 'NORMAL':
            encoded = [max(-127, min(127, round(v * 127))) for v in values]
            packed.extend(struct.pack('<bbbB', *encoded, 0))
            for i, value in enumerate(encoded):
                mins[i] = min(mins[i], value)
                maxs[i] = max(maxs[i], value)
        elif semantic == 'TEXCOORD_0':
            encoded = [max(0, min(32767, round(v * 32767))) for v in values]
            packed.extend(struct.pack('<hh', *encoded))
            for i, value in enumerate(encoded):
                mins[i] = min(mins[i], value)
                maxs[i] = max(maxs[i], value)
        else:
            raise ValueError(f'unsupported quantized semantic: {semantic}')

    if semantic == 'POSITION':
        accessor.update(componentType=5122, normalized=True, min=mins, max=maxs)
        accessor['_stride'] = 8
    elif semantic == 'NORMAL':
        accessor.update(componentType=5120, normalized=True, min=mins, max=maxs)
        accessor['_stride'] = 4
    else:
        accessor.update(componentType=5122, normalized=True, min=mins, max=maxs)
    return bytes(packed)


def encode(path):
    document, binary = read_glb(path)
    meshes = document.get('meshes', [])
    nodes = document.get('nodes', [])
    accessor_semantics = {}
    mesh_nodes = []
    for node in nodes:
        if 'mesh' not in node:
            continue
        if node.get('children') or node.get('rotation') not in (None, [0, 0, 0, 1]) or node.get('scale') not in (None, [1, 1, 1]):
            raise ValueError(f"{path}: non-identity mesh node transform on {node.get('name')}")
        if not node.get('name'):
            raise ValueError(f'{path}: unnamed mesh node')
        mesh_nodes.append(node)
        for primitive in meshes[node['mesh']]['primitives']:
            for semantic, index in primitive['attributes'].items():
                if semantic in ('POSITION', 'NORMAL', 'TEXCOORD_0'):
                    if index in accessor_semantics:
                        raise ValueError(f'{path}: shared geometry accessor {index}')
                    accessor_semantics[index] = (semantic, node)

    if not mesh_nodes:
        raise ValueError(f'{path}: no mesh nodes')

    position_values = []
    normal_values = []
    uv_accessors = []
    for index, (semantic, _) in accessor_semantics.items():
        accessor = document['accessors'][index]
        if semantic == 'POSITION':
            values, _ = accessor_values(document, binary, accessor)
            position_values.extend(values)
        elif semantic == 'TEXCOORD_0':
            values, _ = accessor_values(document, binary, accessor)
            uv_accessors.append((index, values))
        elif semantic == 'NORMAL':
            values, _ = accessor_values(document, binary, accessor)
            normal_values.extend(values)

    if any(v < -1e-5 or v > 1.00001 for _, values in uv_accessors for v in values):
        raise ValueError(f'{path}: UVs exceed the normalized texture coordinate range')
    if not position_values or any(not math.isfinite(v) for v in position_values + normal_values):
        raise ValueError(f'{path}: geometry contains no positions or non-finite values')
    if any(v < -1.00001 or v > 1.00001 for v in normal_values):
        raise ValueError(f'{path}: normals exceed the normalized component range')

    lo = [min(position_values[i::3]) for i in range(3)]
    hi = [max(position_values[i::3]) for i in range(3)]
    center = [(lo[i] + hi[i]) * 0.5 for i in range(3)]
    radius = max(max(abs(lo[i] - center[i]), abs(hi[i] - center[i])) for i in range(3))
    scale = radius if radius > 0 else 1.0
    position_scale = scale / 32767

    document.setdefault('asset', {}).setdefault('extras', {})['directedByDankwaQuantization'] = {
        'positionScale': scale,
        'positionOffset': center,
    }
    used = document.setdefault('extensionsUsed', [])
    required = document.setdefault('extensionsRequired', [])
    if 'KHR_mesh_quantization' not in used:
        used.append('KHR_mesh_quantization')
    if 'KHR_mesh_quantization' not in required:
        required.append('KHR_mesh_quantization')
    # Store dequantization in standard node transforms; the custom loader restores the original animation pivots from extras.
    for node in mesh_nodes:
        old_translation = node.get('translation', [0, 0, 0])
        node.setdefault('extras', {})['directedByDankwaQuantizationPivot'] = old_translation
        node['translation'] = [old_translation[i] + center[i] for i in range(3)]
        node['scale'] = [scale] * 3

    accessor_views = {}
    for primitive in meshes:
        for item in primitive['primitives']:
            for semantic, index in item['attributes'].items():
                accessor_views.setdefault(index, semantic)

    new_binary = bytearray()
    new_views = []

    def append_view(data, old_view, byte_stride=None):
        while len(new_binary) % 4:
            new_binary.append(0)
        offset = len(new_binary)
        new_binary.extend(data)
        result = {key: old_view[key] for key in ('name', 'target') if key in old_view}
        result.update(buffer=0, byteOffset=offset, byteLength=len(data))
        if byte_stride:
            result['byteStride'] = byte_stride
        new_views.append(result)
        return len(new_views) - 1

    old_accessor_views = {accessor['bufferView'] for accessor in document['accessors'] if 'bufferView' in accessor}
    image_views = {image['bufferView'] for image in document.get('images', []) if 'bufferView' in image}
    for index, accessor in enumerate(document['accessors']):
        old_view, components, size, stride, start = accessor_data(document, binary, accessor)
        semantic = accessor_views.get(index)
        if semantic in ('POSITION', 'NORMAL', 'TEXCOORD_0'):
            packed = encode_accessor(document, binary, accessor, semantic, position_scale, center)
            stride = accessor.pop('_stride', None)
            accessor['bufferView'] = append_view(packed, old_view, stride)
        else:
            packed = bytearray()
            element_size = components * size
            for row in range(accessor['count']):
                packed.extend(binary[start + row * stride:start + row * stride + element_size])
            accessor['bufferView'] = append_view(bytes(packed), old_view)
        accessor['byteOffset'] = 0

    view_remap = {}
    for old_index, old_view in enumerate(document['bufferViews']):
        if old_index in old_accessor_views and old_index not in image_views:
            continue
        start = old_view.get('byteOffset', 0)
        data = binary[start:start + old_view['byteLength']]
        view_remap[old_index] = append_view(data, old_view, old_view.get('byteStride'))
    for image in document.get('images', []):
        if 'bufferView' in image:
            image['bufferView'] = view_remap[image['bufferView']]
    document['bufferViews'] = new_views
    document['buffers'][0]['byteLength'] = len(new_binary)

    json_chunk = json.dumps(document, separators=(',', ':'), ensure_ascii=False).encode('utf-8')
    json_chunk = json_chunk + b' ' * (-len(json_chunk) % 4)
    bin_chunk = align4(bytes(new_binary))
    output = (struct.pack('<4sII', b'glTF', 2, 12 + 8 + len(json_chunk) + 8 + len(bin_chunk))
              + struct.pack('<II', len(json_chunk), 0x4E4F534A) + json_chunk
              + struct.pack('<II', len(bin_chunk), 0x004E4942) + bin_chunk)
    target = os.path.join(os.path.dirname(path), os.path.splitext(os.path.basename(path))[0] + '.qglb.gz')
    with open(target, 'wb') as file:
        file.write(gzip.compress(output, compresslevel=9, mtime=0))
    return os.path.getsize(path), len(output), os.path.getsize(target)


def main():
    total_before = total_after = total_gzip = 0
    for name in ASSETS:
        source = os.path.join(ROOT, name)
        before, quantized, packed = encode(source)
        total_before += before
        total_after += quantized
        total_gzip += packed
        print(f'{name}: {before:,} -> {quantized:,} -> {packed:,} bytes')
    print(f'Total: {total_before:,} -> {total_after:,} -> {total_gzip:,} bytes '
          f'({100 * (1 - total_gzip / total_before):.1f}% smaller than originals)')


if __name__ == '__main__':
    main()
