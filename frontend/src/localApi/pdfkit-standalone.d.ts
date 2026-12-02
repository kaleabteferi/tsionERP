declare module 'pdfkit/js/pdfkit.standalone.js' {
  // pdfkit's self-contained browser build (bundles its own Buffer/zlib shims
  // and the standard-14 font metrics).
  const PDFDocument: any; // eslint-disable-line @typescript-eslint/no-explicit-any
  export default PDFDocument;
}
