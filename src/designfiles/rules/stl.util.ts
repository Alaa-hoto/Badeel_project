// بيتحقق إنو المحتوى ملف STL فعلاً (Binary أو ASCII)، مش بس اسمو .stl
export function isValidStl(buf: Buffer): boolean {
  // Binary: 80 بايت header + 4 بايت عدد المثلثات + 50 بايت لكل مثلث
  if (buf.length >= 84) {
    const triangles = buf.readUInt32LE(80);
    if (triangles > 0 && 84 + triangles * 50 === buf.length) return true;
  }

  // ASCII: بيبدأ بـ solid، وفيه facet، وبيخلص بـ endsolid
  const head = buf.toString('ascii', 0, Math.min(buf.length, 2048)).toLowerCase();
  const tail = buf.toString('ascii', Math.max(0, buf.length - 256)).toLowerCase();
  return head.trimStart().startsWith('solid') && head.includes('facet') && tail.includes('endsolid');
}