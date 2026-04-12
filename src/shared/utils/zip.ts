const EOCD_SIGNATURE = 0x06054b50
const CDFH_SIGNATURE = 0x02014b50
const LFH_SIGNATURE = 0x04034b50

export interface ZipEntry {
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
