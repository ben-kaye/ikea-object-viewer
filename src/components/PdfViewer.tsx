import { useEffect, useState } from 'react'
import { Document, Page, pdfjs } from 'react-pdf'
import 'react-pdf/dist/Page/AnnotationLayer.css'
import 'react-pdf/dist/Page/TextLayer.css'
// Resolve the worker bundled with the installed pdfjs-dist (matches react-pdf's version).
import workerSrc from 'pdfjs-dist/build/pdf.worker.min.mjs?url'

pdfjs.GlobalWorkerOptions.workerSrc = workerSrc

export function PdfViewer({ url, jumpToPage }: { url: string; jumpToPage?: number }) {
  const [numPages, setNumPages] = useState(0)
  const [page, setPage] = useState(1)

  useEffect(() => {
    if (jumpToPage && jumpToPage >= 1) setPage(jumpToPage)
  }, [jumpToPage])

  return (
    <div className="pdf">
      <div className="pdf-controls">
        <button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1}>
          ‹ Prev
        </button>
        <span className="muted">
          Page {page}{numPages ? ` / ${numPages}` : ''}
        </span>
        <button
          onClick={() => setPage((p) => Math.min(numPages || p, p + 1))}
          disabled={!!numPages && page >= numPages}
        >
          Next ›
        </button>
      </div>
      <Document
        file={url}
        onLoadSuccess={({ numPages }) => setNumPages(numPages)}
        loading={<p className="muted">Loading PDF…</p>}
        error={<p className="error">Failed to load PDF.</p>}
      >
        <Page pageNumber={page} width={640} />
      </Document>
    </div>
  )
}
