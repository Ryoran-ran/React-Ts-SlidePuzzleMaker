const EOCD_SIGNATURE = 0x06054b50
const CDFH_SIGNATURE = 0x02014b50
const LFH_SIGNATURE = 0x04034b50

export interface ZipEntry {
  name: string
  data: Uint8Array
}

export interface ZipOutputEntry {
  name: string
  data: Uint8Array
}

function readUint16(view: DataView, offset: number): number {
  return view.getUint16(offset, true)
}

function readUint32(view: DataView, offset: number): number {
  return view.getUint32(offset, true)
}

async function inflateRaw(data: Uint8Array): Promise<Uint8Array> {
  const stableData = new Uint8Array(data.byteLength)
  stableData.set(data)
  const stream = new Blob([stableData]).stream().pipeThrough(new DecompressionStream('deflate-raw'))
  const buffer = await new Response(stream).arrayBuffer()
  return new Uint8Array(buffer)
}

function findEndOfCentralDirectory(view: DataView): number {
  const minOffset = Math.max(0, view.byteLength - 0xffff - 22)
  for (let offset = view.byteLength - 22; offset >= minOffset; offset -= 1) {
    if (readUint32(view, offset) === EOCD_SIGNATURE) {
      return offset
    }
  }
  return -1
}

export async function unzip(buffer: ArrayBuffer): Promise<ZipEntry[]> {
  const view = new DataView(buffer)
  const bytes = new Uint8Array(buffer)
  const eocdOffset = findEndOfCentralDirectory(view)
  if (eocdOffset < 0) {
    throw new Error('ZIPの終端ヘッダが見つかりません。')
  }

  const totalEntries = readUint16(view, eocdOffset + 10)
  const centralDirectoryOffset = readUint32(view, eocdOffset + 16)

  const decoder = new TextDecoder('utf-8')
  const entries: ZipEntry[] = []
  let pointer = centralDirectoryOffset

  for (let i = 0; i < totalEntries; i += 1) {
    if (readUint32(view, pointer) !== CDFH_SIGNATURE) {
      throw new Error('ZIPの中央ディレクトリが破損しています。')
    }

    const generalPurposeFlag = readUint16(view, pointer + 8)
    const compressionMethod = readUint16(view, pointer + 10)
    const compressedSize = readUint32(view, pointer + 20)
    const fileNameLength = readUint16(view, pointer + 28)
    const extraFieldLength = readUint16(view, pointer + 30)
    const fileCommentLength = readUint16(view, pointer + 32)
    const localHeaderOffset = readUint32(view, pointer + 42)

    const fileNameStart = pointer + 46
    const fileNameEnd = fileNameStart + fileNameLength
    const fileName = decoder.decode(bytes.slice(fileNameStart, fileNameEnd))

    pointer = fileNameEnd + extraFieldLength + fileCommentLength

    if (!fileName || fileName.endsWith('/')) {
      continue
    }

    if (readUint32(view, localHeaderOffset) !== LFH_SIGNATURE) {
      throw new Error(`ZIPのローカルヘッダが不正です: ${fileName}`)
    }

    const localNameLength = readUint16(view, localHeaderOffset + 26)
    const localExtraLength = readUint16(view, localHeaderOffset + 28)
    const dataStart = localHeaderOffset + 30 + localNameLength + localExtraLength
    const dataEnd = dataStart + compressedSize
    const compressedData = bytes.slice(dataStart, dataEnd)

    // Bit 3 means data descriptor is present; sizes from central directory are already used.
    void generalPurposeFlag

    let fileData: Uint8Array
    if (compressionMethod === 0) {
      fileData = compressedData
    } else if (compressionMethod === 8) {
      fileData = await inflateRaw(compressedData)
    } else {
      throw new Error(`未対応の圧縮方式です (${compressionMethod}): ${fileName}`)
    }

    entries.push({
      name: fileName,
      data: fileData,
    })
  }

  return entries
}

const CRC32_TABLE = new Uint32Array(256).map((_, n) => {
  let c = n
  for (let k = 0; k < 8; k += 1) {
    c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  }
  return c >>> 0
})

function crc32(data: Uint8Array): number {
  let c = 0xffffffff
  for (let i = 0; i < data.length; i += 1) {
    c = CRC32_TABLE[(c ^ data[i]) & 0xff] ^ (c >>> 8)
  }
  return (c ^ 0xffffffff) >>> 0
}

function concatChunks(chunks: Uint8Array[]): Uint8Array {
  const total = chunks.reduce((sum, chunk) => sum + chunk.length, 0)
  const out = new Uint8Array(total)
  let offset = 0
  for (const chunk of chunks) {
    out.set(chunk, offset)
    offset += chunk.length
  }
  return out
}

export function zip(entries: ZipOutputEntry[]): Uint8Array {
  const encoder = new TextEncoder()
  const localParts: Uint8Array[] = []
  const centralParts: Uint8Array[] = []
  let localOffset = 0

  for (const entry of entries) {
    const fileNameBytes = encoder.encode(entry.name)
    const data = entry.data
    const crc = crc32(data)

    const localHeader = new Uint8Array(30 + fileNameBytes.length)
    const localView = new DataView(localHeader.buffer)
    localView.setUint32(0, LFH_SIGNATURE, true)
    localView.setUint16(4, 20, true) // version needed
    localView.setUint16(6, 0, true) // flags
    localView.setUint16(8, 0, true) // method store
    localView.setUint16(10, 0, true) // mod time
    localView.setUint16(12, 0, true) // mod date
    localView.setUint32(14, crc, true)
    localView.setUint32(18, data.length, true)
    localView.setUint32(22, data.length, true)
    localView.setUint16(26, fileNameBytes.length, true)
    localView.setUint16(28, 0, true) // extra length
    localHeader.set(fileNameBytes, 30)

    localParts.push(localHeader, data)

    const centralHeader = new Uint8Array(46 + fileNameBytes.length)
    const centralView = new DataView(centralHeader.buffer)
    centralView.setUint32(0, CDFH_SIGNATURE, true)
    centralView.setUint16(4, 20, true) // version made by
    centralView.setUint16(6, 20, true) // version needed
    centralView.setUint16(8, 0, true) // flags
    centralView.setUint16(10, 0, true) // method store
    centralView.setUint16(12, 0, true) // mod time
    centralView.setUint16(14, 0, true) // mod date
    centralView.setUint32(16, crc, true)
    centralView.setUint32(20, data.length, true)
    centralView.setUint32(24, data.length, true)
    centralView.setUint16(28, fileNameBytes.length, true)
    centralView.setUint16(30, 0, true) // extra length
    centralView.setUint16(32, 0, true) // comment length
    centralView.setUint16(34, 0, true) // disk start
    centralView.setUint16(36, 0, true) // internal attrs
    centralView.setUint32(38, 0, true) // external attrs
    centralView.setUint32(42, localOffset, true)
    centralHeader.set(fileNameBytes, 46)
    centralParts.push(centralHeader)

    localOffset += localHeader.length + data.length
  }

  const centralDirectory = concatChunks(centralParts)
  const localData = concatChunks(localParts)

  const eocd = new Uint8Array(22)
  const eocdView = new DataView(eocd.buffer)
  eocdView.setUint32(0, EOCD_SIGNATURE, true)
  eocdView.setUint16(4, 0, true) // disk no
  eocdView.setUint16(6, 0, true) // central disk no
  eocdView.setUint16(8, entries.length, true)
  eocdView.setUint16(10, entries.length, true)
  eocdView.setUint32(12, centralDirectory.length, true)
  eocdView.setUint32(16, localData.length, true)
  eocdView.setUint16(20, 0, true) // comment length

  return concatChunks([localData, centralDirectory, eocd])
}
