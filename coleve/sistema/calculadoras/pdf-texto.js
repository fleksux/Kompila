// Tira as palavras de um PDF com a posição de cada uma. Usa o pdf.js 6.5.438 (Mozilla, Apache-2.0), hospedado em ./pdfjs/.
export async function palavrasDoPDF(bytes, erro) {
  const pdfjs = await import('./pdfjs/pdf.min.js');
  pdfjs.GlobalWorkerOptions.workerSrc = new URL('./pdfjs/pdf.worker.min.js', import.meta.url).href;
  const tarefa = pdfjs.getDocument({ data: bytes, enableXfa: false, disableFontFace: true, useWorkerFetch: false, verbosity: 0 });
  try {
    const doc = await tarefa.promise;
    if (doc.numPages > 60) erro('Este PDF tem páginas demais para uma nota só. Mande uma nota por vez ou o XML.', 'grande');
    const saida = [];
    for (let n = 1; n <= doc.numPages; n++) {
      const pg = await doc.getPage(n), vp = pg.getViewport({ scale: 1 });
      for (const it of (await pg.getTextContent()).items) {
        if (!it.str?.trim()) continue;
        const [a, b, , , e, f] = it.transform; const girado = Math.abs(b) > Math.abs(a) * 0.05;   // canhoto na vertical, marca d'água na diagonal
        const [x, y] = vp.convertToViewportPoint(e, f), porLetra = it.width / it.str.length;
        for (const m of it.str.matchAll(/\S+/g)) saida.push({ pagina: n, x: x + m.index * porLetra, x2: x + (m.index + m[0].length) * porLetra, y, t: m[0], ...(girado ? { girado } : {}) });
      }
    }
    return saida;
  } catch (e) {
    if (e?.name === 'PasswordException') erro('Este PDF tem senha. Mande o XML da nota ou uma cópia sem senha.', 'senha');
    if (e?.codigo) throw e;
    erro('Não consegui abrir este PDF. Baixe de novo ou mande o XML da nota.', 'pdf');
  } finally { tarefa.destroy(); }
}
